import json
import cv2
from core.main_process import MainProcess
from src.workflow_processor import WorkflowProcessor

if __name__ == "__main__":
    main_process = MainProcess()

    workflow_data = json.load(open("data/workflow/reader.json"))
    pipeline = WorkflowProcessor(workflow_data, main_process.get_tool_id_to_path())
    print(pipeline.check_register_dataset())
    
    status = pipeline.init_nodes()
    print(status)
    image = cv2.imread("image_test/test_red.jpeg")
    result, status, message, params = pipeline.predict_pipeline(image)
    print(message)
    cv2.imwrite("result.png", result["image"])  
    # print(result["image"].shape)
    # cv2.imwrite("result.png", result["image"])
    # print(result, "message", message, status)
    # # image = cv2.imread("test.jpg")
    # # contour_output = result["contour_output"]
    # # for contour in contour_output:
    # #     cv2.polylines(image, [np.array(contour)], True, (0, 0, 255), 2)

    # # cv2.imshow("result", image)
    # # cv2.imshow("original", original_image)
    # # cv2.waitKey(0)
    # # cv2.destroyAllWindows()
