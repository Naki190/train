from ai_src.QRTool import QRToolPredictor
import cv2

if __name__ == "__main__":
    predictor = QRToolPredictor()
    image = cv2.imread("./data/qr.png")
    result_text, image = predictor.demo_image(image)
    cv2.imwrite("./result.jpg", image)
    print(result_text)
