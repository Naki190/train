import { Layer, Stage, Image, Line } from "react-konva";
import { useEffect, useState } from "react";
import useImage from "use-image";
import { useMainStore } from "../../store/main-store";
import { useGreenToolStore } from "../../store/greentool-store";
import { useKeyStore } from "../../store/key-store";

interface AnnotationCanvasProps {
    imageUrl: string;
}

const GreenToolTool: React.FC<AnnotationCanvasProps> = ({ imageUrl }) => {
    const { greentools, tagGreenTools, setGreenTools, setStatusGreenTool } = useGreenToolStore();
    const [image] = useImage(imageUrl);
    const { containerSize } = useMainStore();
    const { key } = useKeyStore();
    const [imageProps, setImageProps] = useState<{
        width: number;
        height: number;
        x: number;
        y: number;
    }>({ width: 0, height: 0, x: 0, y: 0 });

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
            setImageProps({ width, height, x, y });
        }

    }, [image, containerSize]);
    
    // const handleWheel = (e: any) => {
    //     // zoomRect(e, setZoom);
    // };
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (key) {
                
                for (let i = 0; i < tagGreenTools.length; i++) {
                    if (e.key === (i + 1).toString()) {
                        setGreenTools([{
                            tag: tagGreenTools[i],
                            key: i,
                        },
                        ]);
                        setStatusGreenTool(true);
                    }
                }
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [
        tagGreenTools,
        greentools,
        setGreenTools,
        key,
    ]);
    return (
        <Stage
            width={containerSize.width}
            height={containerSize.height}
        // onWheel={handleWheel}
        >
            <Layer>
                <Image
                    image={image}
                    x={imageProps.x}
                    y={imageProps.y}
                    width={imageProps.width}
                    height={imageProps.height}
                />
                {
                    greentools.length > 0 && (
                        <Line
                            points={[imageProps.x + 160, imageProps.y,imageProps.x ,imageProps.y + 160]}
                            stroke={`${greentools[0].tag.color}`}
                            strokeWidth={16}
                        />
                    )
                }

            </Layer>
        </Stage>
    );
};

export default GreenToolTool;
