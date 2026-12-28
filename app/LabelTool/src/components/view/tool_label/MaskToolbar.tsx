import React, { useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  Circle,
  Contrast,
  Download,
  Eraser,
  Minus,
  Square,
  Upload,
  Wand2,
  XSquare,
  Check,
  Pencil,
  Undo2,
} from "lucide-react";
import {
  MaskDimensions,
  MaskToolType,
  computeMaskDimensions,
  decodeBase64ToMask,
  drawBrushSegment,
  exportMaskToBase64,
  extractImagePixels,
  fillEllipseMask,
  fillRectMask,
  isNormalizedPointMasked,
  renderHatchedMaskCanvas,
  runMagicWandBFS,
  stampCircle,
} from "../../utils/mask-engine";
import {
  applyExclusionMaskAll,
  clearExclusionMask,
  getExclusionMask,
  saveExclusionMask,
} from "../../services/annotion-service";

export interface UseExclusionMaskArgs {
  datasetId: string | undefined;
  annotationId: string | undefined;
  image: HTMLImageElement | undefined;
}

export interface MaskContextMenuState {
  visible: boolean;
  x: number;
  y: number;
}

const WIDTH_PRESETS = [5, 10, 15, 20, 30, 40, 60, 80, 100, 120];

export function useExclusionMask({
  datasetId,
  annotationId,
  image,
}: UseExclusionMaskArgs) {
  const [isMaskEditing, setIsMaskEditing] = useState(false);
  const [showMaskOverlay, setShowMaskOverlay] = useState(true);
  const [maskTool, setMaskTool] = useState<MaskToolType>("brush");
  const [brushWidth, setBrushWidth] = useState<number>(40);
  const [wandTolerance, setWandTolerance] = useState<number>(0);
  const [maskDims, setMaskDims] = useState<MaskDimensions>({ width: 512, height: 512 });
  const [maskOverlayCanvas, setMaskOverlayCanvas] = useState<HTMLCanvasElement | null>(null);
  const [contextMenu, setContextMenu] = useState<MaskContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
  });
  const [previewLine, setPreviewLine] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [previewShape, setPreviewShape] = useState<{
    type: "rect" | "ellipse";
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [undoCount, setUndoCount] = useState(0);

  const maskDataRef = useRef<Uint8Array | null>(null);
  const imagePixelsRef = useRef<Uint8ClampedArray | null>(null);
  const undoStackRef = useRef<Uint8Array[]>([]);
  const isDrawingMaskRef = useRef(false);
  const isShiftLineRef = useRef(false);
  const dragStartRef = useRef<{ mx: number; my: number } | null>(null);
  const lastMaskPtRef = useRef<{ mx: number; my: number } | null>(null);
  const wandBaseMaskRef = useRef<Uint8Array | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const redrawOverlay = useCallback((buf: Uint8Array, w: number, h: number) => {
    const canvas = renderHatchedMaskCanvas(
      buf,
      w,
      h,
      overlayCanvasRef.current || undefined
    );
    overlayCanvasRef.current = canvas;
    // Clone canvas reference trigger for react-konva to repaint
    const clone = document.createElement("canvas");
    clone.width = w;
    clone.height = h;
    const cctx = clone.getContext("2d");
    if (cctx) cctx.drawImage(canvas, 0, 0);
    setMaskOverlayCanvas(clone);
  }, []);

  const pushUndo = useCallback(() => {
    if (!maskDataRef.current) return;
    const snap = new Uint8Array(maskDataRef.current);
    const stack = undoStackRef.current;
    stack.push(snap);
    if (stack.length > 30) stack.shift();
    setUndoCount(stack.length);
  }, []);

  // Initialize mask buffer & fetch existing mask from server whenever image/annotation changes
  useEffect(() => {
    if (!image || !datasetId || !annotationId) return;
    const dims = computeMaskDimensions(image.naturalWidth || image.width, image.naturalHeight || image.height);
    setMaskDims(dims);
    imagePixelsRef.current = extractImagePixels(image, dims.width, dims.height);
    undoStackRef.current = [];
    setUndoCount(0);
    lastMaskPtRef.current = null;

    let cancelled = false;
    (async () => {
      try {
        const res = await getExclusionMask(datasetId, String(annotationId));
        if (cancelled) return;
        if (res?.status && res?.data?.mask_base64) {
          const decoded = await decodeBase64ToMask(
            res.data.mask_base64,
            dims.width,
            dims.height
          );
          if (cancelled) return;
          maskDataRef.current = decoded;
          redrawOverlay(decoded, dims.width, dims.height);
        } else {
          const empty = new Uint8Array(dims.width * dims.height);
          maskDataRef.current = empty;
          redrawOverlay(empty, dims.width, dims.height);
        }
      } catch {
        if (!cancelled) {
          const empty = new Uint8Array(dims.width * dims.height);
          maskDataRef.current = empty;
          redrawOverlay(empty, dims.width, dims.height);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [image, datasetId, annotationId, redrawOverlay]);

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prev = stack.pop()!;
    maskDataRef.current = prev;
    setUndoCount(stack.length);
    redrawOverlay(prev, maskDims.width, maskDims.height);
  }, [maskDims, redrawOverlay]);

  const handleInvert = useCallback(() => {
    if (!maskDataRef.current) return;
    pushUndo();
    const buf = maskDataRef.current;
    for (let i = 0; i < buf.length; i++) {
      buf[i] = buf[i] === 1 ? 0 : 1;
    }
    redrawOverlay(buf, maskDims.width, maskDims.height);
  }, [maskDims, pushUndo, redrawOverlay]);

  const handleClear = useCallback(() => {
    if (!maskDataRef.current) return;
    pushUndo();
    maskDataRef.current.fill(0);
    lastMaskPtRef.current = null;
    redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
  }, [maskDims, pushUndo, redrawOverlay]);

  const handleApply = useCallback(async () => {
    if (!datasetId || !annotationId || !maskDataRef.current) return;
    const hasAny = maskDataRef.current.some((v) => v === 1);
    try {
      if (!hasAny) {
        await clearExclusionMask(datasetId, String(annotationId));
      } else {
        const b64 = exportMaskToBase64(maskDataRef.current, maskDims.width, maskDims.height);
        await saveExclusionMask(datasetId, String(annotationId), b64);
      }
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Mask saved for this image",
        showConfirmButton: false,
        timer: 1400,
      });
    } catch (err) {
      console.error("Failed to save mask:", err);
      Swal.fire("Error", "Failed to save mask", "error");
    }
  }, [datasetId, annotationId, maskDims]);

  const handleApplyAll = useCallback(async () => {
    if (!datasetId || !maskDataRef.current) return;
    const confirm = await Swal.fire({
      title: "Apply Mask To All Images?",
      text: "This mask will be applied consistently to every image in this dataset and bundled with the trained tool.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ea580c",
      confirmButtonText: "Apply All",
    });
    if (!confirm.isConfirmed) return;

    try {
      const b64 = exportMaskToBase64(maskDataRef.current, maskDims.width, maskDims.height);
      const res = await applyExclusionMaskAll(datasetId, b64);
      if (res?.status) {
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: "Mask applied to entire dataset!",
          showConfirmButton: false,
          timer: 1800,
        });
      } else {
        Swal.fire("Error", res?.message || "Failed to apply mask to dataset", "error");
      }
    } catch (err) {
      console.error("Failed to apply mask all:", err);
      Swal.fire("Error", "Failed to apply mask to dataset", "error");
    }
  }, [datasetId, maskDims]);

  const handleExportMaskPng = useCallback(() => {
    if (!maskDataRef.current) return;
    const b64 = exportMaskToBase64(maskDataRef.current, maskDims.width, maskDims.height);
    const a = document.createElement("a");
    a.href = b64;
    a.download = `mask_${datasetId || "dataset"}.png`;
    a.click();
  }, [datasetId, maskDims]);

  const handleImportMaskPng = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target?.result as string;
        if (!dataUrl) return;
        pushUndo();
        const decoded = await decodeBase64ToMask(dataUrl, maskDims.width, maskDims.height);
        maskDataRef.current = decoded;
        redrawOverlay(decoded, maskDims.width, maskDims.height);
      };
      reader.readAsDataURL(file);
    },
    [maskDims, pushUndo, redrawOverlay]
  );

  // Keyboard shortcuts: Ctrl+M (Edit Mask), Ctrl+Shift+M (Apply All), Alt+M (Toggle Overlay)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        handleApplyAll();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "m") {
        e.preventDefault();
        setIsMaskEditing((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        setShowMaskOverlay((v) => !v);
      } else if (isMaskEditing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if (isMaskEditing && e.key === "Escape") {
        setIsMaskEditing(false);
        setPreviewLine(null);
        setPreviewShape(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMaskEditing, handleApplyAll, handleUndo]);

  // Pointer handlers in normalized image coordinates (nx, ny in [0, 1])
  const onMaskPointerDown = useCallback(
    (nx: number, ny: number, shiftKey: boolean) => {
      if (!maskDataRef.current) return;
      const mx = nx * (maskDims.width - 1);
      const my = ny * (maskDims.height - 1);
      const val: 0 | 1 = maskTool === "eraser" ? 0 : 1;

      isDrawingMaskRef.current = true;
      isShiftLineRef.current = false;
      dragStartRef.current = { mx, my };

      if (maskTool === "wand") {
        pushUndo();
        wandBaseMaskRef.current = new Uint8Array(maskDataRef.current);
        setWandTolerance(14);
        if (imagePixelsRef.current) {
          const filled = runMagicWandBFS(
            imagePixelsRef.current,
            wandBaseMaskRef.current,
            maskDims.width,
            maskDims.height,
            mx,
            my,
            14
          );
          maskDataRef.current = filled;
          redrawOverlay(filled, maskDims.width, maskDims.height);
        }
        return;
      }

      if (maskTool === "circle_stamp") {
        pushUndo();
        const r = Math.max(2, brushWidth / 2);
        const rxNorm = r / Math.max(1, maskDims.width - 1);
        const ryNorm = r / Math.max(1, maskDims.height - 1);
        setPreviewShape({
          type: "ellipse",
          x0: nx - rxNorm,
          y0: ny - ryNorm,
          x1: nx + rxNorm,
          y1: ny + ryNorm,
        });
        return;
      }

      if (maskTool === "rect" || maskTool === "ellipse") {
        pushUndo();
        setPreviewShape({ type: maskTool, x0: nx, y0: ny, x1: nx, y1: ny });
        return;
      }

      // Freehand Brush ('/') or Eraser:
      // - Hold Shift + click & drag => straight line starting from THIS click point (never from previous stroke!)
      // - Normal drag => smooth freehand stroke
      pushUndo();
      if (shiftKey && (maskTool === "brush" || maskTool === "eraser")) {
        isShiftLineRef.current = true;
        setPreviewLine({ x0: nx, y0: ny, x1: nx, y1: ny });
        lastMaskPtRef.current = { mx, my };
        return;
      }

      stampCircle(
        maskDataRef.current,
        maskDims.width,
        maskDims.height,
        mx,
        my,
        brushWidth / 2,
        val
      );
      lastMaskPtRef.current = { mx, my };
      redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
    },
    [maskTool, maskDims, brushWidth, pushUndo, redrawOverlay]
  );

  const onMaskPointerMove = useCallback(
    (nx: number, ny: number, _shiftKey: boolean) => {
      if (!isDrawingMaskRef.current) {
        if (previewLine) setPreviewLine(null);
        return;
      }
      if (!maskDataRef.current || !dragStartRef.current) return;

      const mx = nx * (maskDims.width - 1);
      const my = ny * (maskDims.height - 1);

      if (maskTool === "wand") {
        if (!imagePixelsRef.current || !wandBaseMaskRef.current) return;
        const dist = Math.hypot(
          mx - dragStartRef.current.mx,
          my - dragStartRef.current.my
        );
        const tol = Math.min(255, Math.round(14 + dist * 0.75));
        setWandTolerance(tol);
        const filled = runMagicWandBFS(
          imagePixelsRef.current,
          wandBaseMaskRef.current,
          maskDims.width,
          maskDims.height,
          dragStartRef.current.mx,
          dragStartRef.current.my,
          tol
        );
        maskDataRef.current = filled;
        redrawOverlay(filled, maskDims.width, maskDims.height);
        return;
      }

      if (maskTool === "circle_stamp") {
        const cx = dragStartRef.current.mx;
        const cy = dragStartRef.current.my;
        const dist = Math.hypot(mx - cx, my - cy);
        const r = Math.max(brushWidth / 2, dist);
        const cxNorm = cx / Math.max(1, maskDims.width - 1);
        const cyNorm = cy / Math.max(1, maskDims.height - 1);
        const rxNorm = r / Math.max(1, maskDims.width - 1);
        const ryNorm = r / Math.max(1, maskDims.height - 1);
        setPreviewShape({
          type: "ellipse",
          x0: cxNorm - rxNorm,
          y0: cyNorm - ryNorm,
          x1: cxNorm + rxNorm,
          y1: cyNorm + ryNorm,
        });
        return;
      }

      if (maskTool === "rect" || maskTool === "ellipse") {
        setPreviewShape({
          type: maskTool,
          x0: dragStartRef.current.mx / Math.max(1, maskDims.width - 1),
          y0: dragStartRef.current.my / Math.max(1, maskDims.height - 1),
          x1: nx,
          y1: ny,
        });
        return;
      }

      // Shift straight-line drag preview
      if (isShiftLineRef.current) {
        setPreviewLine({
          x0: dragStartRef.current.mx / Math.max(1, maskDims.width - 1),
          y0: dragStartRef.current.my / Math.max(1, maskDims.height - 1),
          x1: nx,
          y1: ny,
        });
        return;
      }

      // Smooth freehand Brush / Eraser dragging
      const val: 0 | 1 = maskTool === "eraser" ? 0 : 1;
      const prev = lastMaskPtRef.current || dragStartRef.current;
      drawBrushSegment(
        maskDataRef.current,
        maskDims.width,
        maskDims.height,
        prev.mx,
        prev.my,
        mx,
        my,
        brushWidth,
        val
      );
      lastMaskPtRef.current = { mx, my };
      redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
    },
    [maskTool, maskDims, brushWidth, previewLine, redrawOverlay]
  );

  const onMaskPointerUp = useCallback(
    (nx?: number, ny?: number, _shiftKey?: boolean) => {
      if (!isDrawingMaskRef.current) return;
      isDrawingMaskRef.current = false;

      if (maskDataRef.current && dragStartRef.current && nx !== undefined && ny !== undefined) {
        const mx = nx * (maskDims.width - 1);
        const my = ny * (maskDims.height - 1);
        if (maskTool === "circle_stamp") {
          const cx = dragStartRef.current.mx;
          const cy = dragStartRef.current.my;
          const r = Math.max(brushWidth / 2, Math.hypot(mx - cx, my - cy));
          stampCircle(maskDataRef.current, maskDims.width, maskDims.height, cx, cy, r, 1);
          redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
        } else if (maskTool === "rect") {
          fillRectMask(
            maskDataRef.current,
            maskDims.width,
            maskDims.height,
            dragStartRef.current.mx,
            dragStartRef.current.my,
            mx,
            my,
            1
          );
          redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
        } else if (maskTool === "ellipse") {
          fillEllipseMask(
            maskDataRef.current,
            maskDims.width,
            maskDims.height,
            dragStartRef.current.mx,
            dragStartRef.current.my,
            mx,
            my,
            1
          );
          redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
        } else if (isShiftLineRef.current && (maskTool === "brush" || maskTool === "eraser")) {
          const val: 0 | 1 = maskTool === "eraser" ? 0 : 1;
          drawBrushSegment(
            maskDataRef.current,
            maskDims.width,
            maskDims.height,
            dragStartRef.current.mx,
            dragStartRef.current.my,
            mx,
            my,
            brushWidth,
            val
          );
          lastMaskPtRef.current = { mx, my };
          redrawOverlay(maskDataRef.current, maskDims.width, maskDims.height);
        }
      }

      isShiftLineRef.current = false;
      dragStartRef.current = null;
      wandBaseMaskRef.current = null;
      setPreviewLine(null);
      setPreviewShape(null);
      setWandTolerance(0);
    },
    [maskTool, maskDims, brushWidth, redrawOverlay]
  );

  const isMaskedAtNormalized = useCallback(
    (nx: number, ny: number) =>
      isNormalizedPointMasked(maskDataRef.current, maskDims.width, maskDims.height, nx, ny),
    [maskDims]
  );

  const openContextMenu = useCallback((clientX: number, clientY: number) => {
    setContextMenu({ visible: true, x: clientX, y: clientY });
  }, []);

  const closeContextMenu = useCallback(() => {
    setContextMenu((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  return {
    isMaskEditing,
    setIsMaskEditing,
    showMaskOverlay,
    setShowMaskOverlay,
    maskTool,
    setMaskTool,
    brushWidth,
    setBrushWidth,
    wandTolerance,
    maskDims,
    maskOverlayCanvas,
    previewLine,
    previewShape,
    undoCount,
    contextMenu,
    openContextMenu,
    closeContextMenu,
    onMaskPointerDown,
    onMaskPointerMove,
    onMaskPointerUp,
    isMaskedAtNormalized,
    handleUndo,
    handleInvert,
    handleClear,
    handleApply,
    handleApplyAll,
    handleImportMaskPng,
    handleExportMaskPng,
  };
}

export interface LabelToolbarConfig {
  active: boolean;
  kind?: "brush" | "polygon";
  mode?: "None" | "draw" | "erase" | "wand";
  setMode?: (mode: "None" | "draw" | "erase" | "wand") => void;
  brushSize?: number;
  setBrushSize?: (size: number) => void;
  stabilizerEnabled?: boolean;
  setStabilizerEnabled?: (enabled: boolean) => void;
  wandTolerance?: number;
  activeTagName?: string;
  activeTagColor?: string;
  canUndo?: boolean;
  onUndo?: () => void;
  onClear?: () => void;
  onCancelDrawing?: () => void;
  onClose?: () => void;
}

const LABEL_WIDTH_PRESETS = [1, 3, 5, 10, 15, 20, 30, 40, 50, 75, 100];

interface MaskToolbarProps {
  maskState: ReturnType<typeof useExclusionMask>;
  labelToolbar?: LabelToolbarConfig;
}

/** Cognex VPDL Top Label & Mask Toolbar + Right-click Context Menu */
export const MaskToolbar: React.FC<MaskToolbarProps> = ({ maskState, labelToolbar }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    isMaskEditing,
    setIsMaskEditing,
    showMaskOverlay,
    setShowMaskOverlay,
    maskTool,
    setMaskTool,
    brushWidth,
    setBrushWidth,
    wandTolerance,
    undoCount,
    contextMenu,
    closeContextMenu,
    handleUndo,
    handleInvert,
    handleClear,
    handleApply,
    handleApplyAll,
    handleImportMaskPng,
    handleExportMaskPng,
  } = maskState;

  const btnCls = (active: boolean) =>
    `p-1.5 rounded border text-xs flex items-center justify-center transition-colors ${
      active
        ? "bg-orange-500 text-white border-orange-600 shadow-inner"
        : "bg-white text-gray-800 border-gray-300 hover:bg-gray-100"
    }`;

  return (
    <>
      {/* Top Label Toolbar — shown whenever a Label Tool is selected (without requiring Edit Mask) */}
      {!isMaskEditing && labelToolbar?.active && (
        <div
          className="absolute top-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-gray-100/95 backdrop-blur border border-gray-300 rounded shadow-lg px-2 py-1 text-xs text-gray-800 select-none"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <span className="px-2 py-1 font-semibold bg-blue-600 text-white border border-blue-700 rounded flex items-center gap-1.5">
            {labelToolbar.activeTagColor && (
              <span
                className="inline-block w-2.5 h-2.5 rounded-full border border-white/80"
                style={{ backgroundColor: labelToolbar.activeTagColor }}
              />
            )}
            <span>{labelToolbar.activeTagName || "Label"}</span>
          </span>

          {labelToolbar.kind === "brush" && (
            <>
              <button
                title="Brush (B) — Shift+Drag = Straight Line"
                className={btnCls(labelToolbar.mode === "draw")}
                onClick={() => labelToolbar.setMode?.("draw")}
              >
                <Pencil size={15} />
              </button>
              <button
                title="Magic Wand (W) — Click & Drag outward to expand; stops at brush frame & mask"
                className={btnCls(labelToolbar.mode === "wand")}
                onClick={() => labelToolbar.setMode?.("wand")}
              >
                <Wand2 size={15} />
              </button>
              <button
                title="Eraser (E) — Pixel-accurate; Shift+Drag = Straight Erase"
                className={btnCls(labelToolbar.mode === "erase")}
                onClick={() => labelToolbar.setMode?.("erase")}
              >
                <Eraser size={15} />
              </button>
              {labelToolbar.mode === "wand" && (labelToolbar.wandTolerance || 0) > 0 && (
                <span className="px-1.5 py-0.5 bg-blue-600 text-white rounded text-[11px] font-semibold">
                  Tol: {labelToolbar.wandTolerance}
                </span>
              )}

              {typeof labelToolbar.brushSize === "number" && labelToolbar.setBrushSize && (
                <div className="flex items-center gap-1 pl-1 border-l border-gray-300">
                  <span className="text-gray-600 font-medium">Size</span>
                  <button
                    title="Decrease Brush Size"
                    onClick={() =>
                      labelToolbar.setBrushSize?.(Math.max(1, (labelToolbar.brushSize || 10) - 1))
                    }
                    className="w-5 h-5 flex items-center justify-center bg-white border border-gray-300 rounded hover:bg-gray-200 font-bold"
                  >
                    -
                  </button>
                  <select
                    value={
                      LABEL_WIDTH_PRESETS.includes(labelToolbar.brushSize)
                        ? labelToolbar.brushSize
                        : labelToolbar.brushSize
                    }
                    onChange={(e) => labelToolbar.setBrushSize?.(Number(e.target.value))}
                    className="bg-white border border-gray-300 rounded px-1 py-0.5 text-xs font-medium text-gray-900 focus:outline-none"
                  >
                    {!LABEL_WIDTH_PRESETS.includes(labelToolbar.brushSize) && (
                      <option value={labelToolbar.brushSize}>{labelToolbar.brushSize}</option>
                    )}
                    {LABEL_WIDTH_PRESETS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                  <button
                    title="Increase Brush Size"
                    onClick={() =>
                      labelToolbar.setBrushSize?.(Math.min(100, (labelToolbar.brushSize || 10) + 1))
                    }
                    className="w-5 h-5 flex items-center justify-center bg-white border border-gray-300 rounded hover:bg-gray-200 font-bold"
                  >
                    +
                  </button>
                </div>
              )}

              {typeof labelToolbar.stabilizerEnabled === "boolean" &&
                labelToolbar.setStabilizerEnabled && (
                  <label
                    title="Brush Stabilizer — Smooths hand jitter when drawing or erasing"
                    className={`flex items-center gap-1.5 pl-1.5 pr-1.5 py-0.5 border-l border-gray-300 cursor-pointer select-none whitespace-nowrap transition-colors ${
                      labelToolbar.stabilizerEnabled
                        ? "text-blue-700 font-semibold"
                        : "text-gray-600 hover:text-gray-800 font-medium"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={labelToolbar.stabilizerEnabled}
                      onChange={(e) => labelToolbar.setStabilizerEnabled?.(e.target.checked)}
                      className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                    />
                    <span>Stabilizer</span>
                  </label>
                )}
            </>
          )}

          {labelToolbar.kind === "polygon" && labelToolbar.onCancelDrawing && (
            <button
              title="Cancel current polygon (Esc)"
              onClick={labelToolbar.onCancelDrawing}
              className="px-2 py-1 rounded font-medium bg-white border border-gray-300 text-gray-800 hover:bg-gray-200"
            >
              Cancel (Esc)
            </button>
          )}

          <div className="h-4 w-px bg-gray-300 mx-0.5" />

          {labelToolbar.onUndo && (
            <button
              title="Undo (Ctrl+Z)"
              disabled={labelToolbar.canUndo === false}
              onClick={labelToolbar.onUndo}
              className={`px-2 py-1 rounded font-medium flex items-center gap-1 ${
                labelToolbar.canUndo !== false
                  ? "text-gray-800 hover:bg-gray-200"
                  : "text-gray-400 cursor-not-allowed"
              }`}
            >
              <Undo2 size={14} />
              Undo
            </button>
          )}

          {labelToolbar.onClear && (
            <button
              title="Clear Annotations"
              onClick={labelToolbar.onClear}
              className={btnCls(false)}
            >
              <XSquare size={15} />
            </button>
          )}

          <div className="h-4 w-px bg-gray-300 mx-0.5" />

          <button
            onClick={() => setIsMaskEditing(true)}
            title="Switch to Edit Exclusion Mask (Ctrl+M)"
            className="px-2 py-1 rounded font-semibold text-white bg-orange-500 hover:bg-orange-600 flex items-center gap-1"
          >
            <Wand2 size={13} />
            Edit Mask
          </button>

          {labelToolbar.onClose && (
            <button
              onClick={labelToolbar.onClose}
              className="px-2 py-1 rounded font-medium text-gray-700 hover:bg-gray-200"
            >
              Close
            </button>
          )}
        </div>
      )}

      {/* Top Mask Toolbar (Cognex VPDL layout from sample1.jpg) */}
      {isMaskEditing && (
        <div
          className="absolute top-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-gray-100/95 backdrop-blur border border-gray-300 rounded shadow-lg px-2 py-1 text-xs text-gray-800 select-none"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <span className="px-2 py-1 font-semibold bg-orange-500 border border-orange-600 rounded text-white">
            Mask
          </span>
          {labelToolbar && (
            <button
              title="Switch back to Label Tool"
              onClick={() => {
                setIsMaskEditing(false);
                if (labelToolbar.kind === "brush" && labelToolbar.mode === "None") {
                  labelToolbar.setMode?.("draw");
                }
              }}
              className="px-2 py-1 rounded font-medium bg-white border border-gray-300 text-blue-700 hover:bg-blue-50 flex items-center gap-1"
            >
              <Pencil size={13} />
              Label
            </button>
          )}

          {/* Freehand Brush ('/' icon: freehand drag, hold Shift + drag for straight line) */}
          <button
            title="Freehand Brush (Hold Shift + Drag for Straight Line)"
            className={btnCls(maskTool === "brush")}
            onClick={() => setMaskTool("brush")}
          >
            <Minus size={15} className="-rotate-45" />
          </button>

          {/* Expandable Circle Stamp (Click center & drag outward to expand) */}
          <button
            title="Circle Stamp (Click & drag outward to expand circle)"
            className={btnCls(maskTool === "circle_stamp")}
            onClick={() => setMaskTool("circle_stamp")}
          >
            <Circle size={15} />
          </button>

          {/* Magic Wand (Gradual Drag Fill, stops at painted frame) */}
          <button
            title="Magic Wand (Click & drag outward to expand; stops at brush frame)"
            className={btnCls(maskTool === "wand")}
            onClick={() => setMaskTool("wand")}
          >
            <Wand2 size={15} />
          </button>

          {/* Eraser */}
          <button
            title="Mask Eraser (Hold Shift for straight erase)"
            className={btnCls(maskTool === "eraser")}
            onClick={() => setMaskTool("eraser")}
          >
            <Eraser size={15} />
          </button>

          {/* Width selector */}
          <div className="flex items-center gap-1 pl-1 border-l border-gray-300">
            <span className="text-gray-600 font-medium">Width</span>
            <select
              value={WIDTH_PRESETS.includes(brushWidth) ? brushWidth : 40}
              onChange={(e) => setBrushWidth(Number(e.target.value))}
              className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-medium text-gray-900 focus:outline-none"
            >
              {WIDTH_PRESETS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div className="h-4 w-px bg-gray-300 mx-0.5" />

          {/* Rectangle Mask */}
          <button
            title="Rectangle Mask"
            className={btnCls(maskTool === "rect")}
            onClick={() => setMaskTool("rect")}
          >
            <Square size={15} className="stroke-dashed" />
          </button>

          {/* Ellipse Mask */}
          <button
            title="Ellipse / Circle Mask"
            className={btnCls(maskTool === "ellipse")}
            onClick={() => setMaskTool("ellipse")}
          >
            <Circle size={15} strokeDasharray="3 2" />
          </button>

          {/* Invert Mask */}
          <button
            title="Invert Mask"
            className={btnCls(false)}
            onClick={handleInvert}
          >
            <Contrast size={15} />
          </button>

          {/* Clear Mask */}
          <button
            title="Clear Mask"
            className={btnCls(false)}
            onClick={handleClear}
          >
            <XSquare size={15} />
          </button>

          <div className="h-4 w-px bg-gray-300 mx-0.5" />

          {/* Import Mask PNG */}
          <button
            title="Import Mask PNG"
            className={btnCls(false)}
            onClick={() => fileInputRef.current?.click()}
          >
            <Download size={15} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportMaskPng(f);
              e.target.value = "";
            }}
          />

          {/* Export Mask PNG */}
          <button
            title="Export Mask PNG"
            className={btnCls(false)}
            onClick={handleExportMaskPng}
          >
            <Upload size={15} />
          </button>

          <div className="h-4 w-px bg-gray-300 mx-0.5" />

          {/* Undo / Apply / Apply All / Close */}
          <button
            disabled={undoCount === 0}
            onClick={handleUndo}
            className={`px-2 py-1 rounded font-medium ${
              undoCount > 0
                ? "text-gray-800 hover:bg-gray-200"
                : "text-gray-400 cursor-not-allowed"
            }`}
          >
            Undo
          </button>
          <button
            onClick={handleApply}
            className="px-2 py-1 rounded font-medium text-gray-900 hover:bg-orange-100 hover:text-orange-700"
          >
            Apply
          </button>
          <button
            onClick={handleApplyAll}
            className="px-2 py-1 rounded font-semibold text-orange-700 bg-orange-100 hover:bg-orange-200 border border-orange-300"
            title="Apply current mask to ALL images in this dataset"
          >
            Apply All
          </button>
          <button
            onClick={() => setIsMaskEditing(false)}
            className="px-2 py-1 rounded font-medium text-gray-700 hover:bg-gray-200"
          >
            Close
          </button>

          {maskTool === "wand" && wandTolerance > 0 && (
            <span className="ml-1 px-1.5 py-0.5 bg-orange-600 text-white rounded text-[11px] font-semibold">
              Tol: {wandTolerance}
            </span>
          )}
        </div>
      )}

      {/* Quick toggle pill when neither mask editing nor label toolbar is active */}
      {!isMaskEditing && !labelToolbar?.active && (
        <button
          onClick={() => setIsMaskEditing(true)}
          title="Edit Exclusion Mask (Ctrl+M) — or Right-Click on image"
          className="absolute z-20 top-2 left-14 px-3 py-1.5 rounded-md bg-orange-500/90 hover:bg-orange-600 text-white text-xs font-semibold shadow flex items-center gap-1.5"
        >
          <Wand2 size={14} />
          Edit Mask
        </button>
      )}

      {/* Right-click Context Menu (Cognex VPDL style from sample2.jpg) */}
      {contextMenu.visible && (
        <div
          className="fixed inset-0 z-40"
          onClick={closeContextMenu}
          onContextMenu={(e) => {
            e.preventDefault();
            closeContextMenu();
          }}
        >
          <div
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed z-50 w-56 bg-white border border-gray-300 rounded shadow-xl py-1 text-xs text-gray-800 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="w-full px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between text-left"
              onClick={() => {
                setIsMaskEditing(true);
                closeContextMenu();
              }}
            >
              <span className="font-medium">Edit Mask</span>
              <span className="text-gray-400">Ctrl+M</span>
            </button>
            <button
              className="w-full px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between text-left"
              onClick={() => {
                closeContextMenu();
                handleApplyAll();
              }}
            >
              <span className="font-medium text-orange-700">Apply Mask To Tool</span>
              <span className="text-gray-400">Ctrl+Shift+M</span>
            </button>
            <button
              className="w-full px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between text-left"
              onClick={() => {
                closeContextMenu();
                handleApply();
              }}
            >
              <span>Save Mask (Current Image)</span>
            </button>
            <div className="my-1 border-t border-gray-200" />
            <button
              className="w-full px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between text-left"
              onClick={() => {
                setShowMaskOverlay(!showMaskOverlay);
                closeContextMenu();
              }}
            >
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-4 inline-flex items-center justify-center border border-gray-400 rounded-sm bg-blue-50">
                  {showMaskOverlay && <Check size={12} className="text-blue-600" />}
                </span>
                Show Mask Overlay
              </span>
              <span className="text-gray-400">Alt+M</span>
            </button>
            <button
              className="w-full px-3 py-1.5 hover:bg-red-50 text-red-600 flex items-center justify-between text-left"
              onClick={() => {
                handleClear();
                closeContextMenu();
              }}
            >
              <span>Clear Mask</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
