import { RedTool } from "../store/redtool-store";
import { v4 as uuidv4 } from "uuid";
const findClosestSegmentIndex = (
    points: { x: number; y: number }[],
    newPoint: { x: number; y: number }
): number => {
    let closestIndex = -1;
    let minDistance = Infinity;
    for (let i = 0; i < points.length; i++) {
        let pointA, pointB;
        if (i < points.length - 1) {
            pointA = points[i];
            pointB = points[i + 1];
        } else {
            pointA = points[i];
            pointB = points[0];
        }
        const distance = distanceFromPointToSegment(newPoint, pointA, pointB);
        if (distance < minDistance) {
            minDistance = distance;
            closestIndex = i;
        }
    }
    return closestIndex;
};

// Calculate the distance from a point to a segment
const distanceFromPointToSegment = (
    point: { x: number; y: number },
    segmentStart: { x: number; y: number },
    segmentEnd: { x: number; y: number }
): number => {
    const A = point.x - segmentStart.x;
    const B = point.y - segmentStart.y;
    const C = segmentEnd.x - segmentStart.x;
    const D = segmentEnd.y - segmentStart.y;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    const param = lenSq !== 0 ? dot / lenSq : -1;

    let nearestX, nearestY;

    if (param < 0) {
        nearestX = segmentStart.x;
        nearestY = segmentStart.y;
    } else if (param > 1) {
        nearestX = segmentEnd.x;
        nearestY = segmentEnd.y;
    } else {
        nearestX = segmentStart.x + param * C;
        nearestY = segmentStart.y + param * D;
    }

    const dx = point.x - nearestX;
    const dy = point.y - nearestY;
    return Math.sqrt(dx * dx + dy * dy);
};

const isPointInsideRedTool = (
    point: { x: number; y: number },
    polygon: { x: number; y: number }[],
    margin: number
) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x,
            yi = polygon[i].y;
        const xj = polygon[j].x,
            yj = polygon[j].y;
        const intersect =
            yi - margin > point.y !== yj - margin > point.y &&
            point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;

        if (intersect) {
            inside = inside;
        }
        const distanceToEdge = pointToLineDistance(
            point,
            { x: xi, y: yi },
            { x: xj, y: yj }
        );
        if (distanceToEdge <= margin) return true; // Nếu trong phạm vi mở rộng, trả về true
    }
    return inside;
};

// Hàm tính khoảng cách từ điểm đến đoạn thẳng
const pointToLineDistance = (
    point: { x: number; y: number },
    start: { x: number; y: number },
    end: { x: number; y: number }
) => {
    const a = point.x - start.x;
    const b = point.y - start.y;
    const c = end.x - start.x;
    const d = end.y - start.y;

    const dot = a * c + b * d;
    const lenSq = c * c + d * d;
    const param = lenSq !== 0 ? dot / lenSq : -1;

    let xx, yy;

    if (param < 0) {
        xx = start.x;
        yy = start.y;
    } else if (param > 1) {
        xx = end.x;
        yy = end.y;
    } else {
        xx = start.x + param * c;
        yy = start.y + param * d;
    }

    const dx = point.x - xx;
    const dy = point.y - yy;
    return Math.sqrt(dx * dx + dy * dy);
};

const closestPointOnLine = (
    point: { x: number; y: number },
    start: { x: number; y: number },
    end: { x: number; y: number }
): { x: number; y: number } => {
    const a = point.x - start.x;
    const b = point.y - start.y;
    const c = end.x - start.x;
    const d = end.y - start.y;

    const dot = a * c + b * d;
    const lenSq = c * c + d * d;
    const param = lenSq !== 0 ? dot / lenSq : -1;

    if (param < 0) {
        return start;
    } else if (param > 1) {
        return end;
    } else {
        return {
            x: start.x + param * c,
            y: start.y + param * d,
        };
    }
};
// Generate random color and check not exist in array
const randomColor = (colors: string[]) => {
    let color;
    do {
        color = "#" + Math.floor(Math.random() * 16777215).toString(16);
    } while (colors.includes(color));
    return color;
};

const getListSelectedRedTool = (
    redtools: RedTool[],
    selectedRedTools: Set<number>
) => {
    return redtools.reduce<RedTool[]>((acc, polygon, index) => {
        if (selectedRedTools.has(index)) {
            acc.push(polygon);
        }
        return acc;
    }, []);
};

const getGroupPosition = (
    polygonIndex: number,
    e: any,
    redtools: RedTool[],
    imageProps: { x: number; y: number; width: number; height: number }
) => {
    const currentRedTool = redtools[polygonIndex];
    const newX = e.target.x();
    const newY = e.target.y();
    const newPositions = currentRedTool.points.map((point) => ({
        x: point.x + newX,
        y: point.y + newY,
    }));
    const stage = e.target.getStage();
    if (!stage) return;

    // Check if any point would exceed boundaries
    const wouldExceedBounds = newPositions.some(
        (pos) =>
            pos.x < imageProps.x ||
            pos.x > imageProps.width + imageProps.x ||
            pos.y < imageProps.y ||
            pos.y > imageProps.height + imageProps.y
    );

    if (wouldExceedBounds) {
        const currentMinX = Math.min(...currentRedTool.points.map((p) => p.x));
        const currentMaxX = Math.max(...currentRedTool.points.map((p) => p.x));
        const currentMinY = Math.min(...currentRedTool.points.map((p) => p.y));
        const currentMaxY = Math.max(...currentRedTool.points.map((p) => p.y));
        if (newX + currentMinX < imageProps.x) {
            e.target.x(imageProps.x - currentMinX);
        } else if (newX + currentMaxX > imageProps.width + imageProps.x) {
            e.target.x(imageProps.width + imageProps.x - currentMaxX);
        }

        if (newY + currentMinY < imageProps.y) {
            e.target.y(imageProps.y - currentMinY);
        } else if (newY + currentMaxY > imageProps.height + imageProps.y) {
            e.target.y(imageProps.height + imageProps.y - currentMaxY);
        }
    }
};
const updateRedToolPosition = (
    e: any,
    polygonIndex: number,
    redtools: RedTool[],
    originalRedTools: RedTool[],
    imageProps: { x: number; y: number; width: number; height: number },
    imageSize: { width: number; height: number },
    setOriginalRedTools: (originalRedTools: RedTool[]) => void,
    setSelectedRedToolIndex: (selectedRedToolIndex: number | null) => void,
    setRedTools: (redtools: RedTool[]) => void,
    addToHistory: (
        redtools: RedTool[],
        originalRedTools: RedTool[],
        action: string
    ) => void,
    setEditMode: (editMode: boolean) => void,
    scaledToOriginal: (
        x: number,
        y: number,
        imageProps: { x: number; y: number; width: number; height: number },
        imageSize: { width: number; height: number }
    ) => { x: number; y: number }
) => {
    const x = e.target.x();
    const y = e.target.y();
    e.target.position({ x: 0, y: 0 });
    const newId = uuidv4();
    const updatedRedTools = redtools.map((polygon, index) => {
        if (index === polygonIndex) {
            const newPoints = polygon.points.map((point) => ({
                x: point.x + x,
                y: point.y + y,
            }));
            return { ...polygon, points: newPoints, id: newId };
        }
        return polygon;
    });

    const updatedRedToolsWithOriginal = originalRedTools.map(
        (polygon, index) => {
            if (index === polygonIndex) {
                const newPoints = updatedRedTools[index].points.map(
                    (point) => ({
                        x: scaledToOriginal(
                            point.x,
                            point.y,
                            imageProps,
                            imageSize
                        ).x,
                        y: scaledToOriginal(
                            point.x,
                            point.y,
                            imageProps,
                            imageSize
                        ).y,
                    })
                );
                return { ...polygon, points: newPoints, id: newId };
            }
            return polygon;
        }
    );
    setOriginalRedTools(updatedRedToolsWithOriginal);
    setSelectedRedToolIndex(polygonIndex);
    setRedTools(updatedRedTools);
    addToHistory(updatedRedTools, updatedRedToolsWithOriginal, "move_polygon");
    setEditMode(false);
};

export {
    findClosestSegmentIndex,
    distanceFromPointToSegment,
    closestPointOnLine,
    isPointInsideRedTool,
    pointToLineDistance,
    randomColor,
    getListSelectedRedTool,
    getGroupPosition,
    updateRedToolPosition,
};
