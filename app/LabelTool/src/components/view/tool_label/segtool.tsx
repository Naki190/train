import { useState, useEffect, useRef } from "react";
import { Stage, Layer, Image, Group, Rect, Line, Ellipse } from "react-konva";
import useImage from "use-image";
import { useParams } from "react-router-dom";
import { useMainStore } from "../../store/main-store";
import { Eraser, Eye, EyeOff, Pencil, RotateCw, SlidersHorizontal } from "lucide-react";
import { zoomImage } from "../../utils/load-image";
import { v4 as uuidv4 } from 'uuid';
import { useSegStore } from "../../store/seg-store";
import { getOriginalCoordinatesForMask, reverseGetOriginalCoordinatesForMask } from "../../utils/function-seg";
import { useAnnotationStore } from "../../store/annotation-store";
import { MaskToolbar, useExclusionMask } from "./MaskToolbar";

interface FreeDrawProps {
  imageUrl: string;
}

const FreeDraw: React.FC<FreeDrawProps> = ({ imageUrl }) => {
  const { datasetId } = useParams();
  const [isDrawing, setIsDrawing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isCtrlPressed, setIsCtrlPressed] = useState(false);
  const [lastPointerPosition, setLastPointerPosition] = useState({ x: 0, y: 0 });
  const lastDefectPtRef = useRef<{ x: number; y: number } | null>(null);
  const defectLineStartRef = useRef<{ x: number; y: number } | null>(null);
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
    showSettings, setShowSettings,
    tagsSegTool,
    mode, setMode,
    selectedMaskId
  } = useSegStore();
  const [showOriginalImage, setShowOriginalImage] = useState(true);

  const maskState = useExclusionMask({
    datasetId,
    annotationId: annotionDetail?.annotation_id ? String(annotionDetail.annotation_id) : undefined,
    image,
  });

  const toNormalized = (stageX: number, stageY: number) => {
    const nx = (stageX - imageSegTool.x) / Math.max(1, imageSegTool.width);
    const ny = (stageY - imageSegTool.y) / Math.max(1, imageSegTool.height);
    return {
      nx: Math.max(0, Math.min(1, nx)),
      ny: Math.max(0, Math.min(1, ny)),
    };
  };

  // Clip defect brush stamp against exclusion mask so defect annotation NEVER spills into masked zones
  const isDefectStampBlocked = (cx: number, cy: number) => {
    const { nx, ny } = toNormalized(cx, cy);
    return maskState.isMaskedAtNormalized(nx, ny);
  };

  const masksRef = useRef<any[]>(masks);
  const currentStrokeIdRef = useRef<string | null>(null);
  useEffect(() => {
    masksRef.current = masks;
  }, [masks]);

  const buildDefectStampsAlongSegment = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    strokeId?: string
  ) => {
    const stamps: any[] = [];
    const activeStrokeId = strokeId || currentStrokeIdRef.current || uuidv4();
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const step = Math.max(1, maskSize * 0.3);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (!isDefectStampBlocked(sx, sy)) {
        stamps.push({
          x: sx - maskSize / 2,
          y: sy - maskSize / 2,
          width: maskSize,
          height: maskSize,
          id: uuidv4(),
          strokeId: activeStrokeId,
          mode: 'draw',
          tag: tagsSegTool[selectedTag],
        });
      }
    }
    return stamps;
  };

  // Accurate eraser: removes stamps whose center lies within exact eraser radius (maskSize / 2)
  const eraseMasksAlongSegment = (currentMasks: any[], x0: number, y0: number, x1: number, y1: number) => {
    const radius = Math.max(1, maskSize / 2);
    const r2 = radius * radius;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const step = Math.max(1, radius * 0.4);
    const steps = Math.max(1, Math.ceil(dist / step));
    const samplePts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      samplePts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
    }
    return currentMasks.filter((m) => {
      const cx = m.x + m.width / 2;
      const cy = m.y + m.height / 2;
      for (let i = 0; i < samplePts.length; i++) {
        const dx = cx - samplePts[i].x;
        const dy = cy - samplePts[i].y;
        if (dx * dx + dy * dy <= r2) {
          return false;
        }
      }
      return true;
    });
  };

  const commitDefectMasks = (newMasks: any[], pushNewStep: boolean) => {
    masksRef.current = newMasks;
    setMasks(newMasks);
    const newOriginalMasks = newMasks.map(mask => ({
      ...mask,
      x: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).x,
      y: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).y,
      width: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).width,
      height: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).height,
    }));
    setOriginalMasks(newOriginalMasks);
    const newHistory = history.slice(0, historyStep + 1);
    if (pushNewStep) {
      newHistory.push(newMasks);
      setHistory(newHistory);
      setHistoryStep(historyStep + 1);
    } else {
      newHistory[historyStep] = newMasks;
      setHistory(newHistory);
    }
  };

  // Get coordinates relative to original image
  useEffect(() => {
    try {
      if (annotionDetail.annotations != null && annotionDetail.annotations[0].data != undefined && tagsSegTool.length > 0 && imageSegTool.width > 0 && imageSegTool.height > 0 && !spaceKey) {
        setOriginalMasks(annotionDetail.annotations[0].data.mask);
        const convert_masks = annotionDetail.annotations[0].data.mask.map((mask: any) => ({
          ...mask,
          x: reverseGetOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).x,
          y: reverseGetOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).y,
          width: reverseGetOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).width,
          height: reverseGetOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).height,
        }));
        setMasks(convert_masks);
      }
    } catch (error) {
      console.log(error);
    }
  }, [annotionDetail, imageSegTool, imageSize, tagsSegTool, spaceKey]);

  useEffect(() => {
    const adjustedSize = Math.ceil(maskSize * zoom);

    if (isCtrlPressed) {
      document.body.style.cursor = isPanning ? 'grabbing' : 'grab';
    } else if (maskState.isMaskEditing) {
      document.body.style.cursor = 'crosshair';
    } else if (mode === 'None') {
      document.body.style.cursor = `default`;
    } else if (mode === 'draw') {
      document.body.style.cursor = `url('data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${adjustedSize}" height="${adjustedSize}" viewBox="0 0 ${adjustedSize} ${adjustedSize}" fill="black" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="0" width="${adjustedSize}" height="${adjustedSize}" fill="black"/></svg>`
      )}') ${adjustedSize / 2} ${adjustedSize / 2}, auto`;
    } else if (mode === 'erase') {
      document.body.style.cursor = `url('data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${adjustedSize}" height="${adjustedSize}" viewBox="0 0 ${adjustedSize} ${adjustedSize}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="0" width="${adjustedSize}" height="${adjustedSize}" fill="none" stroke="currentColor"/><path d="M${adjustedSize * 0.25} ${adjustedSize * 0.5}L${adjustedSize * 0.5} ${adjustedSize * 0.75}"/></svg>`
      )}') ${adjustedSize / 2} ${adjustedSize / 2}, auto`;
    }
  }, [mode, maskSize, zoom, isCtrlPressed, isPanning, maskState.isMaskEditing]);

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

  useEffect(() => {
    if (!spaceKey) {
      setSelectedTag(0);
      setMode('None');
      setCanDraw(false);
      setHistoryStep(0);
      setHistory([]);
      setMasks([]);
      setOriginalMasks([]);
      setShowOriginalImage(true);
      lastDefectPtRef.current = null;
    }
  }, [spaceKey]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        setIsCtrlPressed(true);
      }
      if (maskState.isMaskEditing) return;

      for (let i = 0; i < tagsSegTool.length; i++) {
        if (e.key === (i + 1).toString()) {
          setSelectedTag(i);
          setMode('draw');
          setCanDraw(true);
        }
      }
      if (e.key === 'e') {
        setMode('erase');
        setCanDraw(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (historyStep > 0) {
          setHistoryStep(historyStep - 1);
          setMasks(history[historyStep - 1]);
          const newOriginalMasks = history[historyStep - 1].map(mask => ({
            ...mask,
            x: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).x,
            y: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).y,
            width: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).width,
            height: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).height,
          }));
          setOriginalMasks(newOriginalMasks);
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        if (historyStep < history.length - 1) {
          setHistoryStep(historyStep + 1);
          setMasks(history[historyStep + 1]);
          const newOriginalMasks = history[historyStep + 1].map(mask => ({
            ...mask,
            x: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).x,
            y: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).y,
            width: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).width,
            height: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).height,
          }));
          setOriginalMasks(newOriginalMasks);
        }
      }
      if (e.key === '+' || e.key === '=') {
        if (showSettings) {
          document.getElementById('increase-size')?.click();
        } else if (maskSize < 50) {
          setMaskSize(Math.min(50, maskSize + 1));
        }
      }
      if (e.key === '`') {
        setShowSettings(!showSettings);
      }
      if (e.key === 'q' || e.key === 'Q') {
        setShowOriginalImage(!showOriginalImage);
      }
      if (e.key === '-' || e.key === '_') {
        if (showSettings) {
          document.getElementById('decrease-size')?.click();
        } else if (maskSize > 1) {
          setMaskSize(Math.max(1, maskSize - 1));
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        setIsCtrlPressed(false);
      }
      for (let i = 0; i < tagsSegTool.length; i++) {
        if (e.key === (i + 1).toString()) {
          setCanDraw(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    historyStep, history, canDraw, setCanDraw, setHistoryStep, setMasks, setOriginalMasks,
    setMode, setSelectedTag, tagsSegTool, showSettings, maskSize, showOriginalImage,
    setShowOriginalImage, maskState.isMaskEditing
  ]);

  const handleMouseDown = (e: any) => {
    // Ignore right-click (handled by context menu)
    if (e.evt?.button === 2) return;

    if (isCtrlPressed) {
      setIsPanning(true);
      const pos = e.target.getStage().getPointerPosition();
      setLastPointerPosition({ x: pos.x, y: pos.y });
      return;
    }

    const pos = e.target.getStage().getPointerPosition();
    const mouseX = (pos.x - stagePos.x) / zoom;
    const mouseY = (pos.y - stagePos.y) / zoom;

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

    if (!canDraw) return;
    setIsDrawing(true);

    // Assign a single strokeId for the entire drag/line gesture so 1 stroke = 1 Annotation item
    const newStrokeId = uuidv4();
    currentStrokeIdRef.current = newStrokeId;

    // Hold Shift + click & drag => straight line starting at THIS click point (never from previous stroke!)
    if (e.evt?.shiftKey && (mode === 'draw' || mode === 'erase')) {
      defectLineStartRef.current = { x: mouseX, y: mouseY };
      setDefectPreviewLine({ x0: mouseX, y0: mouseY, x1: mouseX, y1: mouseY });
      lastDefectPtRef.current = { x: mouseX, y: mouseY };
      return;
    }

    defectLineStartRef.current = null;
    setDefectPreviewLine(null);
    lastDefectPtRef.current = { x: mouseX, y: mouseY };

    if (mode === 'draw') {
      if (!isDefectStampBlocked(mouseX, mouseY)) {
        const stamp = {
          x: mouseX - maskSize / 2,
          y: mouseY - maskSize / 2,
          width: maskSize,
          height: maskSize,
          id: uuidv4(),
          strokeId: newStrokeId,
          mode: 'draw',
          tag: tagsSegTool[selectedTag],
        };
        commitDefectMasks([...masksRef.current, stamp], true);
      }
    } else if (mode === 'erase') {
      const newMasks = eraseMasksAlongSegment(masksRef.current, mouseX, mouseY, mouseX, mouseY);
      commitDefectMasks(newMasks, true);
    }
  };

  const handleMouseMove = (e: any) => {
    const pos = e.target.getStage().getPointerPosition();

    if (isPanning && isCtrlPressed) {
      const newPos = {
        x: stagePos.x + (pos.x - lastPointerPosition.x),
        y: stagePos.y + (pos.y - lastPointerPosition.y),
      };
      setStagePos(newPos);
      setLastPointerPosition({ x: pos.x, y: pos.y });
      return;
    }

    const mouseX = (pos.x - stagePos.x) / zoom;
    const mouseY = (pos.y - stagePos.y) / zoom;

    if (maskState.isMaskEditing) {
      const { nx, ny } = toNormalized(mouseX, mouseY);
      maskState.onMaskPointerMove(nx, ny, Boolean(e.evt?.shiftKey));
      return;
    }

    if (!isDrawing || !canDraw) return;

    const x = Math.min(Math.max(mouseX, imageSegTool.x), imageSegTool.x + imageSegTool.width);
    const y = Math.min(Math.max(mouseY, imageSegTool.y), imageSegTool.y + imageSegTool.height);

    // Live straight-line preview when Shift-dragging
    if (defectLineStartRef.current) {
      setDefectPreviewLine({
        x0: defectLineStartRef.current.x,
        y0: defectLineStartRef.current.y,
        x1: x,
        y1: y,
      });
      return;
    }

    const prev = lastDefectPtRef.current || { x, y };
    lastDefectPtRef.current = { x, y };

    if (mode === 'draw') {
      const stamps = buildDefectStampsAlongSegment(
        prev.x,
        prev.y,
        x,
        y,
        currentStrokeIdRef.current || undefined
      );
      if (stamps.length > 0) {
        commitDefectMasks([...masksRef.current, ...stamps], false);
      }
    } else if (mode === 'erase') {
      const newMasks = eraseMasksAlongSegment(masksRef.current, prev.x, prev.y, x, y);
      if (newMasks.length !== masksRef.current.length) {
        commitDefectMasks(newMasks, false);
      }
    }
  };

  const handleMouseUp = (e: any) => {
    const stage = e?.target?.getStage?.();
    const pos = stage?.getPointerPosition?.();

    if (maskState.isMaskEditing) {
      if (pos) {
        const mouseX = (pos.x - stagePos.x) / zoom;
        const mouseY = (pos.y - stagePos.y) / zoom;
        const { nx, ny } = toNormalized(mouseX, mouseY);
        maskState.onMaskPointerUp(nx, ny, Boolean(e.evt?.shiftKey));
      } else {
        maskState.onMaskPointerUp();
      }
    } else if (defectLineStartRef.current) {
      const start = defectLineStartRef.current;
      let endX = defectPreviewLine?.x1 ?? start.x;
      let endY = defectPreviewLine?.y1 ?? start.y;
      if (pos) {
        const mx = (pos.x - stagePos.x) / zoom;
        const my = (pos.y - stagePos.y) / zoom;
        endX = Math.min(Math.max(mx, imageSegTool.x), imageSegTool.x + imageSegTool.width);
        endY = Math.min(Math.max(my, imageSegTool.y), imageSegTool.y + imageSegTool.height);
      }
      if (mode === 'draw') {
        const stamps = buildDefectStampsAlongSegment(
          start.x,
          start.y,
          endX,
          endY,
          currentStrokeIdRef.current || uuidv4()
        );
        if (stamps.length > 0) {
          commitDefectMasks([...masksRef.current, ...stamps], true);
        }
      } else if (mode === 'erase') {
        const newMasks = eraseMasksAlongSegment(masksRef.current, start.x, start.y, endX, endY);
        commitDefectMasks(newMasks, true);
      }
      defectLineStartRef.current = null;
      setDefectPreviewLine(null);
    }

    currentStrokeIdRef.current = null;
    setIsDrawing(false);
    setIsPanning(false);
  };

  const handleWheel = (e: any) => {
    if (e.evt.shiftKey) {
      const delta = e.evt.deltaY > 0 ? -2 : 2;
      if (maskState.isMaskEditing) {
        maskState.setBrushWidth(Math.max(2, Math.min(160, maskState.brushWidth + delta)));
      } else {
        const newSize = Math.max(1, Math.min(50, maskSize + (delta > 0 ? 1 : -1)));
        setMaskSize(newSize);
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

  return (
    <div
      className="relative"
      onContextMenu={(e) => {
        e.preventDefault();
        maskState.openContextMenu(e.clientX, e.clientY);
      }}
    >
      {/* Top Label & Mask Toolbar + Right-Click Context Menu */}
      <MaskToolbar
        maskState={maskState}
        labelToolbar={{
          active: mode === 'draw' || mode === 'erase',
          kind: 'brush',
          mode,
          setMode: (nextMode) => {
            setMode(nextMode);
            setCanDraw(nextMode !== 'None');
            maskState.setIsMaskEditing(false);
          },
          brushSize: maskSize,
          setBrushSize: setMaskSize,
          activeTagName: tagsSegTool[selectedTag]?.name,
          activeTagColor: tagsSegTool[selectedTag]?.color,
          canUndo: historyStep > 0,
          onUndo: () => {
            if (historyStep > 0) {
              const prevMasks = history[historyStep - 1] || [];
              setHistoryStep(historyStep - 1);
              masksRef.current = prevMasks;
              setMasks(prevMasks);
              const newOriginalMasks = prevMasks.map((mask) => ({
                ...mask,
                x: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).x,
                y: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).y,
                width: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).width,
                height: getOriginalCoordinatesForMask(mask.x, mask.y, mask.width, mask.height, imageSegTool, imageSize).height,
              }));
              setOriginalMasks(newOriginalMasks);
            }
          },
          onClear: () => {
            commitDefectMasks([], true);
          },
          onClose: () => {
            setMode('None');
            setCanDraw(false);
          },
        }}
      />

      <button className="absolute z-10 top-2 left-2 p-3" onClick={handleReset}>
        <RotateCw size={25} className="text-orange-400 hover:text-orange-800" />
      </button>
      <button className="absolute z-10 top-2 right-0 p-3" onClick={() => setShowSettings(!showSettings)}>
        <SlidersHorizontal size={25} className="text-blue-400 hover:text-blue-800" />
      </button>
      <button className="absolute z-10 top-2 right-10 p-3" onClick={() => setShowOriginalImage(!showOriginalImage)}>
        {showOriginalImage ? (
          <Eye size={25} className="text-green-400 hover:text-green-800" />
        ) : (
          <EyeOff size={25} className="text-red-400 hover:text-red-800" />
        )}
      </button>

      {!maskState.isMaskEditing && (mode === 'draw' || mode === 'erase') && (
        <div className="absolute z-10 top-12 left-2 bg-black/70 text-white px-3 py-1 rounded-md flex items-center text-xs">
          <span className="font-medium mr-1">Size:</span>
          <span className="font-bold">{maskSize}</span>
          <span className="ml-2 opacity-75">(Shift+Drag = Line)</span>
        </div>
      )}

      {showSettings && (
        <div className="absolute top-12 right-14 z-20 bg-white p-6 rounded-xl shadow-2xl border border-gray-100">
          <div className="flex items-center gap-4 mb-5">
            <button
              className={`px-5 py-2.5 rounded-lg font-medium transition-all duration-200 ${mode === 'draw' ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md hover:shadow-blue-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              onClick={() => { setMode('draw'); setCanDraw(true); maskState.setIsMaskEditing(false); }}
            >
              <div className="flex items-center">
                <Pencil size={16} className="mr-2" />
                Pen
              </div>
            </button>
            <button
              className={`px-5 py-2.5 rounded-lg font-medium transition-all duration-200 ${mode === 'erase' ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md hover:shadow-blue-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              onClick={() => { setMode('erase'); setCanDraw(true); maskState.setIsMaskEditing(false); }}
            >
              <div className="flex items-center">
                <Eraser size={16} className="mr-2" />
                Eraser
              </div>
            </button>
          </div>
          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 shadow-inner">
            <p className="mb-3 font-medium text-gray-700 flex items-center">
              <Pencil size={18} className="mr-2 text-blue-500" />
              Pen Size: <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 font-semibold rounded-md">{maskSize}</span>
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
                max={50}
                step={1}
                className="flex-1 h-2 bg-gradient-to-r from-blue-200 to-blue-400 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <button
                onClick={() => setMaskSize(Math.min(50, maskSize + 1))}
                className="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium"
                id="increase-size"
              >
                +
              </button>
            </div>
            <div className="flex justify-between text-xs text-gray-600 mt-2 font-medium">
              <span className="bg-gray-100 px-2 py-1 rounded-md">1</span>
              <span className="bg-gray-100 px-2 py-1 rounded-md">25</span>
              <span className="bg-gray-100 px-2 py-1 rounded-md">50</span>
            </div>
          </div>
        </div>
      )}

      <Stage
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
          {/* Defect annotation layer */}
          <Group opacity={showOriginalImage ? 1 : 0}>
            {masks.map((mask) => (
              <Rect
                key={mask.id}
                x={mask.x}
                y={mask.y}
                width={mask.width}
                height={mask.height}
                fill={mask.tag?.color || 'black'}
                opacity={0.5}
                globalCompositeOperation={mask.mode === 'erase' ? 'destination-out' : 'source-over'}
                stroke={(mask.strokeId === selectedMaskId || mask.id === selectedMaskId) ? '#2563eb' : undefined}
                strokeWidth={(mask.strokeId === selectedMaskId || mask.id === selectedMaskId) ? 3 : 0}
              />
            ))}
          </Group>

          {/* Live Defect Straight-Line Preview (Hold Shift + Drag) */}
          {!maskState.isMaskEditing && defectPreviewLine && (
            <Line
              points={[
                defectPreviewLine.x0,
                defectPreviewLine.y0,
                defectPreviewLine.x1,
                defectPreviewLine.y1,
              ]}
              stroke={mode === 'erase' ? '#ef4444' : (tagsSegTool[selectedTag]?.color || '#000000')}
              strokeWidth={maskSize}
              dash={mode === 'erase' ? [6, 4] : undefined}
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

          {/* Live Straight-Line Preview (when holding Shift or using Line tool) */}
          {maskState.isMaskEditing && maskState.previewLine && (
            <Line
              points={[
                imageSegTool.x + maskState.previewLine.x0 * imageSegTool.width,
                imageSegTool.y + maskState.previewLine.y0 * imageSegTool.height,
                imageSegTool.x + maskState.previewLine.x1 * imageSegTool.width,
                imageSegTool.y + maskState.previewLine.y1 * imageSegTool.height,
              ]}
              stroke="#ff3d00"
              strokeWidth={Math.max(2, (maskState.brushWidth / maskState.maskDims.width) * imageSegTool.width)}
              dash={[8, 6]}
              lineCap="round"
              opacity={0.85}
              listening={false}
            />
          )}

          {/* Live Rect / Ellipse Mask Preview */}
          {maskState.isMaskEditing && maskState.previewShape?.type === "rect" && (
            <Rect
              x={imageSegTool.x + Math.min(maskState.previewShape.x0, maskState.previewShape.x1) * imageSegTool.width}
              y={imageSegTool.y + Math.min(maskState.previewShape.y0, maskState.previewShape.y1) * imageSegTool.height}
              width={Math.abs(maskState.previewShape.x1 - maskState.previewShape.x0) * imageSegTool.width}
              height={Math.abs(maskState.previewShape.y1 - maskState.previewShape.y0) * imageSegTool.height}
              stroke="#ff3d00"
              strokeWidth={2}
              dash={[6, 4]}
              fill="rgba(255, 61, 0, 0.25)"
              listening={false}
            />
          )}
          {maskState.isMaskEditing && maskState.previewShape?.type === "ellipse" && (
            <Ellipse
              x={imageSegTool.x + ((maskState.previewShape.x0 + maskState.previewShape.x1) / 2) * imageSegTool.width}
              y={imageSegTool.y + ((maskState.previewShape.y0 + maskState.previewShape.y1) / 2) * imageSegTool.height}
              radiusX={(Math.abs(maskState.previewShape.x1 - maskState.previewShape.x0) / 2) * imageSegTool.width}
              radiusY={(Math.abs(maskState.previewShape.y1 - maskState.previewShape.y0) / 2) * imageSegTool.height}
              stroke="#ff3d00"
              strokeWidth={2}
              dash={[6, 4]}
              fill="rgba(255, 61, 0, 0.25)"
              listening={false}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
};

export default FreeDraw;
