import numpy as np
from typing import Tuple
import cv2
# from pyzbar.pyzbar import decode as qr_decode


class QRToolPredictor:
    def __init__(self):
        print("QRTool init")
        pass

    def predict(self, image):
        gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        blurred_image = cv2.GaussianBlur(gray_image.copy(), (1, 1), 0)
        qr = qr_decode(blurred_image)
        qrCodeData = ""
        box = []
        if len(qr) > 0:
            qrCodeData = qr[0].data.decode("utf-8")
            box = [
                qr[0].rect.left,
                qr[0].rect.top,
                qr[0].rect.width + qr[0].rect.left,
                qr[0].rect.height + qr[0].rect.top,
            ]
        return qrCodeData, box

    def draw_result(self, image, qrCodeData, box):
        if len(box) > 0:
            cv2.rectangle(image, (box[0], box[1]), (box[2], box[3]), (0, 0, 255), 2)
            cv2.putText(
                image,
                qrCodeData,
                (box[0], box[1]),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                (0, 0, 255),
                2,
            )
        return image

    def demo_image(self, image):
        print("demo_image")
        qrCodeData, box = self.predict(image)
        result_text = ""
        if len(qrCodeData) > 0:
            result_text = qrCodeData
            image = self.draw_result(image, qrCodeData, box)
        return result_text, image

    def predict_image(self, image, data=None):
        print("predict_image")
        qrCodeData, box = self.predict(image)
        output = {"qr_output": None}
        if len(qrCodeData) > 0:
            output["qr_output"] = {"text": qrCodeData, "box": box}
        else:
            return None
        return str(output)

    def close(self):
        pass
