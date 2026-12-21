/**
 * Cognex VPDL-style Exclusion Mask Raster Engine
 * - Operates on a fast working resolution (max side 1024px) for 60fps painting & Magic Wand BFS.
 * - Supports Brush, Line (Shift straight line / point), Eraser, Rect, Ellipse, Invert, Clear.
 * - Magic Wand expands gradually as you drag from the seed point and treats existing mask
 *   pixels as impenetrable barrier walls (never leaks inside a brush-drawn closed frame).
 */

export type MaskToolType =
  | "brush"
  | "circle_stamp"
  | "wand"
  | "eraser"
  | "rect"
  | "ellipse";

export interface MaskDimensions {
  width: number;
  height: number;
}

const MAX_MASK_SIDE = 1024;

export function computeMaskDimensions(imgW: number, imgH: number): MaskDimensions {
  if (imgW <= 0 || imgH <= 0) return { width: 512, height: 512 };
  const scale = Math.min(1, MAX_MASK_SIDE / Math.max(imgW, imgH));
  return {
    width: Math.max(1, Math.round(imgW * scale)),
    height: Math.max(1, Math.round(imgH * scale)),
  };
}

/** Extract RGBA pixel buffer of the source HTMLImageElement at mask working resolution. */
export function extractImagePixels(
  img: HTMLImageElement,
  w: number,
  h: number
): Uint8ClampedArray | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }
}

/** Stamp a filled circle of radius `r` at (cx, cy) onto `mask` (value 1 = masked, 0 = erased). */
export function stampCircle(
  mask: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  value: 0 | 1
): void {
  const r = Math.max(0.5, radius);
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    const rowOff = y * w;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= r2) {
        mask[rowOff + x] = value;
      }
    }
  }
}

/** Draw a smooth capsule/line from (x0, y0) to (x1, y1) with brush diameter `width`. */
export function drawBrushSegment(
  mask: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  brushWidth: number,
  value: 0 | 1
): void {
  const radius = Math.max(1, brushWidth / 2);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1, radius * 0.25);
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    stampCircle(mask, w, h, px, py, radius, value);
  }
}

/** Fill a rectangle on `mask`. */
export function fillRectMask(
  mask: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  value: 0 | 1
): void {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1)));
  const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1)));
  const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1)));
  for (let y = minY; y <= maxY; y++) {
    const rowOff = y * w;
    for (let x = minX; x <= maxX; x++) {
      mask[rowOff + x] = value;
    }
  }
}

/** Fill an ellipse bounded by (x0, y0) and (x1, y1) on `mask`. */
export function fillEllipseMask(
  mask: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  value: 0 | 1
): void {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const rx = Math.max(1, Math.abs(x1 - x0) / 2);
  const ry = Math.max(1, Math.abs(y1 - y0) / 2);
  const minX = Math.max(0, Math.floor(cx - rx));
  const maxX = Math.min(w - 1, Math.ceil(cx + rx));
  const minY = Math.max(0, Math.floor(cy - ry));
  const maxY = Math.min(h - 1, Math.ceil(cy + ry));
  const invRx2 = 1 / (rx * rx);
  const invRy2 = 1 / (ry * ry);
  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    const dy2 = dy * dy * invRy2;
    const rowOff = y * w;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      if (dx * dx * invRx2 + dy2 <= 1.0) {
        mask[rowOff + x] = value;
      }
    }
  }
}

/**
 * Gradual Drag Magic Wand (4-connected BFS with hard barrier enforcement).
 * - Starts at (seedX, seedY).
 * - Tolerance grows smoothly with drag distance `dragDistPx` (like Cognex VPDL).
 * - Any pixel already marked in `baseMask` (value === 1) acts as an impenetrable wall,
 *   so painting a closed frame with the brush and then using Magic Wand outside it
 *   will fill the outside and NEVER leak inside the frame.
 */
export function runMagicWandBFS(
  imagePixels: Uint8ClampedArray,
  baseMask: Uint8Array,
  w: number,
  h: number,
  seedX: number,
  seedY: number,
  tolerance: number
): Uint8Array {
  const result = new Uint8Array(baseMask);
  const sx = Math.max(0, Math.min(w - 1, Math.round(seedX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(seedY)));
  const startIdx = sy * w + sx;

  // If clicked directly on an already-masked barrier pixel, do nothing
  if (baseMask[startIdx] === 1) {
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
  result[startIdx] = 1;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;

    // 4-connected neighbors so diagonal gaps never leak through a 1px+ painted frame
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < w - 1 ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y < h - 1 ? idx + w : -1,
    ];

    for (let k = 0; k < 4; k++) {
      const nIdx = neighbors[k];
      if (nIdx < 0 || visited[nIdx] === 1 || baseMask[nIdx] === 1) {
        continue;
      }
      const np = nIdx * 4;
      const dr = Math.abs(imagePixels[np] - r0);
      const dg = Math.abs(imagePixels[np + 1] - g0);
      const db = Math.abs(imagePixels[np + 2] - b0);
      if (dr <= tol && dg <= tol && db <= tol && dr + dg + db <= tolSum) {
        visited[nIdx] = 1;
        result[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  return result;
}

/**
 * Render binary mask as Cognex VPDL-style diagonal orange/white hatched stripes
 * onto an HTMLCanvasElement (ready for Konva <Image />).
 */
export function renderHatchedMaskCanvas(
  mask: Uint8Array,
  w: number,
  h: number,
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

  // Stripe period scales nicely with image width so hatches look crisp like sample1/sample2
  const stripePeriod = Math.max(10, Math.round(Math.max(w, h) / 48));
  const halfPeriod = stripePeriod >> 1;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const idx = rowOff + x;
      if (mask[idx] === 1) {
        const p = idx * 4;
        // 45-degree diagonal stripe pattern (orange #FF3D00 & light gray/white #F2F2F2)
        const diag = (x + y) % stripePeriod;
        if (diag < halfPeriod) {
          data[p] = 255;
          data[p + 1] = 61;
          data[p + 2] = 0;
          data[p + 3] = 215;
        } else {
          data[p] = 245;
          data[p + 1] = 245;
          data[p + 2] = 245;
          data[p + 3] = 185;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/** Export binary mask (0/1) as a compact base64 PNG data URL (white=masked, black=active). */
export function exportMaskToBase64(mask: Uint8Array, w: number, h: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;
  for (let i = 0; i < mask.length; i++) {
    const v = mask[i] ? 255 : 0;
    const p = i * 4;
    data[p] = v;
    data[p + 1] = v;
    data[p + 2] = v;
    data[p + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL("image/png");
}

/** Decode a base64 PNG data URL into a Uint8Array binary mask of size w*h. */
export function decodeBase64ToMask(
  base64Url: string,
  w: number,
  h: number
): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        resolve(new Uint8Array(w * h));
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      const out = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        // White pixel (or opaque non-black) => masked
        out[i] = pixels[p] > 127 && pixels[p + 3] > 10 ? 1 : 0;
      }
      resolve(out);
    };
    img.onerror = () => resolve(new Uint8Array(w * h));
    img.src = base64Url;
  });
}

/** Check if a normalized coordinate (nx in [0,1], ny in [0,1]) falls inside the exclusion mask. */
export function isNormalizedPointMasked(
  mask: Uint8Array | null,
  w: number,
  h: number,
  nx: number,
  ny: number
): boolean {
  if (!mask || w <= 0 || h <= 0) return false;
  const mx = Math.max(0, Math.min(w - 1, Math.round(nx * (w - 1))));
  const my = Math.max(0, Math.min(h - 1, Math.round(ny * (h - 1))));
  return mask[my * w + mx] === 1;
}
