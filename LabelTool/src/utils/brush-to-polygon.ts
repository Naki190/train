import { Point, RedTool, ImageProps } from "../store/redtool-store";

interface WorkCanvasInfo {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  scaleX: number;
  scaleY: number;
}

function createWorkCanvas(imageRect: ImageProps, maxDim = 512): WorkCanvasInfo {
  const aspect = imageRect.width / Math.max(1, imageRect.height);
  let w: number;
  let h: number;
  if (aspect >= 1) {
    w = Math.min(maxDim, Math.max(64, Math.round(imageRect.width)));
    h = Math.max(32, Math.round(w / aspect));
  } else {
    h = Math.min(maxDim, Math.max(64, Math.round(imageRect.height)));
    w = Math.max(32, Math.round(h * aspect));
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return {
    canvas,
    ctx,
    w,
    h,
    scaleX: w / Math.max(1, imageRect.width),
    scaleY: h / Math.max(1, imageRect.height),
  };
}

function toWorkPt(pt: Point, imageRect: ImageProps, info: WorkCanvasInfo): Point {
  return {
    x: (pt.x - imageRect.x) * info.scaleX,
    y: (pt.y - imageRect.y) * info.scaleY,
  };
}

function fromWorkPt(pt: Point, imageRect: ImageProps, info: WorkCanvasInfo): Point {
  return {
    x: imageRect.x + pt.x / info.scaleX,
    y: imageRect.y + pt.y / info.scaleY,
  };
}

function drawStrokeOnCtx(
  ctx: CanvasRenderingContext2D,
  strokePoints: Point[],
  radiusCanvasPx: number,
  imageRect: ImageProps,
  info: WorkCanvasInfo
) {
  if (strokePoints.length === 0) return;
  const r = Math.max(1.5, radiusCanvasPx * ((info.scaleX + info.scaleY) * 0.5));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = r * 2;
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";

  if (strokePoints.length === 1) {
    const p = toWorkPt(strokePoints[0], imageRect, info);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  const p0 = toWorkPt(strokePoints[0], imageRect, info);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i < strokePoints.length; i++) {
    const p = toWorkPt(strokePoints[i], imageRect, info);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawPolygonOnCtx(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  imageRect: ImageProps,
  info: WorkCanvasInfo
) {
  if (points.length < 3) return;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  const p0 = toWorkPt(points[0], imageRect, info);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i < points.length; i++) {
    const p = toWorkPt(points[i], imageRect, info);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fill();
}

function perpDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpSimplify(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 3) return pts;
  let maxDist = 0;
  let idx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, idx + 1), epsilon);
    const right = rdpSimplify(pts.slice(idx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function simplifyClosedPolygon(pts: Point[], epsilon = 1.2): Point[] {
  if (pts.length <= 4) return pts;
  // Split at the two farthest vertices for stable closed-loop RDP
  let farIdx = 1;
  let maxD = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i].x - pts[0].x) ** 2 + (pts[i].y - pts[0].y) ** 2;
    if (d > maxD) {
      maxD = d;
      farIdx = i;
    }
  }
  const part1 = rdpSimplify(pts.slice(0, farIdx + 1), epsilon);
  const part2 = rdpSimplify(pts.slice(farIdx).concat([pts[0]]), epsilon);
  return part1.slice(0, -1).concat(part2.slice(0, -1));
}

/**
 * Extract outer contours of all connected foreground components from a binary mask
 * using Moore-Neighbor boundary tracing + flood-fill component marking.
 */
export function extractPolygonsFromMask(
  binary: Uint8Array,
  w: number,
  h: number,
  minPixels = 12
): Point[][] {
  const visited = new Uint8Array(w * h);
  const contours: Point[][] = [];
  // 8-connected clockwise neighbors starting from West
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const isFg = (x: number, y: number) =>
    x >= 0 && x < w && y >= 0 && y < h && binary[y * w + x] === 1;

  for (let sy = 0; sy < h; sy++) {
    for (let sx = 0; sx < w; sx++) {
      const startIdx = sy * w + sx;
      if (binary[startIdx] !== 1 || visited[startIdx] === 1) continue;

      // Flood-fill this component to mark visited & count area
      const stack: number[] = [startIdx];
      visited[startIdx] = 1;
      let area = 0;
      let topLeftIdx = startIdx;
      while (stack.length > 0) {
        const cur = stack.pop()!;
        area++;
        if (cur < topLeftIdx) topLeftIdx = cur;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        const n4 = [
          cx > 0 ? cur - 1 : -1,
          cx + 1 < w ? cur + 1 : -1,
          cy > 0 ? cur - w : -1,
          cy + 1 < h ? cur + w : -1,
        ];
        for (const nIdx of n4) {
          if (nIdx >= 0 && binary[nIdx] === 1 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }

      if (area < minPixels) continue;

      // Moore-Neighbor trace starting from top-left pixel (guaranteed left neighbor is 0)
      const startX = topLeftIdx % w;
      const startY = (topLeftIdx - startX) / w;
      const boundary: Point[] = [];
      let cx = startX;
      let cy = startY;
      let backDir = 0; // came from West
      const maxSteps = w * h * 2;

      for (let step = 0; step < maxSteps; step++) {
        boundary.push({ x: cx, y: cy });
        let foundNext = false;
        for (let k = 1; k <= 8; k++) {
          const dir = (backDir + k) % 8;
          const nx = cx + dx[dir];
          const ny = cy + dy[dir];
          if (isFg(nx, ny)) {
            cx = nx;
            cy = ny;
            // Entry direction into (nx, ny) is opposite of `dir`
            backDir = (dir + 4) % 8;
            foundNext = true;
            break;
          }
        }
        if (!foundNext) break;
        if (cx === startX && cy === startY && step > 1) break;
      }

      const simplified = simplifyClosedPolygon(boundary, 1.3);
      if (simplified.length >= 3) {
        contours.push(simplified);
      }
    }
  }
  return contours;
}

function canvasToBinaryMask(
  info: WorkCanvasInfo,
  isMaskedAtNormalized?: (nx: number, ny: number) => boolean
): Uint8Array {
  const imgData = info.ctx.getImageData(0, 0, info.w, info.h).data;
  const binary = new Uint8Array(info.w * info.h);
  for (let y = 0; y < info.h; y++) {
    const ny = (y + 0.5) / info.h;
    for (let x = 0; x < info.w; x++) {
      const alpha = imgData[(y * info.w + x) * 4 + 3];
      if (alpha > 127) {
        if (isMaskedAtNormalized && isMaskedAtNormalized((x + 0.5) / info.w, ny)) {
          continue;
        }
        binary[y * info.w + x] = 1;
      }
    }
  }
  return binary;
}

function polygonsIntersectStrokeBBox(
  poly: RedTool,
  strokePoints: Point[],
  radius: number
): boolean {
  if (poly.points.length < 3 || strokePoints.length === 0) return false;
  let sMinX = Infinity, sMaxX = -Infinity, sMinY = Infinity, sMaxY = -Infinity;
  for (const p of strokePoints) {
    if (p.x < sMinX) sMinX = p.x;
    if (p.x > sMaxX) sMaxX = p.x;
    if (p.y < sMinY) sMinY = p.y;
    if (p.y > sMaxY) sMaxY = p.y;
  }
  sMinX -= radius + 4;
  sMaxX += radius + 4;
  sMinY -= radius + 4;
  sMaxY += radius + 4;

  let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
  for (const p of poly.points) {
    if (p.x < pMinX) pMinX = p.x;
    if (p.x > pMaxX) pMaxX = p.x;
    if (p.y < pMinY) pMinY = p.y;
    if (p.y > pMaxY) pMaxY = p.y;
  }
  return !(pMaxX < sMinX || pMinX > sMaxX || pMaxY < sMinY || pMinY > sMaxY);
}

/**
 * Paint a freehand brush stroke for `activeTag`, clipping against exclusion mask
 * and automatically merging with any touching/overlapping polygons of the SAME tag.
 */
export function applyBrushStrokeToPolygons(
  allPolygons: RedTool[],
  activeTag: RedTool["tag"],
  strokePoints: Point[],
  brushRadiusCanvasPx: number,
  imageRect: ImageProps,
  makeId: () => string,
  isMaskedAtNormalized?: (nx: number, ny: number) => boolean
): RedTool[] {
  if (strokePoints.length === 0) return allPolygons;

  const untouched: RedTool[] = [];
  const toMerge: RedTool[] = [];
  for (const poly of allPolygons) {
    if (
      poly.tag.id === activeTag.id &&
      polygonsIntersectStrokeBBox(poly, strokePoints, brushRadiusCanvasPx)
    ) {
      toMerge.push(poly);
    } else {
      untouched.push(poly);
    }
  }

  const info = createWorkCanvas(imageRect);
  for (const poly of toMerge) {
    drawPolygonOnCtx(info.ctx, poly.points, imageRect, info);
  }
  drawStrokeOnCtx(info.ctx, strokePoints, brushRadiusCanvasPx, imageRect, info);

  const binary = canvasToBinaryMask(info, isMaskedAtNormalized);
  const newContours = extractPolygonsFromMask(binary, info.w, info.h);
  const newPolys: RedTool[] = newContours.map((pts) => ({
    id: makeId(),
    points: pts.map((p) => fromWorkPt(p, imageRect, info)),
    tag: activeTag,
  }));

  return [...untouched, ...newPolys];
}

/**
 * Erase regions touched by an eraser stroke across existing polygons (preserving
 * untouched polygons verbatim and re-tracing only modified ones per tag).
 */
export function applyEraserStrokeToPolygons(
  allPolygons: RedTool[],
  strokePoints: Point[],
  eraserRadiusCanvasPx: number,
  imageRect: ImageProps,
  makeId: () => string
): RedTool[] {
  if (strokePoints.length === 0 || allPolygons.length === 0) return allPolygons;

  const result: RedTool[] = [];
  const touchedByTag = new Map<string, RedTool[]>();

  for (const poly of allPolygons) {
    if (polygonsIntersectStrokeBBox(poly, strokePoints, eraserRadiusCanvasPx)) {
      const key = String(poly.tag.id ?? poly.tag.name);
      const list = touchedByTag.get(key) || [];
      list.push(poly);
      touchedByTag.set(key, list);
    } else {
      result.push(poly);
    }
  }

  if (touchedByTag.size === 0) return allPolygons;

  const info = createWorkCanvas(imageRect);
  for (const [, polys] of touchedByTag.entries()) {
    info.ctx.clearRect(0, 0, info.w, info.h);
    info.ctx.globalCompositeOperation = "source-over";
    for (const poly of polys) {
      drawPolygonOnCtx(info.ctx, poly.points, imageRect, info);
    }
    info.ctx.globalCompositeOperation = "destination-out";
    drawStrokeOnCtx(info.ctx, strokePoints, eraserRadiusCanvasPx, imageRect, info);
    info.ctx.globalCompositeOperation = "source-over";

    const binary = canvasToBinaryMask(info);
    const contours = extractPolygonsFromMask(binary, info.w, info.h);
    const tag = polys[0].tag;
    for (const pts of contours) {
      result.push({
        id: makeId(),
        points: pts.map((p) => fromWorkPt(p, imageRect, info)),
        tag,
      });
    }
  }

  return result;
}
