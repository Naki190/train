const zoomBlueTool = (e: any, setZoom: (zoom: number) => void) => {
    if (e.evt.ctrlKey || e.evt.metaKey) {
        e.evt.preventDefault();
        const scaleBy = 1.05;
        const stage = e.target.getStage();
        if (!stage) return;
        const oldScale = stage.scaleX();
        const pointer = stage.getPointerPosition();
        if (!pointer) return;
        const mousePointTo = {
            x: (pointer.x - stage.x()) / oldScale,
            y: (pointer.y - stage.y()) / oldScale,
        };
        // Set new scale with limits
        let newScale =
            e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
        newScale = Math.max(1, Math.min(newScale, 5)); // adjust min (0.5) and max (3) scale limits
        setZoom(newScale);
        stage.scale({ x: newScale, y: newScale });
        // Adjust position to keep zoom centered at mouse position
        const newPos = {
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale,
        };
        stage.position(newPos);
        stage.batchDraw();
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
const reverseScaleToOriginalRect = (
    originalX: number,
    originalY: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
    const scaleX = imageProps.width / originalImage.width;
    const scaleY = imageProps.height / originalImage.height;

    return {
        x: originalX * scaleX + imageProps.x,
        y: originalY * scaleY + imageProps.y,
    };
};
const scaledToOriginalWidthHeight = (
    width: number,
    height: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
    const scaleX = originalImage.width / imageProps.width;
    const scaleY = originalImage.height / imageProps.height;
    return {
        width: width * scaleX,
        height: height * scaleY,
    };
};
const reverseScaledToOriginalWidthHeight = (
    originalWidth: number,
    originalHeight: number,
    imageProps: { width: number; height: number; x: number; y: number },
    originalImage: { width: number; height: number }
) => {
    const scaleX = imageProps.width / originalImage.width;
    const scaleY = imageProps.height / originalImage.height;

    return {
        width: originalWidth * scaleX,
        height: originalHeight * scaleY,
    };
};
export {
    zoomBlueTool,
    scaledToOriginal,
    scaledToOriginalWidthHeight,
    reverseScaleToOriginalRect,
    reverseScaledToOriginalWidthHeight,
};
