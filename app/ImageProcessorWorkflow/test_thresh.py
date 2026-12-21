import cv2
import numpy as np

# Load an image in grayscale
image = cv2.imread('test.png', cv2.IMREAD_GRAYSCALE)

# Create a window to display the results
cv2.namedWindow('Threshold Test')

# Initialize threshold values
thresh_value = 127
max_value = 255
thresh_type = 0  # THRESH_BINARY by default

# Callback functions for trackbar (they do nothing but are needed by createTrackbar)
def on_thresh_type(val):
    global thresh_type
    thresh_type = val

def on_thresh_value(val):
    global thresh_value
    thresh_value = val

# Create trackbars for threshold type, threshold value, and max value
cv2.createTrackbar('Threshold Type', 'Threshold Test', 0, 4, on_thresh_type)
cv2.createTrackbar('Threshold Value', 'Threshold Test', thresh_value, 255, on_thresh_value)

# Map trackbar positions to OpenCV threshold types
thresh_type_map = {
    0: cv2.THRESH_BINARY,
    1: cv2.THRESH_BINARY_INV,
    2: cv2.THRESH_TRUNC,
    3: cv2.THRESH_TOZERO,
    4: cv2.THRESH_TOZERO_INV
}

while True:
    # Apply the threshold
    _, mask = cv2.threshold(image, thresh_value, max_value, thresh_type_map[thresh_type])

    # Display the thresholded image
    cv2.imshow('Threshold Test', mask)
    print(mask.shape)

    # Exit on 'ESC' key
    if cv2.waitKey(1) & 0xFF == 27:
        break

# Clean up
cv2.destroyAllWindows()
