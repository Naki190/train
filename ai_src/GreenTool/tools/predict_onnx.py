from models import get_model
import torch
import os
import cv2
import time
import onnxruntime
import glob

WEIGHT_PATH = (
    "logs/resnet18_up_down-2023-05-14-12:32:10/checkpoints/best_resnet18_up_down.onnx"
)
LABELS = ["1", "0"]

image_size = (224, 224)
input_mean = 127.5
input_std = 127.5


def create_session(model: str) -> onnxruntime.InferenceSession:
    providers = ["CPUExecutionProvider"]
    if torch.cuda.is_available():
        providers.insert(0, "CUDAExecutionProvider")
        print("Using CUDA")
    return onnxruntime.InferenceSession(model, providers=providers)


def create_data(images):
    data = cv2.dnn.blobFromImages(
        images=images,
        scalefactor=1.0 / input_std,
        size=image_size,
        mean=(input_mean, input_mean, input_mean),
        swapRB=True,
    )
    return data


ort_session = create_session(WEIGHT_PATH)


# image = cv2.imread("ng_ok_classification/OK/0_Ngua_449623007.png")
# data = create_data([image])
# result = ort_session.run(None, {"input": data})
# data = create_data([image * 10])
# result = ort_session.run(None, {"input": data})

images = [cv2.imread(path) for path in glob.glob("ng_ok_classification/NG/*")]


# single
t1 = time.time()
for image in images:
    data = create_data([image])
    result = ort_session.run(None, {"input": data})
print("time sequentially:", time.time() - t1)

# batch
batch = 10
t1 = time.time()
for i in range(0, len(images), batch):
    batch_images = images[i : i + batch]
    data = create_data(batch_images)
    result = ort_session.run(None, {"input": data})

t2 = time.time()
print("Time parallel:", t2 - t1)
