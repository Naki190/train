/**
 * Defect Raster & Connected-Component Engine for RedTool (segtool.tsx)
 *
 * Key capabilities:
 * - Operates on a fast working raster grid (max side 640px) for 60fps painting,
 *   pixel-exact erasing, and gradual-drag Magic Wand BFS.
 * - Automatically merges overlapping/touching strokes of the SAME label into
 *   a single connected component (= 1 Annotation entry, 1 shared strokeId).
 * - Compresses each connected component into maximal horizontal/vertical
 *   rectangles compatible with the existing backend `mask` schema.
 * - Renders a clean uniform semi-transparent overlay + crisp border onto a
 *   single HTMLCanvasElement (eliminating Konva node lag & alpha stacking).
 */

import { Mask } from "../store/seg-store";
import { Tag } from "../store/annotation-store";

export interface DefectDims {
  width: number;
  height: number;
}

export interface ImageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_DEFECT_SIDE = 640;

export function computeDefectDimensions(imgW: number, imgH: number): DefectDims {
  if (imgW <= 0 || imgH <= 0) return { width: 512, height: 512 };
  const scale = Math.min(1, MAX_DEFECT_SIDE / Math.max(imgW, imgH));
  return {
    width: Math.max(1, Math.round(imgW * scale)),
    height: Math.max(1, Math.round(imgH * scale)),
  };
}

/** Parse hex color (#rrggbb or #rgb) into [r, g, b]. */
function hexToRgb(hex?: string): [number, number, number] {
  if (!hex) return [239, 68, 68];
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  } else if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [239, 68, 68];
}

/** Convert stage coordinates -> raster grid coordinates. */
export function stageToGrid(
  sx: number,
  sy: number,
  imageRect: ImageRect,
  dims: DefectDims
): { gx: number; gy: number } {
  const nx = (sx - imageRect.x) / Math.max(1, imageRect.width);
  const ny = (sy - imageRect.y) / Math.max(1, imageRect.height);
  return {
    gx: nx * dims.width,
    gy: ny * dims.height,
  };
}

/** Stamp a filled circle onto `labelMap` (code = 0 to erase, code > 0 to paint). */
export function stampDefectCircle(
  labelMap: Uint16Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radiusGrid: number,
  code: number,
  isBlocked?: (nx: number, ny: number) => boolean
): void {
  const r = Math.max(0.5, radiusGrid);
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));

  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const dy2 = dy * dy;
    const ny = (y + 0.5) / h;
    const rowOff = y * w;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      if (dx * dx + dy2 <= r2) {
        if (code > 0 && isBlocked && isBlocked((x + 0.5) / w, ny)) {
          continue;
        }
        labelMap[rowOff + x] = code;
      }
    }
  }
}

/** Paint or erase a smooth round capsule segment on `labelMap`. */
export function drawDefectSegment(
  labelMap: Uint16Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  brushDiameterGrid: number,
  code: number,
  isBlocked?: (nx: number, ny: number) => boolean
): void {
  const radius = Math.max(0.5, brushDiameterGrid / 2);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(0.5, radius * 0.25);
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    stampDefectCircle(labelMap, w, h, px, py, radius, code, isBlocked);
  }
}

/**
 * Gradual Drag Magic Wand for Defect Labeling (4-connected BFS).
 * - Starts at (seedX, seedY) in grid coordinates.
 * - Tolerance expands smoothly with drag distance (identical feel to Masking).
 * - Respects Exclusion Mask (`isBlocked`) as an impenetrable barrier.
 * - Treats already-painted pixels of the SAME `targetCode` in `baseLabelMap`
 *   as a barrier wall, so you can draw a closed brush outline and Magic-Wand-fill
 *   the interior without leaking outside.
 */
export function runDefectMagicWandBFS(
  imagePixels: Uint8ClampedArray,
  baseLabelMap: Uint16Array,
  w: number,
  h: number,
  seedX: number,
  seedY: number,
  tolerance: number,
  targetCode: number,
  isBlocked?: (nx: number, ny: number) => boolean
): Uint16Array {
  const result = new Uint16Array(baseLabelMap);
  const sx = Math.max(0, Math.min(w - 1, Math.floor(seedX)));
  const sy = Math.max(0, Math.min(h - 1, Math.floor(seedY)));
  const startIdx = sy * w + sx;

  if (isBlocked && isBlocked((sx + 0.5) / w, (sy + 0.5) / h)) {
    return result;
  }
  if (baseLabelMap[startIdx] === targetCode) {
    return result;
  }

  const p0 = startIdx * 4;
  const r0 = imagePixels[p0];
  const g0 = imagePixels[p0 + 1];
  const b0 = imagePixels[p0 + 2];

  const tol = Math.max(1, Math.min(255, tolerance));
  const tolSum = tol * 3;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  visited[startIdx] = 1;
  result[startIdx] = targetCode;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < w - 1 ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y < h - 1 ? idx + w : -1,
    ];

    for (let k = 0; k < 4; k++) {
      const nIdx = neighbors[k];
      if (nIdx < 0 || visited[nIdx] === 1 || baseLabelMap[nIdx] === targetCode) {
        continue;
      }
      const nxPx = nIdx % w;
      const nyPx = (nIdx - nxPx) / w;
      if (isBlocked && isBlocked((nxPx + 0.5) / w, (nyPx + 0.5) / h)) {
        continue;
      }
      const np = nIdx * 4;
      const dr = Math.abs(imagePixels[np] - r0);
      const dg = Math.abs(imagePixels[np + 1] - g0);
      const db = Math.abs(imagePixels[np + 2] - b0);
      if (dr <= tol && dg <= tol && db <= tol && dr + dg + db <= tolSum) {
        visited[nIdx] = 1;
        result[nIdx] = targetCode;
        queue[tail++] = nIdx;
      }
    }
  }

  return result;
}

/**
 * Rasterize an existing `Mask[]` array (in stage coordinates) into `labelMap`
 * plus a `code -> Tag` lookup table.
 */
export function rasterizeMasksToLabelMap(
  masks: Mask[],
  tags: Tag[],
  imageRect: ImageRect,
  dims: DefectDims
): { labelMap: Uint16Array; tagByCode: Map<number, Tag>; codeByTagId: Map<string, number> } {
  const { width: w, height: h } = dims;
  const labelMap = new Uint16Array(w * h);
  const tagByCode = new Map<number, Tag>();
  const codeByTagId = new Map<string, number>();

  const registerTag = (tag: Tag | undefined): number => {
    if (!tag) return 0;
    const key = String(tag.id ?? tag.name);
    const existing = codeByTagId.get(key);
    if (existing !== undefined) return existing;
    const nextCode = tagByCode.size + 1;
    codeByTagId.set(key, nextCode);
    tagByCode.set(nextCode, tag);
    return nextCode;
  };

  for (const t of tags || []) {
    registerTag(t);
  }

  if (!masks || masks.length === 0 || imageRect.width <= 0 || imageRect.height <= 0) {
    return { labelMap, tagByCode, codeByTagId };
  }

  const sx = w / imageRect.width;
  const sy = h / imageRect.height;

  for (const m of masks) {
    if (!m) continue;
    const code = m.mode === "erase" ? 0 : registerTag(m.tag);
    const x0 = Math.max(0, Math.floor((m.x - imageRect.x) * sx));
    const y0 = Math.max(0, Math.floor((m.y - imageRect.y) * sy));
    const x1 = Math.min(w, Math.ceil((m.x + m.width - imageRect.x) * sx));
    const y1 = Math.min(h, Math.ceil((m.y + m.height - imageRect.y) * sy));
    for (let y = y0; y < y1; y++) {
      const rowOff = y * w;
      for (let x = x0; x < x1; x++) {
        labelMap[rowOff + x] = code;
      }
    }
  }

  return { labelMap, tagByCode, codeByTagId };
}

/**
 * Extract 8-connected components per label from `labelMap`, merge horizontal runs
 * across adjacent rows into compact maximal rectangles, and emit a `Mask[]` array
 * where EVERY connected defect region of the same label shares ONE `strokeId`
 * (= 1 Annotation in the right sidebar).
 */
export function extractConnectedComponentsToMasks(
  labelMap: Uint16Array,
  tagByCode: Map<number, Tag>,
  imageRect: ImageRect,
  dims: DefectDims,
  makeId: () => string
): Mask[] {
  const { width: w, height: h } = dims;
  const total = w * h;
  const compIdMap = new Int32Array(total); // 0 = unvisited
  const queue = new Int32Array(total);
  const masksOut: Mask[] = [];

  const invSx = imageRect.width / Math.max(1, w);
  const invSy = imageRect.height / Math.max(1, h);

  let nextCompId = 1;
  const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];

  for (let startIdx = 0; startIdx < total; startIdx++) {
    const code = labelMap[startIdx];
    if (code === 0 || compIdMap[startIdx] !== 0) continue;

    const tag = tagByCode.get(code);
    if (!tag) continue;

    const compId = nextCompId++;
    let head = 0;
    let tail = 0;
    compIdMap[startIdx] = compId;
    queue[tail++] = startIdx;

    let minY = h;
    let maxY = 0;
    let minX = w;
    let maxX = 0;

    while (head < tail) {
      const idx = queue[head++];
      const cx = idx % w;
      const cy = (idx - cx) / w;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      for (let k = 0; k < 8; k++) {
        const nx = cx + dx8[k];
        const ny = cy + dy8[k];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (compIdMap[nIdx] === 0 && labelMap[nIdx] === code) {
          compIdMap[nIdx] = compId;
          queue[tail++] = nIdx;
        }
      }
    }

    // One shared strokeId for this entire connected defect region
    const strokeId = makeId();

    // Row-by-row RLE + vertical merge of identical [xStart, xEnd] spans
    // Active rects keyed by `${xStart}:${xEnd}`
    type RectSpan = { x0: number; x1: number; y0: number; y1: number };
    let prevRowSpans = new Map<string, RectSpan>();
    const finishedRects: RectSpan[] = [];

    for (let y = minY; y <= maxY; y++) {
      const rowOff = y * w;
      const currRowSpans = new Map<string, RectSpan>();
      let x = minX;
      while (x <= maxX) {
        if (compIdMap[rowOff + x] === compId) {
          const runStart = x;
          while (x <= maxX && compIdMap[rowOff + x] === compId) {
            x++;
          }
          const runEnd = x; // exclusive
          const key = `${runStart}:${runEnd}`;
          const prev = prevRowSpans.get(key);
          if (prev) {
            prev.y1 = y + 1;
            currRowSpans.set(key, prev);
            prevRowSpans.delete(key);
          } else {
            currRowSpans.set(key, { x0: runStart, x1: runEnd, y0: y, y1: y + 1 });
          }
        } else {
          x++;
        }
      }
      // Flush spans from previous row that did not continue
      prevRowSpans.forEach((span) => finishedRects.push(span));
      prevRowSpans = currRowSpans;
    }
    prevRowSpans.forEach((span) => finishedRects.push(span));

    for (const r of finishedRects) {
      masksOut.push({
        x: imageRect.x + r.x0 * invSx,
        y: imageRect.y + r.y0 * invSy,
        width: (r.x1 - r.x0) * invSx,
        height: (r.y1 - r.y0) * invSy,
        id: makeId(),
        strokeId,
        mode: "draw",
        tag,
      });
    }
  }

  return masksOut;
}

/**
 * Render `labelMap` onto an HTMLCanvasElement with uniform semi-transparent fill,
 * crisp 1px outer contour per tag, and optional highlight outline for `selectedStrokeId`.
 */
export function renderDefectOverlayCanvas(
  labelMap: Uint16Array,
  tagByCode: Map<number, Tag>,
  w: number,
  h: number,
  selectedMasks?: Mask[] | null,
  imageRect?: ImageRect,
  targetCanvas?: HTMLCanvasElement
): HTMLCanvasElement {
  const canvas = targetCanvas || document.createElement("canvas");
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  // Precompute RGB per tag code
  const rgbCache = new Map<number, [number, number, number]>();
  tagByCode.forEach((tag, code) => {
    rgbCache.set(code, hexToRgb(tag?.color));
  });

  // Optional selection mask
  let selBuf: Uint8Array | null = null;
  if (selectedMasks && selectedMasks.length > 0 && imageRect && imageRect.width > 0 && imageRect.height > 0) {
    selBuf = new Uint8Array(w * h);
    const sx = w / imageRect.width;
    const sy = h / imageRect.height;
    for (const m of selectedMasks) {
      const x0 = Math.max(0, Math.floor((m.x - imageRect.x) * sx));
      const y0 = Math.max(0, Math.floor((m.y - imageRect.y) * sy));
      const x1 = Math.min(w, Math.ceil((m.x + m.width - imageRect.x) * sx));
      const y1 = Math.min(h, Math.ceil((m.y + m.height - imageRect.y) * sy));
      for (let y = y0; y < y1; y++) {
        const rowOff = y * w;
        for (let x = x0; x < x1; x++) {
          selBuf[rowOff + x] = 1;
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const idx = rowOff + x;
      const code = labelMap[idx];
      if (code === 0) continue;

      const isEdge =
        x === 0 ||
        x === w - 1 ||
        y === 0 ||
        y === h - 1 ||
        labelMap[idx - 1] !== code ||
        labelMap[idx + 1] !== code ||
        labelMap[idx - w] !== code ||
        labelMap[idx + w] !== code;

      const p = idx * 4;
      if (selBuf && selBuf[idx] === 1 && isEdge) {
        // Highlight selected annotation border in bright cyan/blue
        data[p] = 37;
        data[p + 1] = 99;
        data[p + 2] = 235;
        data[p + 3] = 255;
      } else {
        const rgb = rgbCache.get(code) || [239, 68, 68];
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = isEdge ? 235 : 135;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}
