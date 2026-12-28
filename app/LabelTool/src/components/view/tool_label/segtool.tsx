import { useState, useEffect, useRef, useCallback } from "react";
import { Stage, Layer, Image, Group, Rect, Line, Ellipse, Circle } from "react-konva";
import Konva from "konva";
import useImage from "use-image";
import { useParams } from "react-router-dom";
import { useMainStore } from "../../store/main-store";
import { Eraser, Eye, EyeOff, Pencil, RotateCw, SlidersHorizontal, Wand2 } from "lucide-react";
import { zoomImage } from "../../utils/load-image";
import { v4 as uuidv4 } from "uuid";
import { useSegStore, Mask } from "../../store/seg-store";
import { getOriginalCoordinatesForMask, reverseGetOriginalCoordinatesForMask } from "../../utils/function-seg";
import { useAnnotationStore } from "../../store/annotation-store";
import { MaskToolbar, useExclusionMask } from "./MaskToolbar";
import { extractImagePixels } from "../../utils/mask-engine";
import {
  DefectDims,
  DefectDirtyRect,
  computeDefectDimensions,
  drawDefectQuadraticCurve,
  drawDefectSegment,
  extractConnectedComponentsToMasks,
  patchDefectOverlayCanvas,
  rasterizeMasksToLabelMap,
  renderDefectOverlayCanvas,
  runDefectMagicWandBFS,
  stageToGrid,
  stampDefectCircle,
} from "../../utils/defect-mask-engine";
import { Tag } from "../../store/annotation-store";

interface FreeDrawProps {
  imageUrl: string;
}

const MAX_BRUSH_SIZE = 100;

const FreeDraw: React.FC<FreeDrawProps> = ({ imageUrl }) => {
  const { datasetId } = useParams();
  const stageRef = useRef<Konva.Stage>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isCtrlPressed, setIsCtrlPressed] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const [cursorStagePos, setCursorStagePos] = useState<{ x: number; y: number } | null>(null);
  const [labelWandTolerance, setLabelWandTolerance] = useState<number>(0);

  const lastDefectGridPtRef = useRef<{ gx: number; gy: number } | null>(null);
  const stabilizedPtRef = useRef<{ gx: number; gy: number } | null>(null);
  const prevMidPtRef = useRef<{ gx: number; gy: number } | null>(null);
  const defectOverlayImageRef = useRef<Konva.Image | null>(null);
  const defectLineStartRef = useRef<{ x: number; y: number } | null>(null);
  const wandSeedGridRef = useRef<{ gx: number; gy: number } | null>(null);
  const wandBaseMapRef = useRef<Uint16Array | null>(null);

  const [defectPreviewLine, setDefectPreviewLine] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);

  const [image] = useImage(imageUrl, "anonymous");
  const { containerSize } = useMainStore();
  const { imageSize, annotionDetail, spaceKey } = useAnnotationStore();
  const {
    selectedTag, setSelectedTag,
    masks, setMasks,
    setOriginalMasks,
    history, setHistory,
    historyStep, setHistoryStep,
    canDraw, setCanDraw,
    imageSegTool, setImageSegTool,
    zoom, setZoom,
    stagePos, setStagePos,
    maskSize, setMaskSize,
    stabilizerEnabled, setStabilizerEnabled,
    showSettings, setShowSettings,
    tagsSegTool,
    mode, setMode,
    selectedMaskId,
  } = useSegStore();
  const [showOriginalImage, setShowOriginalImage] = useState(true);

  const maskState = useExclusionMask({
    datasetId,
    annotationId: annotionDetail?.annotation_id ? String(annotionDetail.annotation_id) : undefined,
    image,
  });

  // Raster engine state for high-FPS defect painting, pixel-exact erasing & Magic Wand
  const [defectDims, setDefectDims] = useState<DefectDims>({ width: 512, height: 512 });
  const [defectOverlayCanvas, setDefectOverlayCanvas] = useState<HTMLCanvasElement | null>(null);
  const labelMapRef = useRef<Uint16Array | null>(null);
  const tagByCodeRef = useRef<Map<number, Tag>>(new Map());
  const codeByTagIdRef = useRef<Map<string, number>>(new Map());
  const imagePixelsRef = useRef<Uint8ClampedArray | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const masksRef = useRef<Mask[]>(masks);
  const internalCommitRef = useRef(false);

  useEffect(() => {
    masksRef.current = masks;
  }, [masks]);

  /** Exact pointer position in Konva stage coordinates — immune to zoom/pan/DPI drift. */
  const getStagePointer = (stage: Konva.Stage | null) => {
    if (!stage) return null;
    const ptr = stage.getPointerPosition();
    if (!ptr) return null;
    const transform = stage.getAbsoluteTransform().copy().invert();
    return transform.point(ptr);
  };

  const toNormalized = useCallback(
    (stageX: number, stageY: number) => {
      const nx = (stageX - imageSegTool.x) / Math.max(1, imageSegTool.width);
      const ny = (stageY - imageSegTool.y) / Math.max(1, imageSegTool.height);
      return {
        nx: Math.max(0, Math.min(1, nx)),
        ny: Math.max(0, Math.min(1, ny)),
      };
    },
    [imageSegTool]
  );

  const repaintDefectOverlay = useCallback(
    (buf?: Uint16Array | null, dimsOverride?: DefectDims, selId?: string | null) => {
      const activeBuf = buf ?? labelMapRef.current;
      const dims = dimsOverride ?? defectDims;
      if (!activeBuf || dims.width <= 0 || dims.height <= 0) return;

      const activeSelId = selId !== undefined ? selId : selectedMaskId;
      const selectedList = activeSelId
        ? masksRef.current.filter((m) => m.strokeId === activeSelId || m.id === activeSelId)
        : null;

      const canvas = renderDefectOverlayCanvas(
        activeBuf,
        tagByCodeRef.current,
        dims.width,
        dims.height,
        selectedList,
        imageSegTool,
        overlayCanvasRef.current || undefined
      );
      overlayCanvasRef.current = canvas;

      // Clone so react-konva reliably detects image reference update
      const clone = document.createElement("canvas");
      clone.width = dims.width;
      clone.height = dims.height;
      const cctx = clone.getContext("2d");
      if (cctx) cctx.drawImage(canvas, 0, 0);
      setDefectOverlayCanvas(clone);
    },
    [defectDims, imageSegTool, selectedMaskId]
  );

  /** Fast 60fps dirty-rect repaint directly onto the live Konva overlay canvas during drag. */
  const patchLiveDefectOverlay = useCallback(
    (dirty: DefectDirtyRect) => {
      const activeBuf = labelMapRef.current;
      if (!activeBuf || defectDims.width <= 0 || defectDims.height <= 0) return;

      let canvas = defectOverlayCanvas;
      if (!canvas || canvas.width !== defectDims.width || canvas.height !== defectDims.height) {
        repaintDefectOverlay(activeBuf, defectDims);
        return;
      }

      patchDefectOverlayCanvas(
        canvas,
        activeBuf,
        tagByCodeRef.current,
        defectDims.width,
        defectDims.height,
        dirty
      );
      defectOverlayImageRef.current?.getLayer()?.batchDraw();
    },
    [defectDims, defectOverlayCanvas, repaintDefectOverlay]
  );

  /** Resolve or allocate a numeric code for the currently selected Tag. */
  const getActiveTagCode = useCallback((): number => {
    const activeTag = tagsSegTool[selectedTag];
    if (!activeTag) return 0;
    const key = String(activeTag.id ?? activeTag.name);
    const existing = codeByTagIdRef.current.get(key);
    if (existing !== undefined) {
      tagByCodeRef.current.set(existing, activeTag);
      return existing;
    }
    const nextCode = tagByCodeRef.current.size + 1;
    codeByTagIdRef.current.set(key, nextCode);
    tagByCodeRef.current.set(nextCode, activeTag);
    return nextCode;
  }, [tagsSegTool, selectedTag]);

  /** Convert stage-pixel brush diameter into working raster-grid diameter. */
  const getGridBrushDiameter = useCallback(() => {
    if (imageSegTool.width <= 0 || imageSegTool.height <= 0) return maskSize;
    const scaleX = defectDims.width / imageSegTool.width;
    const scaleY = defectDims.height / imageSegTool.height;
    return Math.max(1, maskSize * ((scaleX + scaleY) * 0.5));
  }, [maskSize, imageSegTool, defectDims]);

  /**
   * Commit current `labelMapRef` into connected-component `masks` + `originalMasks`
   * so EVERY contiguous same-label defect region = 1 single Annotation entry.
   */
  const commitLabelMapToStore = useCallback(
    (pushNewStep: boolean) => {
      if (!labelMapRef.current || imageSegTool.width <= 0 || imageSegTool.height <= 0) return;

      const newMasks = extractConnectedComponentsToMasks(
        labelMapRef.current,
        tagByCodeRef.current,
        imageSegTool,
        defectDims,
        uuidv4
      );

      internalCommitRef.current = true;
      masksRef.current = newMasks;
      setMasks(newMasks);

      const newOriginalMasks = newMasks.map((mask) => {
        const orig = getOriginalCoordinatesForMask(
          mask.x,
          mask.y,
          mask.width,
          mask.height,
          imageSegTool,
          imageSize
        );
        return {
          ...mask,
          x: orig.x,
          y: orig.y,
          width: orig.width,
          height: orig.height,
        };
      });
      setOriginalMasks(newOriginalMasks);

      const baseHistory = history.length === 0 ? [[]] : history.slice(0, historyStep + 1);
      if (pushNewStep) {
        baseHistory.push(newMasks);
        const trimmed = baseHistory.slice(-40);
        setHistory(trimmed);
        setHistoryStep(trimmed.length - 1);
      } else {
        baseHistory[baseHistory.length - 1] = newMasks;
        setHistory(baseHistory);
      }

      repaintDefectOverlay(labelMapRef.current, defectDims);
    },
    [
      imageSegTool,
      defectDims,
      imageSize,
      history,
      historyStep,
      setMasks,
      setOriginalMasks,
      setHistory,
      setHistoryStep,
      repaintDefectOverlay,
    ]
  );

  // Extract image RGBA pixels & working dims whenever source image changes
  useEffect(() => {
    if (!image) return;
    const dims = computeDefectDimensions(
      image.naturalWidth || image.width,
      image.naturalHeight || image.height
    );
    setDefectDims(dims);
    imagePixelsRef.current = extractImagePixels(image, dims.width, dims.height);
  }, [image]);

  // Fit image inside container
  useEffect(() => {
    if (image && containerSize.width && containerSize.height) {
      const containerRatio = containerSize.width / containerSize.height;
      const imageRatio = image.width / image.height;
      let width, height, x, y;
      if (imageRatio > containerRatio) {
        width = containerSize.width;
        height = containerSize.width / imageRatio;
        x = 0;
        y = (containerSize.height - height) / 2;
      } else {
        width = containerSize.height * imageRatio;
        height = containerSize.height;
        x = (containerSize.width - width) / 2;
        y = 0;
      }
      setImageSegTool({ width, height, x, y });
    }
  }, [image, containerSize, setImageSegTool]);

  // Load saved annotations from backend when switching image
  useEffect(() => {
    try {
      if (
        annotionDetail.annotations != null &&
        annotionDetail.annotations[0]?.data != undefined &&
        tagsSegTool.length > 0 &&
        imageSegTool.width > 0 &&
        imageSegTool.height > 0 &&
        !spaceKey
      ) {
        const rawMasks = annotionDetail.annotations[0].data.mask || [];
        setOriginalMasks(rawMasks);
        const convert_masks: Mask[] = rawMasks.map((mask: any) => {
          const rev = reverseGetOriginalCoordinatesForMask(
            mask.x,
            mask.y,
            mask.width,
            mask.height,
            imageSegTool,
            imageSize
          );
          return {
            ...mask,
            x: rev.x,
            y: rev.y,
            width: rev.width,
            height: rev.height,
          };
        });
        setMasks(convert_masks);
        setHistory([convert_masks]);
        setHistoryStep(0);
      }
    } catch (error) {
      console.log(error);
    }
  }, [annotionDetail, imageSegTool, imageSize, tagsSegTool, spaceKey]);

  // Keep raster buffer synced whenever `masks` changes externally (image load, delete in sidebar, undo/redo)
  useEffect(() => {
    if (internalCommitRef.current) {
      internalCommitRef.current = false;
      return;
    }
    if (imageSegTool.width <= 0 || imageSegTool.height <= 0 || defectDims.width <= 0) return;

    const { labelMap, tagByCode, codeByTagId } = rasterizeMasksToLabelMap(
      masks,
      tagsSegTool,
      imageSegTool,
      defectDims
    );
    labelMapRef.current = labelMap;
    tagByCodeRef.current = tagByCode;
    codeByTagIdRef.current = codeByTagId;
    repaintDefectOverlay(labelMap, defectDims);
  }, [masks, tagsSegTool, imageSegTool, defectDims, repaintDefectOverlay]);

  // Repaint selection highlight when user clicks an annotation in the right panel
  useEffect(() => {
    if (labelMapRef.current) {
      repaintDefectOverlay(labelMapRef.current, defectDims, selectedMaskId);
    }
  }, [selectedMaskId, defectDims, repaintDefectOverlay]);

  // Reset per-image state
  useEffect(() => {
    if (!spaceKey) {
      setSelectedTag(0);
      setMode("None");
      setCanDraw(false);
      setHistoryStep(0);
      setHistory([]);
      setMasks([]);
      setOriginalMasks([]);
      setShowOriginalImage(true);
      lastDefectGridPtRef.current = null;
    }
  }, [spaceKey]);

  // Undo / Redo helpers
  const performUndo = useCallback(() => {
    if (historyStep > 0) {
      const nextStep = historyStep - 1;
      const prevMasks = history[nextStep] || [];
      setHistoryStep(nextStep);
      masksRef.current = prevMasks;
      setMasks(prevMasks);
      const newOriginalMasks = prevMasks.map((mask) => {
        const orig = getOriginalCoordinatesForMask(
          mask.x,
          mask.y,
          mask.width,
          mask.height,
          imageSegTool,
          imageSize
        );
        return { ...mask, x: orig.x, y: orig.y, width: orig.width, height: orig.height };
      });
      setOriginalMasks(newOriginalMasks);
    }
  }, [history, historyStep, imageSegTool, imageSize, setHistoryStep, setMasks, setOriginalMasks]);

  const performRedo = useCallback(() => {
    if (historyStep < history.length - 1) {
      const nextStep = historyStep + 1;
      const nextMasks = history[nextStep] || [];
      setHistoryStep(nextStep);
      masksRef.current = nextMasks;
      setMasks(nextMasks);
      const newOriginalMasks = nextMasks.map((mask) => {
        const orig = getOriginalCoordinatesForMask(
          mask.x,
          mask.y,
          mask.width,
          mask.height,
          imageSegTool,
          imageSize
        );
        return { ...mask, x: orig.x, y: orig.y, width: orig.width, height: orig.height };
      });
      setOriginalMasks(newOriginalMasks);
    }
  }, [history, historyStep, imageSegTool, imageSize, setHistoryStep, setMasks, setOriginalMasks]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta") {
        setIsCtrlPressed(true);
      }
      if (maskState.isMaskEditing) return;

      for (let i = 0; i < tagsSegTool.length; i++) {
        if (e.key === (i + 1).toString()) {
          setSelectedTag(i);
          setMode("draw");
          setCanDraw(true);
        }
      }
      const lower = e.key.toLowerCase();
      if (lower === "b" && !e.ctrlKey && !e.metaKey) {
        setMode("draw");
        setCanDraw(true);
      }
      if (lower === "w" && !e.ctrlKey && !e.metaKey) {
        setMode("wand");
        setCanDraw(true);
      }
      if (lower === "e" && !e.ctrlKey && !e.metaKey) {
        setMode("erase");
        setCanDraw(true);
      }
      if ((e.ctrlKey || e.metaKey) && lower === "z") {
        e.preventDefault();
        performUndo();
      }
      if ((e.ctrlKey || e.metaKey) && lower === "y") {
        e.preventDefault();
        performRedo();
      }
      if (e.key === "+" || e.key === "=" || e.key === "]") {
        setMaskSize(Math.min(MAX_BRUSH_SIZE, maskSize + 2));
      }
      if (e.key === "-" || e.key === "_" || e.key === "[") {
        setMaskSize(Math.max(1, maskSize - 2));
      }
      if (e.key === "`") {
        setShowSettings(!showSettings);
      }
      if (lower === "q" && !e.ctrlKey && !e.metaKey) {
        setShowOriginalImage(!showOriginalImage);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta") {
        setIsCtrlPressed(false);
      }
      for (let i = 0; i < tagsSegTool.length; i++) {
        if (e.key === (i + 1).toString()) {
          setCanDraw(true);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [
    maskState.isMaskEditing,
    tagsSegTool,
    maskSize,
    showSettings,
    showOriginalImage,
    performUndo,
    performRedo,
    setSelectedTag,
    setMode,
    setCanDraw,
    setMaskSize,
    setShowSettings,
  ]);

  const handleMouseDown = (e: any) => {
    if (e.evt?.button === 2) return;
    const stage = e.target.getStage() as Konva.Stage | null;
    if (!stage) return;

    if (isCtrlPressed || e.evt?.button === 1) {
      setIsPanning(true);
      const pos = stage.getPointerPosition();
      if (pos) setLastPointerPosition({ x: pos.x, y: pos.y });
      return;
    }

    const pt = getStagePointer(stage);
    if (!pt) return;
    const mouseX = pt.x;
    const mouseY = pt.y;
    setCursorStagePos({ x: mouseX, y: mouseY });

    const insideImage =
      mouseX >= imageSegTool.x &&
      mouseX <= imageSegTool.x + imageSegTool.width &&
      mouseY >= imageSegTool.y &&
      mouseY <= imageSegTool.y + imageSegTool.height;

    if (!insideImage) return;

    // Route to Cognex Exclusion Mask Engine when Mask Editing mode is active
    if (maskState.isMaskEditing) {
      const { nx, ny } = toNormalized(mouseX, mouseY);
      maskState.onMaskPointerDown(nx, ny, Boolean(e.evt?.shiftKey));
      return;
    }

    if (!canDraw || mode === "None") return;

    // Ensure raster buffer exists
    if (!labelMapRef.current) {
      labelMapRef.current = new Uint16Array(defectDims.width * defectDims.height);
    }

    setIsDrawing(true);

    // Magic Wand mode (gradual drag-to-expand BFS, stops at Exclusion Mask & same-tag boundary)
    if (mode === "wand") {
      const code = getActiveTagCode();
      if (code === 0 || !imagePixelsRef.current) return;
      const { gx, gy } = stageToGrid(mouseX, mouseY, imageSegTool, defectDims);
      wandSeedGridRef.current = { gx, gy };
      wandBaseMapRef.current = new Uint16Array(labelMapRef.current);
      setLabelWandTolerance(14);

      const filled = runDefectMagicWandBFS(
        imagePixelsRef.current,
        wandBaseMapRef.current,
        defectDims.width,
        defectDims.height,
        gx,
        gy,
        14,
        code,
        maskState.isMaskedAtNormalized
      );
      labelMapRef.current = filled;
      repaintDefectOverlay(filled, defectDims);
      return;
    }

    // Hold Shift + click & drag => straight line (Brush or Eraser)
    if (e.evt?.shiftKey && (mode === "draw" || mode === "erase")) {
      defectLineStartRef.current = { x: mouseX, y: mouseY };
      setDefectPreviewLine({ x0: mouseX, y0: mouseY, x1: mouseX, y1: mouseY });
      lastDefectGridPtRef.current = stageToGrid(mouseX, mouseY, imageSegTool, defectDims);
      return;
    }

    defectLineStartRef.current = null;
    setDefectPreviewLine(null);

    const { gx, gy } = stageToGrid(mouseX, mouseY, imageSegTool, defectDims);
    lastDefectGridPtRef.current = { gx, gy };
    stabilizedPtRef.current = { gx, gy };
    prevMidPtRef.current = { gx, gy };
    const radiusGrid = getGridBrushDiameter() / 2;

    if (mode === "draw") {
      const code = getActiveTagCode();
      if (code === 0) return;
      const dirty = stampDefectCircle(
        labelMapRef.current,
        defectDims.width,
        defectDims.height,
        gx,
        gy,
        radiusGrid,
        code,
        maskState.isMaskedAtNormalized
      );
      patchLiveDefectOverlay(dirty);
    } else if (mode === "erase") {
      const dirty = stampDefectCircle(
        labelMapRef.current,
        defectDims.width,
        defectDims.height,
        gx,
        gy,
        radiusGrid,
        0
      );
      patchLiveDefectOverlay(dirty);
    }
  };

  const handleMouseMove = (e: any) => {
    const stage = e.target.getStage() as Konva.Stage | null;
    if (!stage) return;
    const rawPos = stage.getPointerPosition();
    if (!rawPos) return;

    if (isPanning) {
      const newPos = {
        x: stagePos.x + (rawPos.x - lastPointerPosition.x),
        y: stagePos.y + (rawPos.y - lastPointerPosition.y),
      };
      setStagePos(newPos);
      setLastPointerPosition({ x: rawPos.x, y: rawPos.y });
      return;
    }

    const pt = getStagePointer(stage);
    if (!pt) return;
    const mouseX = pt.x;
    const mouseY = pt.y;
    setCursorStagePos({ x: mouseX, y: mouseY });

    if (maskState.isMaskEditing) {
      const { nx, ny } = toNormalized(mouseX, mouseY);
      maskState.onMaskPointerMove(nx, ny, Boolean(e.evt?.shiftKey));
      return;
    }

    if (!isDrawing || !canDraw || !labelMapRef.current) return;

    const clampedX = Math.min(Math.max(mouseX, imageSegTool.x), imageSegTool.x + imageSegTool.width);
    const clampedY = Math.min(Math.max(mouseY, imageSegTool.y), imageSegTool.y + imageSegTool.height);

    // Live Magic Wand expansion as user drags outward from seed point
    if (mode === "wand") {
      if (!wandSeedGridRef.current || !wandBaseMapRef.current || !imagePixelsRef.current) return;
      const code = getActiveTagCode();
      if (code === 0) return;
      const { gx, gy } = stageToGrid(clampedX, clampedY, imageSegTool, defectDims);
      const dist = Math.hypot(gx - wandSeedGridRef.current.gx, gy - wandSeedGridRef.current.gy);
      const tol = Math.min(255, Math.round(14 + dist * 0.85));
      setLabelWandTolerance(tol);

      const filled = runDefectMagicWandBFS(
        imagePixelsRef.current,
        wandBaseMapRef.current,
        defectDims.width,
        defectDims.height,
        wandSeedGridRef.current.gx,
        wandSeedGridRef.current.gy,
        tol,
        code,
        maskState.isMaskedAtNormalized
      );
      labelMapRef.current = filled;
      repaintDefectOverlay(filled, defectDims);
      return;
    }

    // Live straight-line preview when Shift-dragging
    if (defectLineStartRef.current) {
      setDefectPreviewLine({
        x0: defectLineStartRef.current.x,
        y0: defectLineStartRef.current.y,
        x1: clampedX,
        y1: clampedY,
      });
      return;
    }

    const rawGrid = stageToGrid(clampedX, clampedY, imageSegTool, defectDims);
    const prevStab = stabilizedPtRef.current || lastDefectGridPtRef.current || rawGrid;
    const prevMid = prevMidPtRef.current || prevStab;
    const diameterGrid = getGridBrushDiameter();

    let nextPt = rawGrid;
    if (stabilizerEnabled) {
      // Adaptive EMA: smoother on slow careful tracing, responsive on fast sweeps
      const dist = Math.hypot(rawGrid.gx - prevStab.gx, rawGrid.gy - prevStab.gy);
      if (dist < 0.35) return;
      const alpha = Math.min(0.65, 0.32 + dist * 0.014);
      nextPt = {
        gx: prevStab.gx + (rawGrid.gx - prevStab.gx) * alpha,
        gy: prevStab.gy + (rawGrid.gy - prevStab.gy) * alpha,
      };
    }

    const nextMid = {
      gx: (prevStab.gx + nextPt.gx) * 0.5,
      gy: (prevStab.gy + nextPt.gy) * 0.5,
    };

    lastDefectGridPtRef.current = rawGrid;
    stabilizedPtRef.current = nextPt;
    prevMidPtRef.current = nextMid;

    if (mode === "draw") {
      const code = getActiveTagCode();
      if (code === 0) return;
      const dirty = stabilizerEnabled
        ? drawDefectQuadraticCurve(
            labelMapRef.current,
            defectDims.width,
            defectDims.height,
            prevMid.gx,
            prevMid.gy,
            prevStab.gx,
            prevStab.gy,
            nextMid.gx,
            nextMid.gy,
            diameterGrid,
            code,
            maskState.isMaskedAtNormalized
          )
        : drawDefectSegment(
            labelMapRef.current,
            defectDims.width,
            defectDims.height,
            prevStab.gx,
            prevStab.gy,
            nextPt.gx,
            nextPt.gy,
            diameterGrid,
            code,
            maskState.isMaskedAtNormalized
          );
      patchLiveDefectOverlay(dirty);
    } else if (mode === "erase") {
      const dirty = stabilizerEnabled
        ? drawDefectQuadraticCurve(
            labelMapRef.current,
            defectDims.width,
            defectDims.height,
            prevMid.gx,
            prevMid.gy,
            prevStab.gx,
            prevStab.gy,
            nextMid.gx,
            nextMid.gy,
            diameterGrid,
            0
          )
        : drawDefectSegment(
            labelMapRef.current,
            defectDims.width,
            defectDims.height,
            prevStab.gx,
            prevStab.gy,
            nextPt.gx,
            nextPt.gy,
            diameterGrid,
            0
          );
      patchLiveDefectOverlay(dirty);
    }
  };

  const handleMouseUp = (e: any) => {
    const stage = e?.target?.getStage?.() as Konva.Stage | null;
    const pt = stage ? getStagePointer(stage) : null;

    if (maskState.isMaskEditing) {
      if (pt) {
        const { nx, ny } = toNormalized(pt.x, pt.y);
        maskState.onMaskPointerUp(nx, ny, Boolean(e.evt?.shiftKey));
      } else {
        maskState.onMaskPointerUp();
      }
      setIsDrawing(false);
      setIsPanning(false);
      return;
    }

    if (isDrawing && labelMapRef.current) {
      if (defectLineStartRef.current) {
        const start = defectLineStartRef.current;
        let endX = defectPreviewLine?.x1 ?? start.x;
        let endY = defectPreviewLine?.y1 ?? start.y;
        if (pt) {
          endX = Math.min(Math.max(pt.x, imageSegTool.x), imageSegTool.x + imageSegTool.width);
          endY = Math.min(Math.max(pt.y, imageSegTool.y), imageSegTool.y + imageSegTool.height);
        }
        const g0 = stageToGrid(start.x, start.y, imageSegTool, defectDims);
        const g1 = stageToGrid(endX, endY, imageSegTool, defectDims);
        const diameterGrid = getGridBrushDiameter();

        if (mode === "draw") {
          const code = getActiveTagCode();
          if (code > 0) {
            drawDefectSegment(
              labelMapRef.current,
              defectDims.width,
              defectDims.height,
              g0.gx,
              g0.gy,
              g1.gx,
              g1.gy,
              diameterGrid,
              code,
              maskState.isMaskedAtNormalized
            );
          }
        } else if (mode === "erase") {
          drawDefectSegment(
            labelMapRef.current,
            defectDims.width,
            defectDims.height,
            g0.gx,
            g0.gy,
            g1.gx,
            g1.gy,
            diameterGrid,
            0
          );
        }
        defectLineStartRef.current = null;
        setDefectPreviewLine(null);
      }

      if (stabilizerEnabled && !defectLineStartRef.current && prevMidPtRef.current && stabilizedPtRef.current && (mode === "draw" || mode === "erase")) {
        const tailEnd = stabilizedPtRef.current;
        const tailStart = prevMidPtRef.current;
        const diameterGrid = getGridBrushDiameter();
        if (mode === "draw") {
          const code = getActiveTagCode();
          if (code > 0) {
            drawDefectSegment(
              labelMapRef.current,
              defectDims.width,
              defectDims.height,
              tailStart.gx,
              tailStart.gy,
              tailEnd.gx,
              tailEnd.gy,
              diameterGrid,
              code,
              maskState.isMaskedAtNormalized
            );
          }
        } else {
          drawDefectSegment(
            labelMapRef.current,
            defectDims.width,
            defectDims.height,
            tailStart.gx,
            tailStart.gy,
            tailEnd.gx,
            tailEnd.gy,
            diameterGrid,
            0
          );
        }
      }
      stabilizedPtRef.current = null;
      prevMidPtRef.current = null;

      // Extract merged connected components (1 contiguous defect = 1 Annotation) and push history
      commitLabelMapToStore(true);
    }

    wandSeedGridRef.current = null;
    wandBaseMapRef.current = null;
    setLabelWandTolerance(0);
    setIsDrawing(false);
    setIsPanning(false);
  };

  const handleWheel = (e: any) => {
    // Support BOTH Alt+Scroll and Shift+Scroll to resize brush/eraser smoothly
    if (e.evt.altKey || e.evt.shiftKey) {
      const step = e.evt.deltaY > 0 ? -2 : 2;
      if (maskState.isMaskEditing) {
        maskState.setBrushWidth(Math.max(2, Math.min(160, maskState.brushWidth + step)));
      } else {
        setMaskSize(Math.max(1, Math.min(MAX_BRUSH_SIZE, maskSize + step)));
      }
      e.evt.preventDefault();
    } else {
      zoomImage(e, setZoom);
      const stage = e.target.getStage();
      if (!stage) return;
      const newPos = { x: stage.x(), y: stage.y() };
      setStagePos(newPos);
    }
  };

  const handleReset = () => {
    setZoom(1);
    setStagePos({ x: 0, y: 0 });
  };

  // Compute CSS cursor strictly on the stage wrapper (never document.body)
  const stageCursor = isCtrlPressed
    ? isPanning
      ? "grabbing"
      : "grab"
    : maskState.isMaskEditing
      ? "crosshair"
      : mode === "wand"
        ? "crosshair"
        : mode === "draw" || mode === "erase"
          ? "none"
          : "default";

  const showCanvasRingCursor =
    !isCtrlPressed &&
    !isPanning &&
    !maskState.isMaskEditing &&
    (mode === "draw" || mode === "erase") &&
    cursorStagePos !== null;

  const activeTagColor = tagsSegTool[selectedTag]?.color || "#ef4444";

  return (
    <div
      className="relative"
      style={{ cursor: stageCursor }}
      onMouseLeave={() => setCursorStagePos(null)}
      onContextMenu={(e) => {
        e.preventDefault();
        maskState.openContextMenu(e.clientX, e.clientY);
      }}
    >
      {/* Top Label & Mask Toolbar + Right-Click Context Menu */}
      <MaskToolbar
        maskState={maskState}
        labelToolbar={{
          active: mode === "draw" || mode === "erase" || mode === "wand",
          kind: "brush",
          mode,
          setMode: (nextMode) => {
            setMode(nextMode);
            setCanDraw(nextMode !== "None");
            maskState.setIsMaskEditing(false);
          },
          brushSize: maskSize,
          setBrushSize: setMaskSize,
          stabilizerEnabled,
          setStabilizerEnabled,
          wandTolerance: labelWandTolerance,
          activeTagName: tagsSegTool[selectedTag]?.name,
          activeTagColor,
          canUndo: historyStep > 0,
          onUndo: performUndo,
          onClear: () => {
            if (labelMapRef.current) {
              labelMapRef.current.fill(0);
              commitLabelMapToStore(true);
            }
          },
          onClose: () => {
            setMode("None");
            setCanDraw(false);
          },
        }}
      />

      <button className="absolute z-10 top-2 left-2 p-3 cursor-pointer" onClick={handleReset}>
        <RotateCw size={25} className="text-orange-400 hover:text-orange-800" />
      </button>
      <button
        className="absolute z-10 top-2 right-0 p-3 cursor-pointer"
        onClick={() => setShowSettings(!showSettings)}
      >
        <SlidersHorizontal size={25} className="text-blue-400 hover:text-blue-800" />
      </button>
      <button
        className="absolute z-10 top-2 right-10 p-3 cursor-pointer"
        onClick={() => setShowOriginalImage(!showOriginalImage)}
      >
        {showOriginalImage ? (
          <Eye size={25} className="text-green-400 hover:text-green-800" />
        ) : (
          <EyeOff size={25} className="text-red-400 hover:text-red-800" />
        )}
      </button>

      {!maskState.isMaskEditing && (mode === "draw" || mode === "erase" || mode === "wand") && (
        <div className="absolute z-10 top-12 left-2 bg-black/70 text-white px-3 py-1 rounded-md flex items-center text-xs pointer-events-none">
          {mode === "wand" ? (
            <>
              <span className="font-medium mr-1">Magic Wand</span>
              <span className="ml-1 opacity-80">(Click &amp; Drag to expand)</span>
            </>
          ) : (
            <>
              <span className="font-medium mr-1">{mode === "erase" ? "Eraser:" : "Brush:"}</span>
              <span className="font-bold">{maskSize}px</span>
              <span className="ml-2 opacity-75">(Alt/Shift+Scroll = Size, Shift+Drag = Line)</span>
            </>
          )}
        </div>
      )}

      {showSettings && (
        <div
          className="absolute top-12 right-14 z-20 bg-white p-6 rounded-xl shadow-2xl border border-gray-100 cursor-default"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 mb-5">
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                mode === "draw"
                  ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => {
                setMode("draw");
                setCanDraw(true);
                maskState.setIsMaskEditing(false);
              }}
            >
              <div className="flex items-center">
                <Pencil size={15} className="mr-1.5" />
                Brush (B)
              </div>
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                mode === "wand"
                  ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => {
                setMode("wand");
                setCanDraw(true);
                maskState.setIsMaskEditing(false);
              }}
            >
              <div className="flex items-center">
                <Wand2 size={15} className="mr-1.5" />
                Wand (W)
              </div>
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                mode === "erase"
                  ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => {
                setMode("erase");
                setCanDraw(true);
                maskState.setIsMaskEditing(false);
              }}
            >
              <div className="flex items-center">
                <Eraser size={15} className="mr-1.5" />
                Eraser (E)
              </div>
            </button>
          </div>
          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 shadow-inner">
            <p className="mb-3 font-medium text-gray-700 flex items-center">
              <Pencil size={18} className="mr-2 text-blue-500" />
              Brush / Eraser Size:{" "}
              <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 font-semibold rounded-md">
                {maskSize}
              </span>
            </p>
            <div className="flex items-center gap-4 mb-3">
              <button
                onClick={() => setMaskSize(Math.max(1, maskSize - 1))}
                className="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium"
                id="decrease-size"
              >
                -
              </button>
              <input
                type="range"
                value={maskSize}
                onChange={(e) => setMaskSize(Number(e.target.value))}
                min={1}
                max={MAX_BRUSH_SIZE}
                step={1}
                className="flex-1 h-2 bg-gradient-to-r from-blue-200 to-blue-400 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <button
                onClick={() => setMaskSize(Math.min(MAX_BRUSH_SIZE, maskSize + 1))}
                className="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium"
                id="increase-size"
              >
                +
              </button>
            </div>
            <div className="flex justify-between text-xs text-gray-600 mt-2 font-medium">
              <span className="bg-gray-100 px-2 py-1 rounded-md">1</span>
              <span className="bg-gray-100 px-2 py-1 rounded-md">50</span>
              <span className="bg-gray-100 px-2 py-1 rounded-md">100</span>
            </div>
          </div>
        </div>
      )}

      <Stage
        ref={stageRef}
        width={containerSize.width}
        height={containerSize.height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        scaleX={zoom}
        scaleY={zoom}
        x={stagePos.x}
        y={stagePos.y}
      >
        <Layer>
          <Image
            image={image}
            x={imageSegTool.x}
            y={imageSegTool.y}
            width={imageSegTool.width}
            height={imageSegTool.height}
          />

          {/* Unified 60fps Raster Defect Overlay (zero alpha-stacking, crisp contours) */}
          {showOriginalImage && defectOverlayCanvas && (
            <Image
              ref={defectOverlayImageRef}
              image={defectOverlayCanvas}
              x={imageSegTool.x}
              y={imageSegTool.y}
              width={imageSegTool.width}
              height={imageSegTool.height}
              listening={false}
            />
          )}

          {/* Live Defect Straight-Line Preview (Hold Shift + Drag) */}
          {!maskState.isMaskEditing && defectPreviewLine && (
            <Line
              points={[
                defectPreviewLine.x0,
                defectPreviewLine.y0,
                defectPreviewLine.x1,
                defectPreviewLine.y1,
              ]}
              stroke={mode === "erase" ? "#ef4444" : activeTagColor}
              strokeWidth={maskSize}
              dash={mode === "erase" ? [6 / zoom, 4 / zoom] : undefined}
              lineCap="round"
              opacity={0.55}
              listening={false}
            />
          )}

          {/* Cognex-style Diagonal Orange/White Hatched Exclusion Mask Overlay */}
          {maskState.showMaskOverlay && maskState.maskOverlayCanvas && (
            <Image
              image={maskState.maskOverlayCanvas}
              x={imageSegTool.x}
              y={imageSegTool.y}
              width={imageSegTool.width}
              height={imageSegTool.height}
              listening={false}
            />
          )}

          {/* Live Straight-Line Preview (when holding Shift in Mask mode) */}
          {maskState.isMaskEditing && maskState.previewLine && (
            <Line
              points={[
                imageSegTool.x + maskState.previewLine.x0 * imageSegTool.width,
                imageSegTool.y + maskState.previewLine.y0 * imageSegTool.height,
                imageSegTool.x + maskState.previewLine.x1 * imageSegTool.width,
                imageSegTool.y + maskState.previewLine.y1 * imageSegTool.height,
              ]}
              stroke="#ff3d00"
              strokeWidth={Math.max(
                2,
                (maskState.brushWidth / maskState.maskDims.width) * imageSegTool.width
              )}
              dash={[8, 6]}
              lineCap="round"
              opacity={0.85}
              listening={false}
            />
          )}

          {/* Live Rect / Ellipse Mask Preview */}
          {maskState.isMaskEditing && maskState.previewShape?.type === "rect" && (
            <Rect
              x={
                imageSegTool.x +
                Math.min(maskState.previewShape.x0, maskState.previewShape.x1) * imageSegTool.width
              }
              y={
                imageSegTool.y +
                Math.min(maskState.previewShape.y0, maskState.previewShape.y1) * imageSegTool.height
              }
              width={Math.abs(maskState.previewShape.x1 - maskState.previewShape.x0) * imageSegTool.width}
              height={
                Math.abs(maskState.previewShape.y1 - maskState.previewShape.y0) * imageSegTool.height
              }
              stroke="#ff3d00"
              strokeWidth={2 / zoom}
              dash={[6 / zoom, 4 / zoom]}
              fill="rgba(255, 61, 0, 0.25)"
              listening={false}
            />
          )}
          {maskState.isMaskEditing && maskState.previewShape?.type === "ellipse" && (
            <Ellipse
              x={
                imageSegTool.x +
                ((maskState.previewShape.x0 + maskState.previewShape.x1) / 2) * imageSegTool.width
              }
              y={
                imageSegTool.y +
                ((maskState.previewShape.y0 + maskState.previewShape.y1) / 2) * imageSegTool.height
              }
              radiusX={
                (Math.abs(maskState.previewShape.x1 - maskState.previewShape.x0) / 2) *
                imageSegTool.width
              }
              radiusY={
                (Math.abs(maskState.previewShape.y1 - maskState.previewShape.y0) / 2) *
                imageSegTool.height
              }
              stroke="#ff3d00"
              strokeWidth={2 / zoom}
              dash={[6 / zoom, 4 / zoom]}
              fill="rgba(255, 61, 0, 0.25)"
              listening={false}
            />
          )}

          {/* Zero-Offset On-Canvas Brush / Eraser Cursor Ring */}
          {showCanvasRingCursor && cursorStagePos && (
            <Group x={cursorStagePos.x} y={cursorStagePos.y} listening={false}>
              {/* Outer white contrast ring */}
              <Circle
                radius={Math.max(0.5, maskSize / 2)}
                stroke="#ffffff"
                strokeWidth={2.5 / zoom}
                opacity={0.9}
              />
              {/* Main colored / dashed ring matching exact paint/erase radius */}
              <Circle
                radius={Math.max(0.5, maskSize / 2)}
                stroke={mode === "erase" ? "#ef4444" : activeTagColor}
                strokeWidth={1.5 / zoom}
                dash={mode === "erase" ? [4 / zoom, 3 / zoom] : undefined}
                fill={mode === "erase" ? "rgba(239, 68, 68, 0.12)" : undefined}
              />
              {/* Exact center crosshair dot */}
              {mode === "erase" ? (
                <>
                  <Line
                    points={[-4 / zoom, 0, 4 / zoom, 0]}
                    stroke="#ef4444"
                    strokeWidth={1.2 / zoom}
                  />
                  <Line
                    points={[0, -4 / zoom, 0, 4 / zoom]}
                    stroke="#ef4444"
                    strokeWidth={1.2 / zoom}
                  />
                </>
              ) : (
                <Circle radius={1.5 / zoom} fill={activeTagColor} stroke="#ffffff" strokeWidth={0.5 / zoom} />
              )}
            </Group>
          )}
        </Layer>
      </Stage>
    </div>
  );
};

export default FreeDraw;
