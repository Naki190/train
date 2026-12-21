import json
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from pycocotools.coco import COCO
from PIL import Image   
import numpy as np
import os
import cv2
# Load the COCO annotations file
annotation_path = 'data/BlueToolTrainLogs/TestBlueTest412112/train_val_annotation.json'
image_dir ="./"
coco = COCO(annotation_path)

# Get the first image id
first_image_id = coco.getImgIds()[2]

# Load the image details
image_info = coco.loadImgs(first_image_id)[0]
image_path = os.path.join(image_dir, image_info['file_name'])

# Open the image
image = cv2.imread(image_path)

# Load annotations for the first image
annotation_ids = coco.getAnnIds(imgIds=first_image_id)
print(annotation_ids)
annotations = coco.loadAnns(annotation_ids)

# Draw each annotation
for ann in annotations:
    bbox = ann['bbox']  # [x, y, width, height]
    cv2.rectangle(image, (bbox[0], bbox[1]), (bbox[0] + bbox[2], bbox[1] + bbox[3]), (0, 0, 255), 2)
    cv2.putText(image, str(ann['category_id']), (bbox[0], bbox[1]), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 2)
    

cv2.imwrite('output.png', image)