import glob
import os


def get_image_paths(data_dir):
    image_paths = []
    for ext in ["jpg", "jpeg", "png", "JPG", "JPEG", "PNG"]:
        image_paths.extend(glob.glob(os.path.join(data_dir, f"*.{ext}")))
    return image_paths
