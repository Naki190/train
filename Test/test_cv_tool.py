from CVTool import (
    CropTool,
    ResizeTool,
    RotateTool,
    FlipTool,
    BlurTool,
    FindContourTool,
    ColorMaskerTool,
    ThresholdTool,
    GrayScaleTool,
)
import cv2


nodes = {}
node_types = {
    "processor.Blur": BlurTool,
    "processor.Grayscale": GrayScaleTool,
    "processor.Threshold": ThresholdTool,
    "processor.Rotate": RotateTool,
    "processor.Crop": CropTool,
    "processor.Resize": ResizeTool,
    "processor.Flip": FlipTool,
    "processor.FindContour": FindContourTool,
    "processor.ColorMasker": ColorMaskerTool,
}


def load_node(node_params):
    node_id = node_params["id"]
    node_type = node_params["type"]
    node_attributes = node_params["attributes"]
    node = node_types[node_type](node_attributes)
    nodes[node_id] = node


image = cv2.imread("Test/test.png")
threshold_params = {
    "name": "Threshold",
    "position": {"x": 530, "y": 50},
    "properties/load_thresh_value": 200,
    "properties/load_max_value": 255,
    "properties/load_thresh_type": "THRESH_TOZERO",
}
threshold_tool = ThresholdTool()
load_success = threshold_tool.load_properties(threshold_params)
if not load_success:
    print("load properties failed")
result = threshold_tool.process_image({"image": image})


cv2.imshow("result", result["mask"])
cv2.waitKey(0)
cv2.destroyAllWindows()
