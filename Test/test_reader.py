from ai_src.ReaderTool.predict import ReaderToolPredictor
import cv2

if __name__ == "__main__":
    text_detection_model_path = "./weights/text_detection.onnx"
    direction_classification_model_path = "./weights/text_direction.onnx"
    text_recognition_model_path = "./weights/text_recognition.onnx"

    predictor = ReaderToolPredictor(
        text_detection_model_path,
        direction_classification_model_path,
        text_recognition_model_path,
    )

    image = cv2.imread("./data/test.png")
    results, confidences, points = predictor.predict(image)
    print(results)
    image = predictor.draw_result(image, results, points)
    cv2.imwrite("./result.jpg", image)
