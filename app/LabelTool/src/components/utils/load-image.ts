const loadImage = (
    url: string
): Promise<{ width: number; height: number }> => {
    return new Promise<{ width: number; height: number }>((resolve, reject) => {
        const image = new Image();
        image.src = url;
        image.onload = () => {
            resolve({
                width: image.width,
                height: image.height,
            });
        };
        image.onerror = () => {
            reject(new Error("Failed to load image"));
        };
    });
};

const zoomImage = (e: any, setZoom: (zoom: number) => void) => {
    const stage = e.target.getStage();
    if (!stage) return;

    if (e.evt.ctrlKey || e.evt.metaKey) {
        e.evt.preventDefault();
        const scaleBy = 1.05;
        const oldScale = stage.scaleX();
        
        const pointer = stage.getPointerPosition();
        if (!pointer) return;

        const mousePointTo = {
            x: (pointer.x - stage.x()) / oldScale,
            y: (pointer.y - stage.y()) / oldScale,
        };
        
        let newScale =
            e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
        newScale = Math.max(1, Math.min(newScale, 15)); // adjust min and max scale limits
        
        setZoom(newScale);
        
        stage.scale({ x: newScale, y: newScale });

        const newPos = {
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale,
        };

        stage.position(newPos);
        stage.batchDraw();
    } else {
        e.evt.preventDefault();
        const moveBy = 25;
        const currentPos = stage.position();

        if (e.evt.shiftKey) {
            const newX = currentPos.x + (e.evt.deltaY > 0 ? -moveBy : moveBy);
            stage.position({
                x: newX,
                y: currentPos.y
            });
        } else {
            // Vertical scroll
            const newY = currentPos.y + (e.evt.deltaY > 0 ? -moveBy : moveBy);
            stage.position({
                x: currentPos.x,
                y: newY
            });
        }
        stage.batchDraw();
    }
};

export { loadImage, zoomImage };