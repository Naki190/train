import cv2
import numpy as np

class_names = ["rectangle", "corner"]


def mask_to_polygons(mask, min_area_ratio=2):
    height, width = mask.shape
    mask_area = height * width
    min_area = mask_area * min_area_ratio / 100
    polygons = []
    for class_id in range(1, len(class_names) + 1):
        binary_mask = (mask == class_id).astype(np.uint8)
        # convert to rgb (0,255)
        binary_mask_rgb = np.expand_dims(binary_mask, axis=-1) * 255
        binary_mask_rgb = cv2.cvtColor(binary_mask_rgb, cv2.COLOR_GRAY2BGR)
        cv2.imwrite(f"binary_mask_{class_id}.png", binary_mask_rgb)
        contours, _ = cv2.findContours(
            binary_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        for contour in contours:
                polygon = contour.reshape(-1, 2).tolist()
                area = cv2.contourArea(contour)
                rect = cv2.minAreaRect(contour)
                p1, p2, p3, p4 = cv2.boxPoints(rect)
                x1 = min(p1[0], p2[0], p3[0], p4[0])
                y1 = min(p1[1], p2[1], p3[1], p4[1])
                x2 = max(p1[0], p2[0], p3[0], p4[0])
                y2 = max(p1[1], p2[1], p3[1], p4[1])
                x1 = max(x1, 0)
                y1 = max(y1, 0)
                x2 = min(x2, width - 1)
                y2 = min(y2, height - 1)
                if len(polygon) >= 3 and area >= min_area:
                    polygons.append(
                        {
                            "class_name": class_names[class_id - 1],
                            "polygon": polygon,
                            "area": int(area / mask_area * 100),
                            "box": [int(x1), int(y1), int(x2), int(y2)],
                        }
                )
    return polygons


def polygon_to_mask(polygons, image_shape):
    mask = np.zeros(image_shape, dtype=np.uint8)
    for poly_data in polygons:
        class_name = poly_data["class_name"]
        polygon = poly_data["polygon"]
        class_id = [k for k, v in enumerate(class_names) if v == class_name][0]
        cv2.fillPoly(mask, [np.array(polygon, dtype=np.int32)], class_id)
    return mask


def draw_polygons(image, polygons, alpha=0.5):
    overlay = image.copy()
    colors = [
        (0, 0, 0),
        (255, 0, 0),
        (0, 255, 0),
        (0, 0, 255),
        (255, 255, 0),
        (255, 0, 255),
        (0, 255, 255),
        (128, 0, 0),
        (0, 128, 0),
        (0, 0, 128),
    ]

    for poly_data in polygons:
        class_name = poly_data["class_name"]
        polygon = poly_data["polygon"]
        box = poly_data["box"]
        area = poly_data["area"]
        class_id = [k for k, v in enumerate(class_names) if v == class_name][0]
        color = colors[class_id]
        cv2.fillPoly(overlay, [np.array(polygon, dtype=np.int32)], color)
        cv2.polylines(overlay, [np.array(polygon, dtype=np.int32)], True, color, 2)
        cv2.rectangle(overlay, (box[0], box[1]), (box[2], box[3]), color, 2)
        text = f"{class_name}: {area}%"
        cv2.putText(overlay, text, (box[0], box[1] - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)

    output = cv2.addWeighted(overlay, alpha, image, 1 - alpha, 0)
    return output


image = cv2.imread("image_test/test_red.jpeg")
mask = cv2.imread("image_test/mask.png", cv2.IMREAD_GRAYSCALE)
polygons = mask_to_polygons(mask)
mask = polygon_to_mask(polygons, mask.shape)
vis = draw_polygons(image, polygons)
cv2.imwrite("visualization.png", vis)
