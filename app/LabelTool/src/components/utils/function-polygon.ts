import { RedTool } from "../store/redtool-store";
import { v4 as uuidv4 } from "uuid";
const zoomRedTool = (e: any, setZoom: (zoom: number) => void) => {
    const stage = e.target.getStage();
    if (!stage) return;

    if (e.evt.ctrlKey || e.evt.metaKey) {
        // Handle zooming
        e.evt.preventDefault();
        const scaleBy = 1.05;
        const oldScale = stage.scaleX();
        
        const pointer = stage.getPointerPosition();
        if (!pointer) return;

        // Get stage dimensions and calculate bounds
        const stageWidth = stage.width();
        const stageHeight = stage.height();
        const minX = stageWidth - (stageWidth * oldScale);
        const minY = stageHeight - (stageHeight * oldScale);
        // Calculate center point of stage
        const centerX = stageWidth / 2;
        const centerY = stageHeight / 2;
        const maxX = 0;
        const maxY = 0;

        

        const mousePointTo = {
            x: (centerX - stage.x()) / oldScale,
            y: (centerY - stage.y()) / oldScale,
        };
        
        // Set new scale with limits
        let newScale =
            e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
        newScale = Math.max(1, Math.min(newScale, 15)); // adjust min and max scale limits
        
        setZoom(newScale);
        
        stage.scale({ x: newScale, y: newScale });

        // Calculate new position to keep zoom centered on pointer position
        const newPos = {
            x: centerX - mousePointTo.x * newScale,
            y: centerY - mousePointTo.y * newScale,
        };

        // Constrain position within bounds
        newPos.x = Math.min(maxX, Math.max(minX, newPos.x));
        newPos.y = Math.min(maxY, Math.max(minY, newPos.y));

        stage.position(newPos);
        stage.batchDraw();

    } else if (stage.scaleX() > 1) {
        // Handle scrolling
        e.evt.preventDefault();
        const moveBy = 25;
        const currentPos = stage.position();
        const stageWidth = stage.width();
        const stageHeight = stage.height();
        const scale = stage.scaleX();

        // Calculate bounds based on stage dimensions and scale
        const minX = stageWidth - (stageWidth * scale);
        const minY = stageHeight - (stageHeight * scale);

        if (e.evt.shiftKey) {
            // Horizontal scroll with shift
            const newX = currentPos.x + (e.evt.deltaY > 0 ? -moveBy : moveBy);
            // Constrain X position within bounds
            const constrainedX = Math.min(0, Math.max(minX, newX));
            stage.position({
                x: constrainedX,
                y: currentPos.y
            });
        } else {
            // Vertical scroll
            const newY = currentPos.y + (e.evt.deltaY > 0 ? -moveBy : moveBy);
            // Constrain Y position within bounds
            const constrainedY = Math.min(0, Math.max(minY, newY));
            stage.position({
                x: currentPos.x,
                y: constrainedY
            });
        }
        stage.batchDraw();
    }
};

const undo = (
    
    history: any,
    historyNewPoint: any[],
    setRedTools: (redtools: RedTool[]) => void,
    setOriginalRedTools: (originalRedTools: RedTool[]) => void,
    setNewRedToolPoints: (newRedToolPoints: any[]) => void,
    currentHistoryIndex: number,
    setCurrentHistoryIndex: (currentHistoryIndex: number) => void,
    currentHistoryIndexNewPoint: number,
    setCurrentHistoryIndexNewPoint: (
        currentHistoryIndexNewPoint: number
    ) => void
) => {
    if (currentHistoryIndex > 0) {
        const previousState = history[currentHistoryIndex - 1];
        setRedTools(JSON.parse(JSON.stringify(previousState.redtools)));
        setOriginalRedTools(
            JSON.parse(JSON.stringify(previousState.originalRedTools))
        );
        setCurrentHistoryIndex(currentHistoryIndex - 1);
    }
    if (currentHistoryIndexNewPoint > 0) {
        const previousState = historyNewPoint[currentHistoryIndexNewPoint - 1];
        setNewRedToolPoints(previousState.newRedToolPoints);
        setCurrentHistoryIndexNewPoint(currentHistoryIndexNewPoint - 1);
    }
};
// Updated redo function
const redo = (
    history: any,
    historyNewPoint: any[],
    setRedTools: (redtools: RedTool[]) => void,
    setOriginalRedTools: (originalRedTools: RedTool[]) => void,
    setNewRedToolPoints: (newRedToolPoints: any[]) => void,
    currentHistoryIndex: number,
    setCurrentHistoryIndex: (currentHistoryIndex: number) => void,
    currentHistoryIndexNewPoint: number,
    setCurrentHistoryIndexNewPoint: (
        currentHistoryIndexNewPoint: number
    ) => void
) => {
    if (currentHistoryIndex < history.length - 1) {
        const nextState = history[currentHistoryIndex + 1];
        setRedTools(JSON.parse(JSON.stringify(nextState.redtools)));
        setCurrentHistoryIndex(currentHistoryIndex + 1);
        setOriginalRedTools(
            JSON.parse(JSON.stringify(nextState.originalRedTools))
        );
    }
    if (currentHistoryIndexNewPoint < historyNewPoint.length - 1) {
        const nextState = historyNewPoint[currentHistoryIndexNewPoint + 1];
        setNewRedToolPoints(nextState.newRedToolPoints);
        setCurrentHistoryIndexNewPoint(currentHistoryIndexNewPoint + 1);
    }
};
const deletePoint = (
    redtools: RedTool[],
    originalRedTools: RedTool[],
    selectedRedToolIndex: number,
    pointIndex: number,
    setRedTools: (redtools: RedTool[]) => void,
    setOriginalRedTools: (originalRedTools: RedTool[]) => void,
    addToHistory: (
        redtools: RedTool[],
        originalRedTools: RedTool[],
        action: string
    ) => void
) => {
    setRedTools(
        redtools.map((polygon, index) => {
            if (index === selectedRedToolIndex) {
                return {
                    ...polygon,
                    points: polygon.points.filter((_, i) => i !== pointIndex),
                };
            }
            return polygon;
        })
    );
    setOriginalRedTools(
        originalRedTools.map((polygon, index) => {
            if (index === selectedRedToolIndex) {
                return {
                    ...polygon,
                    points: polygon.points.filter((_, i) => i !== pointIndex),
                };
            }
            return polygon;
        })
    );
    const newRedTools = redtools.map((polygon, index) => {
        if (index === selectedRedToolIndex) {
            return {
                ...polygon,
                points: polygon.points.filter((_, i) => i !== pointIndex),
            };
        }
        return polygon;
    });
    addToHistory(newRedTools, originalRedTools, "delete_point");
};
const deleteRedTool = (
    redtools: RedTool[],
    originalRedTools: RedTool[],
    selectedRedToolIndex: number | null,
    setRedTools: (redtools: RedTool[]) => void,
    setOriginalRedTools: (originalRedTools: RedTool[]) => void,
    addToHistory: (
        redtools: RedTool[],
        originalRedTools: RedTool[],
        action: string
    ) => void,
    setSelectedRedToolIndex: (selectedRedToolIndex: number | null) => void,
    listSelectedRedToolIndex: Set<number>,
    setListSelectedRedToolIndex: (
        listSelectedRedToolIndex: Set<number>
    ) => void,
    setStatusRedTool: (statusRedTool: boolean) => void
) => {
    if (listSelectedRedToolIndex.size === 1) {
        const updatedRedTools = redtools.filter(
            (_, index) => index !== selectedRedToolIndex
        );
        const updatedRedToolsWithOriginal = originalRedTools.filter(
            (_, index) => index !== selectedRedToolIndex
        );
        setOriginalRedTools(updatedRedToolsWithOriginal);
        setRedTools(updatedRedTools);
        if (updatedRedTools.length === 0) {
            setStatusRedTool(false);
        }
        addToHistory(
            updatedRedTools,
            updatedRedToolsWithOriginal,
            "delete_polygon"
        );
        setSelectedRedToolIndex(null!);
        //delete index in list selected polygon index set
        setListSelectedRedToolIndex(
            new Set(
                [...listSelectedRedToolIndex].filter(
                    (index) => index !== selectedRedToolIndex
                )
            )
        );
    } else {
        redtools.forEach((_, index) => {
            if (listSelectedRedToolIndex.has(index)) {
                setListSelectedRedToolIndex(
                    new Set(
                        [...listSelectedRedToolIndex].filter(
                            (index) => index !== selectedRedToolIndex
                        )
                    )
                );
                setRedTools(
                    redtools.filter(
                        (_, index) => !listSelectedRedToolIndex.has(index)
                    )
                );
                setOriginalRedTools(
                    originalRedTools.filter(
                        (_, index) => !listSelectedRedToolIndex.has(index)
                    )
                );
                setSelectedRedToolIndex(null);
            }
        });
        if (redtools.length === 0) {
            setStatusRedTool(false);
        }
        addToHistory(redtools, originalRedTools, "delete_multiple_polygon");
    }
};
const copyRedTool = (
    redtools: RedTool[],
    originalRedTools: RedTool[],
    listSelectedRedToolIndex: number[],
    setCopyRedToolState: (
        copyRedToolState: {
            polygon: RedTool;
            originalRedTool: RedTool;
        }[]
    ) => void,
    setHandleStrlKey: (handleStrlKey: boolean) => void,
    handleStrlKey: boolean
) => {
    if (listSelectedRedToolIndex.length === 0) {
        console.warn("No redtools selected to copy.");
        return;
    }

    const newCopyRedToolState = listSelectedRedToolIndex.map((index) => ({
        polygon: { ...redtools[index], id: uuidv4() },
        originalRedTool: { ...originalRedTools[index], id: uuidv4() },
    }));

    setCopyRedToolState(newCopyRedToolState);

    if (handleStrlKey) {
        setHandleStrlKey(false);
    }
};

const pasteRedTool = (
    redtools: RedTool[],
    originalRedTools: RedTool[],
    copyRedToolState: { polygon: RedTool; originalRedTool: RedTool }[],
    setStatusRedTool: (statusRedTool: boolean) => void,
    setSelectedRedToolIndex: (selectedRedToolIndex: number | null) => void,
    setRedTools: (redtools: RedTool[]) => void,
    setOriginalRedTools: (originalRedTools: RedTool[]) => void,
    addToHistory: (
        redtools: RedTool[],
        originalRedTools: RedTool[],
        action: string
    ) => void
) => {
    if (copyRedToolState.length === 0) {
        console.warn("No redtools to paste.");
        return;
    }

    const offset = 20;

    const newRedTools = copyRedToolState.map((item, index) => ({
        ...item.polygon,
        id: uuidv4(),
        points: item.polygon.points.map((point) => ({
            x: point.x + offset * (index + 1),
            y: point.y + offset * (index + 1),
        })),
    }));

    const newOriginalRedTools = copyRedToolState.map((item, index) => ({
        ...item.originalRedTool,
        id: uuidv4(),
        points: item.originalRedTool.points.map((point) => ({
            x: point.x + offset * (index + 1),
            y: point.y + offset * (index + 1),
        })),
    }));
    setStatusRedTool(true);
    setRedTools([...redtools, ...newRedTools]);
    setOriginalRedTools([...originalRedTools, ...newOriginalRedTools]);

    addToHistory(
        [...redtools, ...newRedTools],
        [...originalRedTools, ...newOriginalRedTools],
        "paste_polygon"
    );

    setSelectedRedToolIndex(null);
};
const selectRedTool = (
    e: any,
    listSelectedRedToolIndex: Set<number>,
    isCircleVisible: boolean,
    polygonIndex: number,
    handleStrlKey: boolean,
    setListSelectedRedToolIndex: (
        listSelectedRedToolIndex: Set<number>
    ) => void,
    setIsCircleVisible: (isCircleVisible: boolean) => void,
    setStatusMoveRedTool: (statusMoveRedTool: boolean) => void,
    setSelectedRedToolIndex: (selectedRedToolIndex: number | null) => void
) => {
    setStatusMoveRedTool(true);
    if (e.target.className !== "Circle") {
        if (listSelectedRedToolIndex.has(polygonIndex)) {
            if (isCircleVisible) {
                setIsCircleVisible(false);
            } else {
                setIsCircleVisible(true);
            }
        } else {
            setIsCircleVisible(true);
        }
        setSelectedRedToolIndex(polygonIndex);
        if (!handleStrlKey) {
            setListSelectedRedToolIndex(new Set([polygonIndex]));
        } else {
            const newListSelectedRedToolIndex = new Set([
                ...listSelectedRedToolIndex,
                polygonIndex,
            ]);

            setListSelectedRedToolIndex(newListSelectedRedToolIndex);
        }
    }
};
const scaledToOriginal = (
    scaledX: number,
    scaledY: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
    const scaleX = originalImage.width / imageProps.width;
    const scaleY = originalImage.height / imageProps.height;
    return {
        x: (scaledX - imageProps.x) * scaleX,
        y: (scaledY - imageProps.y) * scaleY,
    };
};
const reverseScaledToOriginal = (
    scaledX: number,
    scaledY: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
    const scaleX = originalImage.width / imageProps.width;
    const scaleY = originalImage.height / imageProps.height;
    return {
        x: scaledX / scaleX + imageProps.x,
        y: scaledY / scaleY + imageProps.y,
    };
};

export {
    zoomRedTool,
    undo,
    redo,
    deletePoint,
    deleteRedTool,
    copyRedTool,
    pasteRedTool,
    selectRedTool,
    scaledToOriginal,
    reverseScaledToOriginal,
};
