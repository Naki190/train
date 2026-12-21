import React, { useState, useEffect } from "react";
import { Stage, Layer, Rect, Image, Transformer, Text } from "react-konva";
import useImage from "use-image";
import { BlueTool, useBlueToolStore } from "../../store/bluetool-store";
import { useMainStore } from "../../store/main-store";
import { reverseScaledToOriginalWidthHeight, reverseScaleToOriginalRect, scaledToOriginal, scaledToOriginalWidthHeight, zoomBlueTool } from "../../utils/function-rect";
import { useKeyStore } from "../../store/key-store";
import { useAnnotationStore } from "../../store/annotation-store";
import { v4 as uuidv4 } from "uuid";
import { RotateCw } from "lucide-react";
import { useParams } from "react-router-dom";
import { convertAnnotationToToolData } from "../../utils/function-annotion";
interface AnnotationCanvasProps {
    imageUrl: string;
}

const BlueToolTool: React.FC<AnnotationCanvasProps> = ({ imageUrl }) => {
    const {
        blueTool,
        originalBlueTools,
        imageBlueTool,
        tagsBlueTools,
        selectedTag,
        isDrawing,
        isDrawingMode,
        startPos,
        zoom,
        selectedIds,
        stageRef,
        transformerRef,
        isCopying,
        isCopyingOriginal,
        dataKeepBlueTool,
        setBlueTools,
        setOriginalBlueTools,
        setSelectedTag,
        setIsDrawing,
        setIsDrawingMode,
        setStartPos,
        setZoom,
        setSelectedIds,
        setImageBlueTool,
        setIndexBlueTool,
        setEdit,
        setIsCopying,
        setIsCopyingOriginal,
        setStatusBlueTool,
    } = useBlueToolStore();
    const [history, setHistory] = useState<BlueTool[][]>([]);
    const [originalHistory, setOriginalHistory] = useState<BlueTool[][]>([]);
    const [canvasKey, setCanvasKey] = useState(0);
    const { key } = useKeyStore();
    const { containerSize } = useMainStore();
    const { annotationId } = useParams();
    const { annotionDetail, keepAnnotation, imageSize, setClearAnnotationItem, spaceKey } = useAnnotationStore();

    const [image] = useImage(imageUrl);

    useEffect(() => {
        try {
            if (annotionDetail.annotations != null && annotionDetail.annotations[0].data != undefined && tagsBlueTools.length > 0 && imageBlueTool.width > 0 && imageBlueTool.height > 0 && !spaceKey) {
                const convertAnnotationtoRectOriginal = convertAnnotationToToolData(annotionDetail, tagsBlueTools);
                setOriginalBlueTools(convertAnnotationtoRectOriginal);
                const convertOriginaltoRect = convertAnnotationtoRectOriginal.map((rect: any) => ({
                    ...rect,
                    x: reverseScaleToOriginalRect(rect.x, rect.y, imageBlueTool, imageSize).x,
                    y: reverseScaleToOriginalRect(rect.x, rect.y, imageBlueTool, imageSize).y,
                    width: reverseScaledToOriginalWidthHeight(rect.width, rect.height, imageBlueTool, imageSize).width,
                    height: reverseScaledToOriginalWidthHeight(rect.width, rect.height, imageBlueTool, imageSize).height,
                }));
                setBlueTools(convertOriginaltoRect);
            }

            //TODO: Keep Annotation
            if (keepAnnotation && (annotionDetail.annotations === null || annotionDetail.annotations[0].data === undefined)) {
                const originalData = dataKeepBlueTool.map((rect: any) => ({
                    ...rect,
                    id: uuidv4(),
                }));
                const dataReal = originalData.map((rect: any) => ({
                    ...rect,
                    x: scaledToOriginal(rect.x, rect.y, imageBlueTool, imageSize).x,
                    y: scaledToOriginal(rect.x, rect.y, imageBlueTool, imageSize).y,
                    width: scaledToOriginalWidthHeight(rect.width, rect.height, imageBlueTool, imageSize).width,
                    height: scaledToOriginalWidthHeight(rect.width, rect.height, imageBlueTool, imageSize).height,
                }));
                setBlueTools(originalData);
                setOriginalBlueTools(dataReal);
            }
        } catch (error) {
            console.error("Error in useEffect:", error);
        }
    }, [imageBlueTool, imageSize, tagsBlueTools, annotationId, spaceKey, keepAnnotation]);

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
            setImageBlueTool({ width, height, x, y });
        }
    }, [image, containerSize]);
    //TODO Reset blueTool


    const handleWheel = (e: any) => {
        zoomBlueTool(e, setZoom);
    };

    const handleMouseMove = (e: any) => {
        const stage = stageRef.current;
        const pos = stage.getPointerPosition();

        // Check if the mouse is over the image
        const isOverImage =
            pos.x >= imageBlueTool.x &&
            pos.x <= imageBlueTool.x + imageBlueTool.width &&
            pos.y >= imageBlueTool.y &&
            pos.y <= imageBlueTool.y + imageBlueTool.height;

        // Drawing logic
        if (e.evt.buttons === 1 && isOverImage && selectedTag !== undefined) {
            if (!isDrawing && isDrawingMode) {
                // Start drawing
                const id = uuidv4();
                const adjustedPos = {
                    x: (pos.x - stage.x()) / zoom,
                    y: (pos.y - stage.y()) / zoom,
                };

                const newBlueTool = {
                    id: id,
                    x: adjustedPos.x,
                    y: adjustedPos.y,
                    width: 10,
                    height: 10,
                    key: blueTool.length,
                    tag: tagsBlueTools[selectedTag],
                };

                const newOriginalBlueTool = {
                    id: id,
                    x: scaledToOriginal(
                        adjustedPos.x,
                        adjustedPos.y,
                        imageBlueTool,
                        imageSize
                    ).x,
                    y: scaledToOriginal(
                        adjustedPos.x,
                        adjustedPos.y,
                        imageBlueTool,
                        imageSize
                    ).y,
                    width: 10,
                    height: 10,
                    key: blueTool.length,
                    tag: tagsBlueTools[selectedTag],
                };
                setStatusBlueTool(true);
                setBlueTools([...blueTool, newBlueTool]);
                setOriginalBlueTools([...originalBlueTools, newOriginalBlueTool]);
                setStartPos(adjustedPos);
                setIsDrawing(true);
                setIsDrawingMode(false);
            } else if (isDrawing) {
                // Continue drawing
                const adjustedPos = {
                    x: (pos.x - stage.x()) / zoom,
                    y: (pos.y - stage.y()) / zoom,
                };

                const lastBlueToolIndex = blueTool.length - 1;
                const lastBlueTool = { ...blueTool[lastBlueToolIndex] };

                lastBlueTool.width = adjustedPos.x - startPos.x;
                lastBlueTool.height = adjustedPos.y - startPos.y;

                const originalDimensions = scaledToOriginal(
                    adjustedPos.x,
                    adjustedPos.y,
                    imageBlueTool,
                    imageSize
                );
                const startOriginalDimensions = scaledToOriginal(
                    startPos.x,
                    startPos.y,
                    imageBlueTool,
                    imageSize
                );

                const newBlueTools = [...blueTool];
                newBlueTools[lastBlueToolIndex] = lastBlueTool;
                setBlueTools(newBlueTools);

                const lastOriginalBlueToolIndex = originalBlueTools.length - 1;
                const lastOriginalBlueTool = {
                    ...originalBlueTools[lastOriginalBlueToolIndex],
                };
                lastOriginalBlueTool.width =
                    originalDimensions.x - startOriginalDimensions.x;
                lastOriginalBlueTool.height =
                    originalDimensions.y - startOriginalDimensions.y;

                const newOriginalBlueTools = [...originalBlueTools];
                newOriginalBlueTools[lastOriginalBlueToolIndex] = lastOriginalBlueTool;
                setOriginalBlueTools(newOriginalBlueTools);
            }
        }
    };
    //TODO: Implement handleMouseUp
    const handleMouseUp = (e: any) => {
        //TODO: Check if ctrl or meta key is pressed
        if (!e.evt.ctrlKey && !e.evt.metaKey) {
            setSelectedIds([]);
        }
        setIsDrawing(false);
    };
    //TODO: Implement handleSelect
    const handleSelect = (key: number, isCtrlPressed: boolean) => {
        setHistory([...history, blueTool]);
        setOriginalHistory([...originalHistory, originalBlueTools]);
        let newSelectedIds = [...selectedIds];
        if (isCtrlPressed) {
            if (selectedIds.includes(key)) {
                newSelectedIds = selectedIds.filter((id: number) => id !== key);
            } else {
                newSelectedIds = [...selectedIds, key];
            }
        } else {
            setIndexBlueTool(key);
            newSelectedIds = [key];
        }
        setSelectedIds(newSelectedIds);
    };
    //TODO: Implement saveToHistory
    const saveToHistory = () => {
        setHistory((prevHistory) => [...prevHistory, blueTool]);
        setOriginalHistory((prevHistory) => [...prevHistory, originalBlueTools]);
    };
    //TODO: Implement undo
    const undo = () => {
        if (history.length > 0) {
            const lastState = history[history.length - 1];
            const lastOriginalState = originalHistory[originalHistory.length - 1];
            setHistory(history.slice(0, -1));
            setOriginalHistory(originalHistory.slice(0, -1));
            setBlueTools(lastState);
            setOriginalBlueTools(lastOriginalState);
            //convert to original
            setSelectedIds([]);
        }
    };

    //TODO: handleboundBoxFunc
    const handleBoundBoxFunc = (oldBox: any, newBox: any) => {
        if (Math.abs(newBox.width) < 5 || Math.abs(newBox.height) < 5) {
            return oldBox;
        }
        return newBox;
    };
    const handleTransform = (index: number) => {
        const stage = stageRef.current;
        if (!stage) return;
        // Find the rectangle node
        const rectNode = stage.findOne(`.rect-${index}`);
        if (!rectNode) return;
        // Calculate current rectangle dimensions and position
        const scaleX = rectNode.scaleX();
        const scaleY = rectNode.scaleY();
        const rectWidth = rectNode.width() * scaleX;
        const rectHeight = rectNode.height() * scaleY;
        const minX = imageBlueTool.x;
        const minY = imageBlueTool.y;
        const maxX = imageBlueTool.x + imageBlueTool.width;
        const maxY = imageBlueTool.y + imageBlueTool.height;

        const newX = rectNode.x();
        const newY = rectNode.y();
        const adjustedX = Math.max(minX, Math.min(newX, maxX - rectWidth));
        const adjustedY = Math.max(minY, Math.min(newY, maxY - rectHeight));
        const adjustedWidth = Math.min(rectWidth, maxX - adjustedX);

        const adjustedHeight = Math.min(rectHeight, maxY - adjustedY);

        // Ensure minimum rectangle size
        const finalWidth = Math.max(5, adjustedWidth);
        const finalHeight = Math.max(5, adjustedHeight);

        // Update rectangle position and dimensions
        rectNode.position({
            x: adjustedX,
            y: adjustedY,
        });
        // Reset scale and update dimensions
        rectNode.width(finalWidth / scaleX);
        rectNode.height(finalHeight / scaleY);
        // Update blueTool state
        const updatedBlueTools = [...blueTool];
        const newId = uuidv4();
        updatedBlueTools[index] = {
            ...updatedBlueTools[index],
            id: newId,
            x: adjustedX,
            y: adjustedY,
            width: finalWidth / scaleX,
            height: finalHeight / scaleY,
        };
        const updatedOriginalBlueTools = [...originalBlueTools];
        updatedOriginalBlueTools[index] = {
            ...updatedOriginalBlueTools[index],
            id: newId,
            x: scaledToOriginal(adjustedX, adjustedY, imageBlueTool, imageSize).x,
            y: scaledToOriginal(adjustedX, adjustedY, imageBlueTool, imageSize).y,
            width: scaledToOriginalWidthHeight(finalWidth, finalHeight, imageBlueTool, imageSize).width,
            height: scaledToOriginalWidthHeight(finalWidth, finalHeight, imageBlueTool, imageSize).height,
        };
        // Optional: Save to history and update state
        saveToHistory();
        setBlueTools(updatedBlueTools);
        setOriginalBlueTools(updatedOriginalBlueTools);
        // Trigger redraw
        stage.batchDraw();
    };

    //TODO: Implement handleTransformEnd
    const handleTransformEnd = (index: number) => {
        const stage = stageRef.current;
        if (!stage) return;

        const rectNode = stage.findOne(`.rect-${index}`);
        if (!rectNode) return;

        // Safely get attributes with default values
        const { x = 0, y = 0 } = rectNode.attrs || {};
        const { x: originalX, y: originalY } = scaledToOriginal(
            x,
            y,
            imageBlueTool,
            imageSize
        );
        const scaleX = rectNode.scaleX();
        const scaleY = rectNode.scaleY();
        // Reset scale to prevent cumulative scaling issues
        rectNode.scaleX(1);
        rectNode.scaleY(1);
        const newWidth = Math.max(
            5,
            Math.round(rectNode.width() * Math.abs(scaleX))
        );
        const newHeight = Math.max(
            5,
            Math.round(rectNode.height() * Math.abs(scaleY))
        );
        // Calculate original width and height
        const originalWidth = scaledToOriginalWidthHeight(
            newWidth,
            newHeight,
            imageBlueTool,
            imageSize
        ).width;
        const originalHeight = scaledToOriginalWidthHeight(
            newWidth,
            newHeight,
            imageBlueTool,
            imageSize
        ).height;

        const updatedBlueTools = [...blueTool];
        updatedBlueTools[index] = {
            ...updatedBlueTools[index],
            x,
            y,
            width: newWidth,
            height: newHeight,
        };
        const updatedOriginalBlueTools = [...originalBlueTools];
        updatedOriginalBlueTools[index] = {
            ...updatedOriginalBlueTools[index],
            x: originalX,
            y: originalY,
            width: originalWidth,
            height: originalHeight,
        };
        // Save to history and update state
        //reset rectangle
        saveToHistory();
        setBlueTools(updatedBlueTools);
        setOriginalBlueTools(updatedOriginalBlueTools);
        // resetBlueTools();
    };
    const handleDragMove = (e: any, index: number) => {
        const rectNode = e.target;
        if (!rectNode) return;

        // Constrain dragging within image bounds
        const newX = Math.max(
            imageBlueTool.x,
            Math.min(rectNode.x(), imageBlueTool.width + imageBlueTool.x - rectNode.width())
        );
        const newY = Math.max(
            imageBlueTool.y,
            Math.min(rectNode.y(), imageBlueTool.height + imageBlueTool.y - rectNode.height())
        );
        // Calculate original x and y
        const originalX = scaledToOriginal(newX, newY, imageBlueTool, imageSize).x;
        const originalY = scaledToOriginal(newX, newY, imageBlueTool, imageSize).y;

        // Update blueTool state
        const newId = uuidv4();
        const updatedBlueTools = [...blueTool];
        updatedBlueTools[index] = {
            ...updatedBlueTools[index],
            id: newId,
            x: newX,
            y: newY,
        };
        const updatedOriginalBlueTools = [...originalBlueTools];
        updatedOriginalBlueTools[index] = {
            ...updatedOriginalBlueTools[index],
            id: newId,
            x: originalX,
            y: originalY,
        };
        setBlueTools(updatedBlueTools);
        setOriginalBlueTools(updatedOriginalBlueTools);
        const rect = stageRef.current?.findOne(`.rect-${index}`);
        if (rect) {
            rect.position({ x: newX, y: newY });
        }
        // resetBlueTools();
        // Trigger redraw
        stageRef.current?.batchDraw();
    };
    useEffect(() => {
        const handleKeyDown = (e: any) => {
            if (key) {
                for (let i = 0; i < tagsBlueTools.length; i++) {
                    if (e.key === (i + 1).toString()) {
                        setSelectedTag(i);
                        setIsDrawingMode(true);
                    }
                }
            }
            if (e.key === "Delete" || e.key === "Backspace") {
                saveToHistory();
                setBlueTools(
                    blueTool.filter((_, index) => !selectedIds.includes(index))
                );
                setOriginalBlueTools(
                    originalBlueTools.filter((_, index) => !selectedIds.includes(index))
                );
                setClearAnnotationItem(true);
                if (blueTool.length === 0) {
                    setStatusBlueTool(false);
                }
                setSelectedIds([]);

            }
            if (e.key === "z") {
                undo();
            }
            //TODO: Implement copy and paste
            if (e.key === "c" && e.ctrlKey) {
                // setIsCopying(undefined);
                const selectedBlueTool = selectedIds.map((id) => blueTool[id]);
                const selectedOriginalBlueTool = selectedIds.map((id) => originalBlueTools[id]);
                setIsCopying(selectedBlueTool);
                setIsCopyingOriginal(selectedOriginalBlueTool);

                setEdit(true);
                e.preventDefault();
            }
            if (e.key === "v" && e.ctrlKey) {
                if (isCopying && isCopyingOriginal) {
                    setBlueTools([...blueTool, ...isCopying]);
                    setOriginalBlueTools([...originalBlueTools, ...isCopyingOriginal]);
                    setEdit(true);
                    e.preventDefault();
                }
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [selectedIds, blueTool, originalBlueTools, isCopying, selectedTag, key, isCopyingOriginal]);
    useEffect(() => {
        if (selectedIds.length > 0) {

            const selectedBlueTools = selectedIds.map((id) =>
                stageRef.current.findOne(`.rect-${id}`)
            );
            transformerRef.current?.nodes(selectedBlueTools);
            transformerRef.current?.getLayer().batchDraw();
        } else {
            transformerRef.current?.nodes([]);
            transformerRef.current?.getLayer().batchDraw();
        }
    }, [selectedIds]);
    const handleReset = () => {
        setCanvasKey((prevKey) => prevKey + 1);
        setZoom(1);
    };

    return (
        <div key={canvasKey} className="relative">
            <button className="absolute z-10 top-2 left-2 p-3 cursor-pointer" onClick={() => handleReset()} >
                <RotateCw size={25} className="text-orange-400 hover:text-orange-800" />
            </button>
            <Stage
                width={containerSize.width}
                height={containerSize.height}
                onMousemove={handleMouseMove}
                onWheel={handleWheel}
                onMouseup={handleMouseUp}
                ref={stageRef}
            >
                <Layer>
                    <Image
                        image={image}
                        x={imageBlueTool.x}
                        y={imageBlueTool.y}
                        width={imageBlueTool.width}
                        height={imageBlueTool.height}
                    />
                    {blueTool.map((rect, i) => (
                        <React.Fragment key={i}>
                            <Rect
                                x={rect.x}
                                y={rect.y}
                                width={rect.width}
                                height={rect.height}
                                fill={rect.tag?.color || "black"}
                                opacity={0.6}
                                stroke="gray"
                                strokeWidth={2}
                                draggable={selectedIds.includes(i)}
                                onClick={(e) => {
                                    // e.cancelBubble = true; // Prevent stage click event
                                    handleSelect(i, e.evt.ctrlKey || e.evt.metaKey); // Check if Ctrl or Meta key is pressed
                                }}
                                onDragEnd={(e) => {
                                    const updatedBlueTools = [...blueTool];
                                    const newId = uuidv4();
                                    updatedBlueTools[i] = {
                                        ...updatedBlueTools[i],
                                        id: newId,
                                        x: e.target.x(),
                                        y: e.target.y(),
                                    };
                                    const updatedOriginalBlueTools = [...originalBlueTools];
                                    updatedOriginalBlueTools[i] = {
                                        ...updatedOriginalBlueTools[i],
                                        id: newId,
                                        x: scaledToOriginal(e.target.x(), e.target.y(), imageBlueTool, imageSize).x,
                                        y: scaledToOriginal(e.target.x(), e.target.y(), imageBlueTool, imageSize).y,
                                    };
                                    setBlueTools(updatedBlueTools);
                                    setOriginalBlueTools(updatedOriginalBlueTools);
                                    saveToHistory();
                                }}
                                onTransform={() => handleTransform(i)}
                                onDragMove={(e) => handleDragMove(e, i)}
                                // onTransform={(e) => handleTransform(e, i)}
                                onTransformEnd={() => handleTransformEnd(i)}
                                name={`rect-${i}`}
                            />
                            <Text
                                x={rect.x}
                                y={rect.y - 20}
                                text={rect.tag?.name || ""}
                                fontSize={25}
                                fill="red"
                            />
                        </React.Fragment>
                    ))}

                    {selectedIds.length > 0 && (
                        <Transformer ref={transformerRef} boundBoxFunc={handleBoundBoxFunc} />
                    )}
                </Layer>
            </Stage>
        </div>
    );
};

export default BlueToolTool;