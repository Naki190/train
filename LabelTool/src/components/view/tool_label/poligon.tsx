import React, { useEffect, useRef, useState } from "react";
import { Stage, Layer, Image, Line, Circle, Text, Group, Rect, Ellipse } from "react-konva";
import { useParams } from "react-router-dom";
import { MaskToolbar, useExclusionMask } from "./MaskToolbar";
import useImage from "use-image";
import { KonvaEventObject } from "konva/lib/Node";
import {
    closestPointOnLine,
    findClosestSegmentIndex,
    getGroupPosition,
    isPointInsideRedTool,
    pointToLineDistance,
    updateRedToolPosition,
} from "../../utils/help-polygon-add-point";
import Konva from "konva";
import { useRedToolStore, RedTool, Point } from "../../store/redtool-store";
import { useMainStore } from "../../store/main-store";
import { copyRedTool, deletePoint, deleteRedTool, pasteRedTool, redo, selectRedTool, undo, zoomRedTool, scaledToOriginal, reverseScaledToOriginal } from "../../utils/function-polygon";
import { v4 as uuidv4 } from 'uuid';
import { useAnnotationStore } from "../../store/annotation-store";
import { convertAnnotationToToolData } from "../../utils/function-annotion";
import { Eraser, Pencil, Pentagon, RotateCw, SlidersHorizontal } from "lucide-react";
import {
    applyBrushStrokeToPolygons,
    applyEraserStrokeToPolygons,
} from "../../utils/brush-to-polygon";
interface HistoryState {
    redtools: RedTool[];
    originalRedTools: RedTool[];
    action: string;
    timestamp: number;
}
interface RedToolWithEditablePointsProps {
    imageUrl: string;
}
const MAX_HISTORY_LENGTH = 50; // Prevent memory issues with very long histories
const CIRCLE_RADIUS = 5;
const MARGIN_POINT = 10;

const RedToolWithEditablePoints: React.FC<RedToolWithEditablePointsProps> = ({
    imageUrl,
}) => {
    const stageRef = useRef<Konva.Stage>(null);
    const { datasetId } = useParams();
    const [image] = useImage(imageUrl, "anonymous");
    const {
        redtools,
        originalRedTools,
        newRedToolPoints,
        isCircleVisible,
        imageRedTool,
        listSelectedRedToolIndex,
        selectedRedToolIndex,
        selectedTagIndex,
        tags,
        copyRedToolState,
        statusMoveRedTool,
        handleStrlKey,
        dataKeepRedTool,
        setRedTools,
        setImageRedTool,
        setOriginalRedTools,
        setNewRedToolPoints,
        setIsCircleVisible,
        setListSelectedRedToolIndex,
        setSelectedTagIndex,
        setSelectedRedToolIndex,
        setCopyRedToolState,
        setStatusMoveRedTool,
        setHandleStrlKey,
        setStatusRedTool,
    } = useRedToolStore();
    const [canvasKey, setCanvasKey] = useState(0);

    const { containerSize } = useMainStore();
    const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);
    const [zoom, setZoom] = useState(1);
    const [isDrawing, setIsDrawing] = useState(false);
    const [editMode, setEditMode] = useState(false);
    const [history, setHistory] = useState<HistoryState[]>([]);
    const [currentHistoryIndex, setCurrentHistoryIndex] = useState(-1);
    const [statusCircle, setStatusCircle] = useState(false);
    // Freehand Brush & Eraser mode (like Red Tool)
    const [drawToolMode, setDrawToolMode] = useState<"polygon" | "brush" | "eraser">("polygon");
    const [brushSize, setBrushSize] = useState<number>(25);
    const [isBrushDrawing, setIsBrushDrawing] = useState(false);
    const [liveBrushStroke, setLiveBrushStroke] = useState<Point[]>([]);
    const [brushCursorPos, setBrushCursorPos] = useState<Point | null>(null);
    const [brushPreviewLine, setBrushPreviewLine] = useState<{
        x0: number;
        y0: number;
        x1: number;
        y1: number;
    } | null>(null);
    const brushLineStartRef = useRef<Point | null>(null);
    const { annotionDetail, keepAnnotation, imageSize, setClearAnnotationItem, spaceKey } = useAnnotationStore();
    const maskState = useExclusionMask({
        datasetId,
        annotationId: annotionDetail?.annotation_id ? String(annotionDetail.annotation_id) : undefined,
        image,
    });
    const toNormalizedMask = (stage: Konva.Stage) => {
        const ptr = stage.getPointerPosition();
        if (!ptr) return null;
        const transform = stage.getAbsoluteTransform().copy().invert();
        const pt = transform.point(ptr);
        const inside =
            pt.x >= imageRedTool.x &&
            pt.x <= imageRedTool.x + imageRedTool.width &&
            pt.y >= imageRedTool.y &&
            pt.y <= imageRedTool.y + imageRedTool.height;
        const nx = Math.max(0, Math.min(1, (pt.x - imageRedTool.x) / Math.max(1, imageRedTool.width)));
        const ny = Math.max(0, Math.min(1, (pt.y - imageRedTool.y) / Math.max(1, imageRedTool.height)));
        return { nx, ny, inside };
    };

    const { annotationId } = useParams();
    //clear annotation
    const handleClear = () => {
        setRedTools([]);
        setOriginalRedTools([]);
        setNewRedToolPoints([]);
        setListSelectedRedToolIndex(new Set([]));
    }
    useEffect(() => {
        if (!keepAnnotation && !spaceKey) {
            handleClear();
        }
        else {
            setNewRedToolPoints([]);
            setListSelectedRedToolIndex(new Set([]));
        }
    }, []);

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
            setImageRedTool({ width, height, x, y });
        }
    }, [image, containerSize]);

    useEffect(() => {
        try {
            if (annotionDetail.annotations != null && annotionDetail.annotations[0].data != undefined && tags.length > 0 && imageRedTool.width > 0 && imageRedTool.height > 0 && !spaceKey) {
                const convertAnnotationtoPolygonOriginal = convertAnnotationToToolData(annotionDetail, tags);
                setOriginalRedTools(convertAnnotationtoPolygonOriginal);
                const convertOriginaltoPolygon = convertAnnotationtoPolygonOriginal.map((polygon: any) => ({
                    ...polygon,
                    points: polygon.points.map((point: any) => reverseScaledToOriginal(point.x, point.y, imageRedTool, imageSize))
                }));
                setRedTools(convertOriginaltoPolygon);
            }
            //TODO: Implement keep annotation
            if (keepAnnotation && (annotionDetail.annotations === null || annotionDetail.annotations[0].data === undefined)) {
                const originalData = dataKeepRedTool.map((polygon: any) => ({
                    ...polygon,
                    id: uuidv4(),
                }));
                setRedTools(originalData);
                const convertOriginaltoPolygon = originalData.map((polygon: any) => ({
                    ...polygon,
                    id: uuidv4(),
                    points: polygon.points.map((point: any) => scaledToOriginal(point.x, point.y, imageRedTool, imageSize))
                }));
                setOriginalRedTools(convertOriginaltoPolygon);
            }
        } catch (error) {
            console.log(error);
        }
    }, [imageRedTool, imageSize, tags, annotationId, spaceKey]);
    //TODO: Implement handleGroupClick
    const handleGroupClick = (
        e: KonvaEventObject<MouseEvent>,
        polygonIndex: number
    ) => {
        selectRedTool(e, listSelectedRedToolIndex, isCircleVisible, polygonIndex, handleStrlKey, setListSelectedRedToolIndex, setIsCircleVisible, setStatusMoveRedTool, setSelectedRedToolIndex);
    };
    const handlePointDblClick = (
        polygonIndex: number,
        pointIndex: number,
    ) => {
        if (redtools[polygonIndex].points.length > 3) {
            deletePoint(redtools, originalRedTools, selectedRedToolIndex!, pointIndex, setRedTools, setOriginalRedTools, addToHistory);
        }
    };
    // New function to add state to history
    const addToHistory = (
        newRedTools: RedTool[],
        originalRedTools: RedTool[],
        action: string
    ) => {
        const newState: HistoryState = {
            redtools: JSON.parse(JSON.stringify(newRedTools)),
            originalRedTools: JSON.parse(JSON.stringify(originalRedTools)), // Deep clone to prevent reference issues
            action,
            timestamp: Date.now(),
        };
        setHistory((prevHistory) => {
            // If we're not at the end of the history, truncate the future states
            const historyCut = prevHistory.slice(0, currentHistoryIndex + 1);
            // Add new state and limit history length
            const newHistory = [...historyCut, newState].slice(-MAX_HISTORY_LENGTH);
            return newHistory;
        });
        setCurrentHistoryIndex((prev) =>
            Math.min(prev + 1, MAX_HISTORY_LENGTH - 1)
        );
    };
    const [historyNewPoint, setHistoryNewPoint] = useState<any[]>([]);
    const [currentHistoryIndexNewPoint, setCurrentHistoryIndexNewPoint] = useState(-1);
    const addHistoryNewPoint = (newPoint: any) => {
        const newState = {
            newRedToolPoints: newPoint,
            action: "create_point",
            timestamp: Date.now(),
        };
        setHistoryNewPoint(prev => {
            const historyCut = prev.slice(0, currentHistoryIndexNewPoint + 1);
            const newHistory = [...historyCut, newState].slice(-MAX_HISTORY_LENGTH);
            return newHistory;
        });

        setCurrentHistoryIndexNewPoint((prev) =>
            Math.min(prev + 1, MAX_HISTORY_LENGTH - 1)
        );
    };


    //TODO: Implement handleCanvasClick Draw point new polygon
    const handleCanvasClick = (e: KonvaEventObject<MouseEvent>) => {
        const stage = e.target.getStage();
        if (maskState.isMaskEditing || drawToolMode !== "polygon") return;
        if (stage) {
            const norm = toNormalizedMask(stage);
            if (norm && norm.inside && maskState.isMaskedAtNormalized(norm.nx, norm.ny)) {
                return;
            }
        }
        if (
            hoveredPoint === null &&
            e.target.className !== "Line" &&
            e.target.className !== undefined &&
            e.target.className !== "Circle"
            && selectedTagIndex !== null
        ) {
            // setIsCircleVisible(false);
            // setIndexOfPoint(null);
            const pos = stage!.getPointerPosition();
            if (!pos) return;

            const { x, y } = pos;
            const adjustedPos = {
                x: (x - stage!.x()) / zoom,
                y: (y - stage!.y()) / zoom,
            };
            const newPoint = [...newRedToolPoints, { x: adjustedPos.x, y: adjustedPos.y }];
            setNewRedToolPoints(newPoint);
            addHistoryNewPoint(newPoint);
            setStatusRedTool(true);
            setIsDrawing(true);
        } else if (hoveredPoint === 0 && selectedTagIndex !== null) {
            if (newRedToolPoints.length >= 3) {
                const tag = tags[selectedTagIndex!];
                const newRedTool = { id: uuidv4(), points: newRedToolPoints, tag: tag };
                const newOriginalRedTool = {
                    id: uuidv4(),
                    points: newRedToolPoints.map((point) =>
                        scaledToOriginal(point.x, point.y, imageRedTool, imageSize)
                    ),
                    tag: tag,
                };
                const updatedRedTools = [...redtools, newRedTool];
                const updatedOriginalRedTools = [
                    ...originalRedTools,
                    newOriginalRedTool,
                ];
                setRedTools(updatedRedTools);
                setOriginalRedTools(updatedOriginalRedTools);
                addToHistory(
                    updatedRedTools,
                    updatedOriginalRedTools,
                    "create_polygon"
                );
                setNewRedToolPoints([]);
                setIsDrawing(false);
                setHoveredPoint(null);
                setSelectedTagIndex(null);
                //style hide circle
            }
        } else if (
            isCircleVisible &&
            selectedRedToolIndex !== null
        ) {
            if (
                isCircleVisible &&
                e.target.className !== "Image"
                && statusCircle
            ) {
                const boundary = redtools[selectedRedToolIndex!].points;
                const pos = stage!.getPointerPosition();
                if (!pos) return;
                const { x, y } = pos;
                const adjustedPos = {
                    x: (x - stage!.x()) / zoom,
                    y: (y - stage!.y()) / zoom,
                };

                const isOutside = isPointInsideRedTool(
                    { x: adjustedPos.x, y: adjustedPos.y },
                    boundary,
                    MARGIN_POINT / zoom
                );
                if (isOutside) {
                    let closestPoint = boundary[0];
                    let minDistance = Infinity;
                    for (
                        let i = 0, j = boundary.length - 1;
                        i < boundary.length;
                        j = i++
                    ) {
                        const start = { x: boundary[j].x, y: boundary[j].y };
                        const end = { x: boundary[i].x, y: boundary[i].y };
                        const candidatePoint = closestPointOnLine(adjustedPos, start, end);
                        const distance = pointToLineDistance(adjustedPos, start, end);
                        if (distance < minDistance) {
                            minDistance = distance;
                            closestPoint = candidatePoint;
                        }
                    }
                    const newId = uuidv4();
                    setRedTools(
                        redtools.map((polygon, index) => {
                            if (index === selectedRedToolIndex) {
                                const closestSegmentIndex = findClosestSegmentIndex(
                                    polygon.points,
                                    closestPoint
                                );
                                // Insert the new point into the polygon
                                const newPoints = [
                                    ...polygon.points.slice(0, closestSegmentIndex + 1),
                                    closestPoint,
                                    ...polygon.points.slice(closestSegmentIndex + 1),
                                ];
                                return { ...polygon, points: newPoints, id: newId };
                            }
                            return polygon;
                        })
                    );
                    setOriginalRedTools(
                        originalRedTools.map((polygon, index) => {
                            if (index === selectedRedToolIndex) {
                                const closestSegmentIndex = findClosestSegmentIndex(
                                    polygon.points,
                                    closestPoint
                                );
                                const newPoints = [
                                    ...polygon.points.slice(0, closestSegmentIndex + 1),
                                    scaledToOriginal(
                                        closestPoint.x,
                                        closestPoint.y,
                                        imageRedTool,
                                        imageSize
                                    ),
                                    ...polygon.points.slice(closestSegmentIndex + 1),
                                ];
                                return { ...polygon, points: newPoints, id: newId };
                            }
                            return polygon;
                        })
                    );
                    addToHistory(
                        redtools.map((polygon, index) => {
                            if (index === selectedRedToolIndex) {
                                const closestSegmentIndex = findClosestSegmentIndex(
                                    polygon.points,
                                    closestPoint
                                );
                                // Insert the new point into the polygon
                                const newPoints = [
                                    ...polygon.points.slice(0, closestSegmentIndex + 1),
                                    closestPoint,
                                    ...polygon.points.slice(closestSegmentIndex + 1),
                                ];
                                return { ...polygon, points: newPoints, id: newId };
                            }
                            return polygon;
                        }),
                        originalRedTools.map((polygon, index) => {
                            if (index === selectedRedToolIndex) {
                                const closestSegmentIndex = findClosestSegmentIndex(
                                    polygon.points,
                                    closestPoint
                                );
                                const newPoints = [
                                    ...polygon.points.slice(0, closestSegmentIndex + 1),
                                    scaledToOriginal(
                                        closestPoint.x,
                                        closestPoint.y,
                                        imageRedTool,
                                        imageSize
                                    ),
                                    ...polygon.points.slice(closestSegmentIndex + 1),
                                ];
                                return { ...polygon, points: newPoints };
                            }
                            return polygon;
                        }),
                        "add_point"
                    );
                }

            } else {

                // setIsCircleVisible(false);
                // setListSelectedRedToolIndex(new Set([]));
                // setCopyRedToolState([]);
                // setHandleStrlKey(false);
            }
        }
    };
    //TODO: Implement handleMouseMove hover point
    const handleMouseMove = (e: KonvaEventObject<MouseEvent>) => {
        const stage = e.target.getStage();
        if (maskState.isMaskEditing && stage) {
            const norm = toNormalizedMask(stage);
            if (norm) maskState.onMaskPointerMove(norm.nx, norm.ny, Boolean(e.evt?.shiftKey));
            return;
        }
        const firstPoint = newRedToolPoints[0];
        if (!stage) return;
        const pointerPosition = stage.getPointerPosition();
        if (!pointerPosition) return;

        const { x, y } = pointerPosition;
        const adjustedPos = {
            x: (x - stage.x()) / zoom,
            y: (y - stage.y()) / zoom,
        };
        if (drawToolMode === "brush" || drawToolMode === "eraser") {
            setBrushCursorPos(adjustedPos);
            if (brushLineStartRef.current) {
                setBrushPreviewLine({
                    x0: brushLineStartRef.current.x,
                    y0: brushLineStartRef.current.y,
                    x1: adjustedPos.x,
                    y1: adjustedPos.y,
                });
                return;
            }
            if (isBrushDrawing) {
                setLiveBrushStroke((prev) => {
                    if (prev.length > 0) {
                        const last = prev[prev.length - 1];
                        if (Math.hypot(adjustedPos.x - last.x, adjustedPos.y - last.y) < 1.5 / zoom) {
                            return prev;
                        }
                    }
                    return [...prev, adjustedPos];
                });
            }
            return;
        }
        if (
            isCircleVisible &&
            selectedRedToolIndex !== null
            // &&selectedTagIndex !== null
        ) {

            try {
                const boundary = redtools[selectedRedToolIndex!].points;

                const isOutside = isPointInsideRedTool(
                    { x: adjustedPos.x, y: adjustedPos.y },
                    boundary,
                    MARGIN_POINT / zoom
                );
                // Get circles within 10px margin

                let greenCircle = stage.findOne("#greenCircle") as Konva.Circle;
                if (isOutside) {
                    let closestPoint = boundary[0];
                    let minDistance = Infinity;
                    for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
                        const start = { x: boundary[j].x, y: boundary[j].y };
                        const end = { x: boundary[i].x, y: boundary[i].y };
                        const candidatePoint = closestPointOnLine(adjustedPos, start, end);
                        const distance = pointToLineDistance(adjustedPos, start, end);
                        if (distance < minDistance) {
                            minDistance = distance;
                            closestPoint = candidatePoint;
                        }
                    }
                    if (!greenCircle && selectedRedToolIndex !== null) {
                        // Create the green circle if it doesn't exist
                        const layer = stage.getLayers()[0];

                        greenCircle = new Konva.Circle({
                            id: "greenCircle",
                            x: closestPoint.x, // Adjusted point for zoom and offset
                            y: closestPoint.y,
                            radius: CIRCLE_RADIUS / zoom,
                            fill: "green",
                        });
                        layer.add(greenCircle);
                        layer.draw();

                    } else {
                        const checkDistance = 10 / zoom;
                        let boolCircle = false;
                        const layer = stage.getLayers()[0] as Konva.Layer;
                        const allGroup = layer.find("Group") as Konva.Group[]; // Find all circles on the stage
                        const allCircles = allGroup[0].find((node: any) => node.getClassName() === "Circle");

                        boolCircle = allCircles.some((circle: any) => {
                            const distance = Math.sqrt(
                                Math.pow(closestPoint.x - circle.position().x, 2) +
                                Math.pow(closestPoint.y - circle.position().y, 2)
                            );
                            return distance <= checkDistance; // Return true if the condition is satisfied
                        });
                        if (!boolCircle) {
                            setStatusCircle(true);
                            greenCircle.position({
                                x: closestPoint.x,
                                y: closestPoint.y,
                            });
                            greenCircle.radius((CIRCLE_RADIUS + 2) / zoom);
                            greenCircle.show();
                            greenCircle.moveToTop();
                            greenCircle.getLayer()?.draw();
                            stage.container().style.cursor = "default";
                        }
                        else {
                            setStatusCircle(false);
                            stage.container().style.cursor = "crosshair";
                            greenCircle.hide();
                            greenCircle.getLayer()?.draw();
                        }
                    }
                } else {
                    // Hide the green circle when not interacting with anything
                    const greenCircle = stage.findOne("#greenCircle");
                    stage.container().style.cursor = "default";
                    if (greenCircle) {
                        greenCircle.hide();
                        greenCircle.getLayer()?.draw();
                    }
                }
            } catch (error) {
                console.log(error);
            }
        }
        if (!firstPoint) return;
        const distance = Math.sqrt(
            Math.pow(adjustedPos.x - firstPoint.x, 2) +
            Math.pow(adjustedPos.y - firstPoint.y, 2)
        );
        if (distance < 10 / zoom) {
            setHoveredPoint(0);
        } else {
            setHoveredPoint(null);
        }
    };

    //TODO: Implement handlePointDragMove edit point polygon
    const handlePointDragMove = (
        polygonIndex: number,
        pointIndex: number,
        e: KonvaEventObject<DragEvent>
    ) => {
        const stage = e.target.getStage();
        if (!stage) return;
        const greenCircles = stage.findOne("#greenCircle");
        if (greenCircles) {
            greenCircles.hide();
            greenCircles.getLayer()?.draw();
            stage.container().style.cursor = "default";
        }
        const x = e.target.x();
        const y = e.target.y();

        const constrainedX = Math.max(
            imageRedTool.x,
            Math.min(x, imageRedTool.width + imageRedTool.x)
        );
        const constrainedY = Math.max(
            imageRedTool.y,
            Math.min(y, imageRedTool.height + imageRedTool.y)
        );
        e.target.position({ x: constrainedX, y: constrainedY });
        const newId = uuidv4();
        const updatedRedTools = redtools.map((polygon, index) => {
            if (index === polygonIndex) {
                const updatedPoints = polygon.points.map((point, i) => {
                    if (i === pointIndex) {
                        return { x: constrainedX, y: constrainedY };
                    }
                    return point;
                });
                return { ...polygon, points: updatedPoints, id: newId };
            }
            return polygon;
        });
        const originalPoint = scaledToOriginal(
            constrainedX,
            constrainedY,
            imageRedTool,
            imageSize
        );

        const updatedRedToolsWithOriginal = originalRedTools.map(
            (polygon, index) => {
                if (index === polygonIndex) {
                    const updatedPoints = polygon.points.map((point, i) => {
                        if (i === pointIndex) {
                            return originalPoint;
                        }
                        return point;
                    });
                    return { ...polygon, points: updatedPoints, id: newId };
                }
                return polygon;
            }
        );
        //TODO: Implement real polygon
        setOriginalRedTools(updatedRedToolsWithOriginal);
        setRedTools(updatedRedTools);
        addToHistory(updatedRedTools, updatedRedToolsWithOriginal, "move_point");
        setEditMode(false);
    };
    //TODO: Implement handleWheel zoom
    const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
        if (e.evt?.altKey && (drawToolMode === "brush" || drawToolMode === "eraser") && !maskState.isMaskEditing) {
            e.evt.preventDefault();
            const delta = e.evt.deltaY < 0 ? 4 : -4;
            setBrushSize((prev) => Math.max(5, Math.min(150, prev + delta)));
            return;
        }
        zoomRedTool(e, setZoom);
    };

    //TODO: Implement handleRedToolDragMove drag polygon
    const handleRedToolDragMove = (
        polygonIndex: number,
        e: KonvaEventObject<DragEvent>,
        redtools: RedTool[]
    ) => {
        if (editMode) {
            setStatusMoveRedTool(false);
        }
        if (e.target.getType() !== "Group") return;
        if (listSelectedRedToolIndex.size === 1) {
            getGroupPosition(polygonIndex, e, redtools, imageRedTool);
            setEditMode(true);
        }
    };
    const handleRedToolDragEnd = (
        polygonIndex: number,
        e: KonvaEventObject<DragEvent>
    ) => {
        setStatusMoveRedTool(true);
        if (editMode && listSelectedRedToolIndex.size === 1) {
            updateRedToolPosition(e, polygonIndex, redtools, originalRedTools, imageRedTool, imageSize, setOriginalRedTools, setSelectedRedToolIndex, setRedTools, addToHistory, setEditMode, scaledToOriginal);
        }
    };

    const handleGroupDragMove = (e: KonvaEventObject<DragEvent>) => {

        if (listSelectedRedToolIndex.size > 1) {
            const dragEvent = e.evt as MouseEvent;
            const movementX = dragEvent.movementX;
            const movementY = dragEvent.movementY;

            // Create a copy of the current redtools to avoid direct mutation
            const updatedRedTools = [...redtools];
            const updatedOriginalRedTools = [...originalRedTools];

            let finalMovementX = movementX / zoom;
            let finalMovementY = movementY / zoom;

            // Check boundary constraints for all selected redtools
            const wouldExceedBounds = Array.from(listSelectedRedToolIndex).some((polygonIndex) => {
                const currentRedTool = updatedRedTools[polygonIndex];
                const newPositions = currentRedTool.points.map(point => ({
                    x: point.x + finalMovementX,
                    y: point.y + finalMovementY
                }));

                return newPositions.some(
                    (pos) =>
                        pos.x < imageRedTool.x ||
                        pos.x > imageRedTool.width + imageRedTool.x ||
                        pos.y < imageRedTool.y ||
                        pos.y > imageRedTool.height + imageRedTool.y
                );
            });

            // If would exceed bounds, adjust movement
            if (wouldExceedBounds) {
                let adjustedMovementX = finalMovementX;
                let adjustedMovementY = finalMovementY;

                listSelectedRedToolIndex.forEach((polygonIndex) => {
                    const currentRedTool = updatedRedTools[polygonIndex];
                    const currentMinX = Math.min(...currentRedTool.points.map((p) => p.x));
                    const currentMaxX = Math.max(...currentRedTool.points.map((p) => p.x));
                    const currentMinY = Math.min(...currentRedTool.points.map((p) => p.y));
                    const currentMaxY = Math.max(...currentRedTool.points.map((p) => p.y));

                    // Adjust X movement
                    if (currentMinX + finalMovementX < imageRedTool.x) {
                        adjustedMovementX = imageRedTool.x - currentMinX;
                    } else if (currentMaxX + finalMovementX > imageRedTool.width + imageRedTool.x) {
                        adjustedMovementX = imageRedTool.width + imageRedTool.x - currentMaxX;
                    }

                    // Adjust Y movement
                    if (currentMinY + finalMovementY < imageRedTool.y) {
                        adjustedMovementY = imageRedTool.y - currentMinY;
                    } else if (currentMaxY + finalMovementY > imageRedTool.height + imageRedTool.y) {
                        adjustedMovementY = imageRedTool.height + imageRedTool.y - currentMaxY;
                    }
                });

                finalMovementX = adjustedMovementX;
                finalMovementY = adjustedMovementY;
            }
            const newId = uuidv4();
            // Update redtools with adjusted movement
            listSelectedRedToolIndex.forEach((polygonIndex) => {
                // Adjust polygon points based on the group drag movement
                updatedRedTools[polygonIndex] = {
                    ...updatedRedTools[polygonIndex],
                    id: newId,
                    points: updatedRedTools[polygonIndex].points.map(point => ({
                        x: point.x + finalMovementX,
                        y: point.y + finalMovementY
                    }))
                };
                // Update original redtools with scaled coordinates
                updatedOriginalRedTools[polygonIndex] = {
                    ...updatedOriginalRedTools[polygonIndex],
                    id: newId,
                    points: updatedOriginalRedTools[polygonIndex].points.map((_, pointIndex) => {
                        const scaledPoint = scaledToOriginal(
                            updatedRedTools[polygonIndex].points[pointIndex].x,
                            updatedRedTools[polygonIndex].points[pointIndex].y,
                            imageRedTool,
                            imageSize
                        );
                        return scaledPoint;
                    })
                };
            });
            // Update state with the new polygon positions
            setRedTools(updatedRedTools);
            setOriginalRedTools(updatedOriginalRedTools);
            // Add to history for undo/redo functionality
            addToHistory(updatedRedTools, updatedOriginalRedTools, "move_multiple_redtools");
        }
        else {
            //close move mode

        }
    };


    const flattenedPoints = (points: Point[]) =>
        points.flatMap((p) => [p.x, p.y]);
    useEffect(() => {

        const handleKeyDown = (e: KeyboardEvent) => {
            for (let i = 0; i < tags.length; i++) {
                if (e.key === (i + 1).toString()) {
                    setSelectedTagIndex(i);
                }
            }
            if (e.key === "z" && (e.ctrlKey || e.metaKey)) {
                undo(history, historyNewPoint, setRedTools, setOriginalRedTools, setNewRedToolPoints, currentHistoryIndex, setCurrentHistoryIndex, currentHistoryIndexNewPoint, setCurrentHistoryIndexNewPoint);
                e.preventDefault();
            }
            if (e.key === "y" && (e.ctrlKey || e.metaKey)) {
                redo(history, historyNewPoint, setRedTools, setOriginalRedTools, setNewRedToolPoints, currentHistoryIndex, setCurrentHistoryIndex, currentHistoryIndexNewPoint, setCurrentHistoryIndexNewPoint);
                e.preventDefault();
            }

            // Handle Ctrl key press
            if (e.ctrlKey) {
                setHandleStrlKey(true);
            }

            // Copy action
            if (e.key === "c" && (e.ctrlKey || e.metaKey)) {
                copyRedTool(
                    redtools,
                    originalRedTools,
                    Array.from(listSelectedRedToolIndex),
                    setCopyRedToolState,
                    setHandleStrlKey,
                    handleStrlKey
                );
                e.preventDefault();
            }

            // Paste action
            if (e.key === "v" && (e.ctrlKey || e.metaKey)) {
                pasteRedTool(
                    redtools,
                    originalRedTools,
                    copyRedToolState,
                    setStatusRedTool,
                    setSelectedRedToolIndex,
                    setRedTools,
                    setOriginalRedTools,
                    addToHistory
                );
                e.preventDefault();
            }

            // Escape key to reset drawing
            if (e.key === "Escape") {
                setNewRedToolPoints([]);
            }
            // Delete or Backspace to delete selected redtools
            if (
                selectedRedToolIndex !== null && isCircleVisible &&
                (e.key === "Delete" || e.key === "Backspace")
            ) {
                deleteRedTool(
                    redtools,
                    originalRedTools,
                    selectedRedToolIndex!,
                    setRedTools,
                    setOriginalRedTools,
                    addToHistory,
                    setSelectedRedToolIndex,
                    listSelectedRedToolIndex,
                    setListSelectedRedToolIndex,
                    setStatusRedTool
                );
                setClearAnnotationItem(true);
            }
        };
        const handleKeyUp = (e: KeyboardEvent) => {
            if (!e.ctrlKey) {
                setHandleStrlKey(false);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
        };
    }, [
        copyRedToolState,
        selectedRedToolIndex,
        currentHistoryIndex,
        history,
        tags,
        redtools,
        originalRedTools,
        handleStrlKey,
        listSelectedRedToolIndex,
    ]);
    useEffect(() => {
        addToHistory([], [], "initial_state");
    }, []);
    const commitBrushStroke = (strokePts: Point[]) => {
        if (strokePts.length === 0) return;
        const radiusCanvasPx = brushSize / 2;
        if (drawToolMode === "brush") {
            if (selectedTagIndex === null || !tags[selectedTagIndex]) return;
            const activeTag = tags[selectedTagIndex];
            const updatedRedTools = applyBrushStrokeToPolygons(
                redtools,
                activeTag,
                strokePts,
                radiusCanvasPx,
                imageRedTool,
                () => uuidv4(),
                (nx, ny) => maskState.isMaskedAtNormalized(nx, ny)
            );
            const updatedOriginalRedTools = updatedRedTools.map((poly) => ({
                id: poly.id || uuidv4(),
                tag: poly.tag,
                points: poly.points.map((pt) =>
                    scaledToOriginal(pt.x, pt.y, imageRedTool, imageSize)
                ),
            }));
            setRedTools(updatedRedTools);
            setOriginalRedTools(updatedOriginalRedTools);
            setStatusRedTool(true);
            addToHistory(updatedRedTools, updatedOriginalRedTools, "brush_draw");
        } else if (drawToolMode === "eraser") {
            const updatedRedTools = applyEraserStrokeToPolygons(
                redtools,
                strokePts,
                radiusCanvasPx,
                imageRedTool,
                () => uuidv4()
            );
            const updatedOriginalRedTools = updatedRedTools.map((poly) => ({
                id: poly.id || uuidv4(),
                tag: poly.tag,
                points: poly.points.map((pt) =>
                    scaledToOriginal(pt.x, pt.y, imageRedTool, imageSize)
                ),
            }));
            setRedTools(updatedRedTools);
            setOriginalRedTools(updatedOriginalRedTools);
            setStatusRedTool(true);
            addToHistory(updatedRedTools, updatedOriginalRedTools, "brush_erase");
        }
    };

    const handleReset = () => {
        setCanvasKey((prevKey) => prevKey + 1);
        setZoom(1);
    };
    return (
        <div
            key={canvasKey}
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
                    active: selectedTagIndex !== null || newRedToolPoints.length > 0,
                    kind: "polygon",
                    activeTagName:
                        selectedTagIndex !== null && tags[selectedTagIndex]
                            ? tags[selectedTagIndex].name
                            : "Polygon",
                    activeTagColor:
                        selectedTagIndex !== null && tags[selectedTagIndex]
                            ? tags[selectedTagIndex].color
                            : undefined,
                    canUndo: currentHistoryIndex > 0,
                    onUndo: () => {
                        if (currentHistoryIndex > 0) {
                            const prev = history[currentHistoryIndex - 1];
                            if (prev) {
                                setCurrentHistoryIndex(currentHistoryIndex - 1);
                                setRedTools(prev.redtools);
                                setOriginalRedTools(prev.originalRedTools);
                            }
                        }
                    },
                    onCancelDrawing:
                        newRedToolPoints.length > 0
                            ? () => setNewRedToolPoints([])
                            : undefined,
                    onClear: () => {
                        setRedTools([]);
                        setOriginalRedTools([]);
                        setNewRedToolPoints([]);
                        setClearAnnotationItem(true);
                    },
                    onClose: () => {
                        setSelectedTagIndex(null);
                        setNewRedToolPoints([]);
                    },
                }}
            />
            <button className="absolute z-10 top-2 left-2 p-3 cursor-pointer" onClick={() => handleReset()} >
                <RotateCw size={25} className="text-orange-400 hover:text-orange-800" />
            </button>

            {/* Seg Tool Mode Switcher: Polygon / Freehand Brush / Eraser */}
            {!maskState.isMaskEditing && (
                <div className="absolute z-10 bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/95 backdrop-blur-sm px-3 py-2 rounded-xl shadow-lg border border-gray-200">
                    <button
                        type="button"
                        title="Chấm điểm đa giác (Polygon)"
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            drawToolMode === "polygon"
                                ? "bg-blue-600 text-white shadow-sm"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                        onClick={() => {
                            setDrawToolMode("polygon");
                            setIsBrushDrawing(false);
                            setLiveBrushStroke([]);
                        }}
                    >
                        <Pentagon size={16} />
                        <span>Polygon</span>
                    </button>
                    <button
                        type="button"
                        title="Tô tự do bằng cọ (giữ Shift kẻ thẳng, Alt+Cuộn chỉnh cỡ cọ)"
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            drawToolMode === "brush"
                                ? "bg-blue-600 text-white shadow-sm"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                        onClick={() => {
                            setDrawToolMode("brush");
                            setNewRedToolPoints([]);
                            setIsDrawing(false);
                            if (selectedTagIndex === null && tags.length > 0) {
                                setSelectedTagIndex(0);
                            }
                        }}
                    >
                        <Pencil size={16} />
                        <span>Brush</span>
                    </button>
                    <button
                        type="button"
                        title="Tẩy vùng đã gán nhãn (giữ Shift tẩy đường thẳng)"
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            drawToolMode === "eraser"
                                ? "bg-red-500 text-white shadow-sm"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                        onClick={() => {
                            setDrawToolMode("eraser");
                            setNewRedToolPoints([]);
                            setIsDrawing(false);
                        }}
                    >
                        <Eraser size={16} />
                        <span>Erase</span>
                    </button>
                    {(drawToolMode === "brush" || drawToolMode === "eraser") && (
                        <div className="flex items-center gap-2 pl-2 ml-1 border-l border-gray-200">
                            <SlidersHorizontal size={15} className="text-gray-500" />
                            <input
                                type="range"
                                min={5}
                                max={150}
                                value={brushSize}
                                onChange={(e) => setBrushSize(Number(e.target.value))}
                                className="w-24 accent-blue-600 cursor-pointer"
                            />
                            <span className="text-xs font-mono text-gray-600 w-9 text-right">
                                {brushSize}px
                            </span>
                        </div>
                    )}
                </div>
            )}
            <Stage
                ref={stageRef}
                width={containerSize.width}
                height={containerSize.height}
                onClick={handleCanvasClick}
                onMouseDown={(e) => {
                    if (e.evt?.button === 2) return;
                    const stage = e.target.getStage();
                    if (!stage) return;
                    if (maskState.isMaskEditing) {
                        const norm = toNormalizedMask(stage);
                        if (norm && norm.inside) {
                            maskState.onMaskPointerDown(norm.nx, norm.ny, Boolean(e.evt?.shiftKey));
                        }
                        return;
                    }
                    if (drawToolMode === "brush" || drawToolMode === "eraser") {
                        if (drawToolMode === "brush" && selectedTagIndex === null) return;
                        const ptr = stage.getPointerPosition();
                        if (!ptr) return;
                        const pt = {
                            x: (ptr.x - stage.x()) / zoom,
                            y: (ptr.y - stage.y()) / zoom,
                        };
                        if (e.evt?.shiftKey) {
                            brushLineStartRef.current = pt;
                            setBrushPreviewLine({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
                        } else {
                            setIsBrushDrawing(true);
                            setLiveBrushStroke([pt]);
                        }
                    }
                }}
                onMouseMove={handleMouseMove}
                onMouseUp={(e) => {
                    const stage = e.target.getStage();
                    if (maskState.isMaskEditing && stage) {
                        const norm = toNormalizedMask(stage);
                        if (norm) {
                            maskState.onMaskPointerUp(norm.nx, norm.ny, Boolean(e.evt?.shiftKey));
                        } else {
                            maskState.onMaskPointerUp();
                        }
                        return;
                    }
                    if (drawToolMode === "brush" || drawToolMode === "eraser") {
                        if (brushLineStartRef.current && stage) {
                            const start = brushLineStartRef.current;
                            const ptr = stage.getPointerPosition();
                            const end = ptr
                                ? { x: (ptr.x - stage.x()) / zoom, y: (ptr.y - stage.y()) / zoom }
                                : start;
                            brushLineStartRef.current = null;
                            setBrushPreviewLine(null);
                            commitBrushStroke([start, end]);
                            return;
                        }
                        if (isBrushDrawing) {
                            const strokeToCommit = liveBrushStroke;
                            setIsBrushDrawing(false);
                            setLiveBrushStroke([]);
                            commitBrushStroke(strokeToCommit);
                        }
                    }
                }}
                onMouseLeave={() => setBrushCursorPos(null)}
                onWheel={handleWheel}
            >

                <Layer>
                    <Image
                        image={image}
                        x={imageRedTool.x}
                        y={imageRedTool.y}
                        width={imageRedTool.width}
                        height={imageRedTool.height}
                    />
                    <Group key={"alll"}
                        draggable={listSelectedRedToolIndex.size > 1}
                        onDragMove={(e) => handleGroupDragMove(e)}>
                        {redtools?.map((polygon, polygonIndex) => (
                            <Group
                                key={polygonIndex}
                                draggable={listSelectedRedToolIndex.size >= 1}
                                tabIndex={0}
                                onDragMove={(e) => handleRedToolDragMove(polygonIndex, e, redtools)}
                                onDragEnd={(e) => handleRedToolDragEnd(polygonIndex, e)}
                                onContextMenu={(e) => e.evt.preventDefault()}
                                onClick={(e) => handleGroupClick(e, polygonIndex)}
                            >

                                <Line
                                    name="Line"
                                    points={flattenedPoints(polygon.points)}
                                    closed
                                    stroke={polygon.tag.color}
                                    opacity={0.6}
                                    strokeWidth={2 / zoom}
                                    fill={polygon.tag.color}
                                />
                                <Text
                                    x={polygon.points[0].x + 10 / zoom}
                                    y={polygon.points[0].y - 20 / zoom}
                                    text={polygon.tag.name}
                                    fontSize={28 / zoom}
                                    fill="red"
                                />
                                {isCircleVisible && selectedRedToolIndex !== null && statusMoveRedTool &&
                                    listSelectedRedToolIndex.has(polygonIndex) &&
                                    listSelectedRedToolIndex.size > 0 &&
                                    Array.from(listSelectedRedToolIndex).map(
                                        (polygonIndex) => (
                                            polygon.points.map(
                                                (point, pointIndex) => (
                                                    <Circle
                                                        key={pointIndex}
                                                        x={point.x}
                                                        y={point.y}
                                                        radius={CIRCLE_RADIUS / zoom}
                                                        fill={"red"}
                                                        draggable
                                                        onDragMove={(e) => handlePointDragMove(polygonIndex, pointIndex, e)}
                                                        onDblClick={() => handlePointDblClick(polygonIndex, pointIndex)}
                                                    />
                                                )
                                            )
                                        )
                                    )}
                            </Group>
                        ))}
                    </Group>
                    {/* Drawing new polygon */}
                    {isDrawing && (
                        <>
                            <Line
                                points={flattenedPoints(newRedToolPoints)}
                                stroke="green"
                                opacity={0.6}
                                strokeWidth={2 / zoom}

                            />
                            {newRedToolPoints.map((point, index) => (
                                <Circle
                                    key={index}
                                    x={point.x}
                                    y={point.y}
                                    radius={index === hoveredPoint ? (CIRCLE_RADIUS + 2) / zoom : CIRCLE_RADIUS / zoom}
                                    fill={index === hoveredPoint ? "blue" : "green"}
                                    onMouseEnter={() => setHoveredPoint(index)}
                                    onMouseLeave={() => setHoveredPoint(null)}
                                />
                            ))}
                        </>
                    )}

                    {/* Live Freehand Brush / Eraser Stroke Preview */}
                    {!maskState.isMaskEditing && liveBrushStroke.length > 0 && (
                        <Line
                            points={flattenedPoints(liveBrushStroke)}
                            stroke={
                                drawToolMode === "eraser"
                                    ? "#ef4444"
                                    : (selectedTagIndex !== null && tags[selectedTagIndex]?.color) || "#2563eb"
                            }
                            strokeWidth={brushSize}
                            lineCap="round"
                            lineJoin="round"
                            opacity={drawToolMode === "eraser" ? 0.35 : 0.55}
                            listening={false}
                        />
                    )}
                    {/* Live Shift Straight-Line Brush/Eraser Preview */}
                    {!maskState.isMaskEditing && brushPreviewLine && (
                        <Line
                            points={[
                                brushPreviewLine.x0,
                                brushPreviewLine.y0,
                                brushPreviewLine.x1,
                                brushPreviewLine.y1,
                            ]}
                            stroke={
                                drawToolMode === "eraser"
                                    ? "#ef4444"
                                    : (selectedTagIndex !== null && tags[selectedTagIndex]?.color) || "#2563eb"
                            }
                            strokeWidth={brushSize}
                            lineCap="round"
                            dash={[8 / zoom, 6 / zoom]}
                            opacity={0.6}
                            listening={false}
                        />
                    )}
                    {/* Live Brush / Eraser Cursor Ring */}
                    {!maskState.isMaskEditing &&
                        (drawToolMode === "brush" || drawToolMode === "eraser") &&
                        brushCursorPos && (
                            <Circle
                                x={brushCursorPos.x}
                                y={brushCursorPos.y}
                                radius={brushSize / 2}
                                stroke={
                                    drawToolMode === "eraser"
                                        ? "#ef4444"
                                        : (selectedTagIndex !== null && tags[selectedTagIndex]?.color) || "#2563eb"
                                }
                                strokeWidth={1.5 / zoom}
                                dash={drawToolMode === "eraser" ? [6 / zoom, 4 / zoom] : undefined}
                                listening={false}
                            />
                        )}

                    {/* Cognex-style Diagonal Orange/White Hatched Exclusion Mask Overlay */}
                    {maskState.showMaskOverlay && maskState.maskOverlayCanvas && (
                        <Image
                            image={maskState.maskOverlayCanvas}
                            x={imageRedTool.x}
                            y={imageRedTool.y}
                            width={imageRedTool.width}
                            height={imageRedTool.height}
                            listening={false}
                        />
                    )}
                    {maskState.isMaskEditing && maskState.previewLine && (
                        <Line
                            points={[
                                imageRedTool.x + maskState.previewLine.x0 * imageRedTool.width,
                                imageRedTool.y + maskState.previewLine.y0 * imageRedTool.height,
                                imageRedTool.x + maskState.previewLine.x1 * imageRedTool.width,
                                imageRedTool.y + maskState.previewLine.y1 * imageRedTool.height,
                            ]}
                            stroke="#ff3d00"
                            strokeWidth={Math.max(2, (maskState.brushWidth / maskState.maskDims.width) * imageRedTool.width)}
                            dash={[8, 6]}
                            lineCap="round"
                            opacity={0.85}
                            listening={false}
                        />
                    )}
                    {maskState.isMaskEditing && maskState.previewShape?.type === "rect" && (
                        <Rect
                            x={imageRedTool.x + Math.min(maskState.previewShape.x0, maskState.previewShape.x1) * imageRedTool.width}
                            y={imageRedTool.y + Math.min(maskState.previewShape.y0, maskState.previewShape.y1) * imageRedTool.height}
                            width={Math.abs(maskState.previewShape.x1 - maskState.previewShape.x0) * imageRedTool.width}
                            height={Math.abs(maskState.previewShape.y1 - maskState.previewShape.y0) * imageRedTool.height}
                            stroke="#ff3d00"
                            strokeWidth={2}
                            dash={[6, 4]}
                            fill="rgba(255, 61, 0, 0.25)"
                            listening={false}
                        />
                    )}
                    {maskState.isMaskEditing && maskState.previewShape?.type === "ellipse" && (
                        <Ellipse
                            x={imageRedTool.x + ((maskState.previewShape.x0 + maskState.previewShape.x1) / 2) * imageRedTool.width}
                            y={imageRedTool.y + ((maskState.previewShape.y0 + maskState.previewShape.y1) / 2) * imageRedTool.height}
                            radiusX={(Math.abs(maskState.previewShape.x1 - maskState.previewShape.x0) / 2) * imageRedTool.width}
                            radiusY={(Math.abs(maskState.previewShape.y1 - maskState.previewShape.y0) / 2) * imageRedTool.height}
                            stroke="#ff3d00"
                            strokeWidth={2}
                            dash={[6, 4]}
                            fill="rgba(255, 61, 0, 0.25)"
                            listening={false}
                        />
                    )}
                </Layer>
            </Stage >
        </div>
    );
};

export default RedToolWithEditablePoints;