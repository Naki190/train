from core.dataset_manager import dataset_manager
import os
import cv2
import numpy as np

def red_mask_to_polygons(height, width, annotation_data, min_area=0):
    polygons = []
    if len(annotation_data) == 0:
        return polygons
    mask = np.zeros((height, width), dtype=np.uint8)
    if len(annotation_data) > 0:
        for point in annotation_data[0]["data"]["mask"]:
            width = point["width"]
            height = point["height"]
            x = point["x"]
            y = point["y"]
            mask[int(y) : int(y + height), int(x) : int(x + width)] = 1
    binary_mask = (mask == 1).astype(np.uint8)
    contours, _ = cv2.findContours(binary_mask, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    
    for contour in contours:
        polygon = contour.reshape(-1, 2).tolist()
        temp_mask = np.zeros_like(binary_mask)
        cv2.fillPoly(temp_mask, [contour], 1)
        area = cv2.countNonZero(cv2.bitwise_and(temp_mask, binary_mask))
        area_contour = cv2.contourArea(contour)
        x_min = int(np.min(contour[:, :, 0]))
        y_min = int(np.min(contour[:, :, 1]))
        x_max = int(np.max(contour[:, :, 0]))
        y_max = int(np.max(contour[:, :, 1]))
        if len(polygon) >= 3 and area >= min_area and area / area_contour >= 0.8:
            polygons.append(
                {
                    "class_name": "NG",
                    "polygon": polygon,
                    "area": area,
                    "box": [int(x_min), int(y_min), int(x_max), int(y_max)],
                }
            )
    return polygons

# datasets = dataset_manager.get_datasets()

dataset_id = "58132402-36b8-4d5f-af8f-840ef91c4142"
dataset_name = "Front_Second"

dataset = dataset_manager.get_dataset(dataset_id)
annotations, label_maps = dataset_manager.load_annotation_by_dataset_name(
    dataset_name
)
image_path = "1745826641.619059_0.jpg"
for annotation in annotations:
    if os.path.basename(annotation.url_image) == image_path:
        data = annotation.annotation_data
        image_path = annotation.url_image[1:]
        image = cv2.imread(image_path)
        height, width, _ = image.shape
        print(data)
        polygons = red_mask_to_polygons(height, width, data)
        # print("num polygons: ", len(polygons))
        # for polygon in polygons:    
        #     cv2.polylines(image, [np.array(polygon["polygon"])], True, (0, 0, 255), 2)
        # cv2.imwrite("test.jpg", image)
