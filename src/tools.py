import base64
import cv2
import numpy as np
import os
import ast
from typing import Tuple, List, Dict, Optional, Union
import psutil
import signal

colors = [
    "#000000",
    "#FF0000",
    "#00FF00",
    "#0000FF",
    "#FFFF00",
    "#00FFFF",
    "#FF00FF",
]


def get_image_size(image_path: str) -> Tuple[int, int]:
    image = cv2.imread(image_path)
    return image.shape[:2]


def base64_to_image(base64_string: str) -> np.ndarray:
    if "," in base64_string:
        base64_string = base64_string.split(",")[1]
    imgdata = base64.b64decode(base64_string)
    return cv2.imdecode(np.frombuffer(imgdata, np.uint8), cv2.IMREAD_COLOR)


def decode_gray_from_base64(base64_string: str) -> np.ndarray:
    if "," in base64_string:
        base64_string = base64_string.split(",")[1]
    img_encoded = base64.b64decode(base64_string)
    return cv2.imdecode(np.frombuffer(img_encoded, np.uint8), cv2.IMREAD_GRAYSCALE)


def image_to_base64(image: np.ndarray) -> str:
    _, img_encoded = cv2.imencode(".png", image)
    return base64.b64encode(img_encoded).decode("utf-8")


def get_suitable_font_scale_and_thickness(
    text: str,
    img_width: int,
    img_height: int,
    desired_size: Tuple[float, float] = (0.1, 0.05),
    font: int = cv2.FONT_HERSHEY_SIMPLEX,
) -> Tuple[float, int]:
    target_width = img_width * desired_size[0]
    target_height = img_height * desired_size[1]
    text_size = cv2.getTextSize(text, font, 1.0, thickness=1)[0]
    font_scale = min(target_width / text_size[0], target_height / text_size[1])
    thickness = max(1, int(font_scale * 2))
    return font_scale, thickness


def get_images_from_folder(folder_data: str) -> List[str]:
    image_extensions = {".png", ".jpg", ".jpeg", ".bmp", ".gif"}
    return [
        os.path.join(root, file)
        for root, _, files in os.walk(folder_data)
        for file in files
        if os.path.splitext(file)[1].lower() in image_extensions
    ]


def get_child_folders(folder_data: str, is_check_file: bool = False) -> List[str]:
    list_dirs = [
        d
        for d in os.listdir(folder_data)
        if os.path.isdir(os.path.join(folder_data, d))
    ]
    all_dirs = os.listdir(folder_data)
    if is_check_file:
        if len(all_dirs) != len(list_dirs):
            return None
    return list_dirs


def draw_green_tool_result(image: np.ndarray, output: Dict) -> np.ndarray:
    output = output["green_output"]
    result_text = f"class: {output['class_name']} score: {output['score']}"

    image = cv2.resize(image, (320, 320))
    white_padding = np.full((50, 320, 3), (255, 255, 255), dtype=np.uint8)
    padded_image = np.vstack((white_padding, image))

    font = cv2.FONT_HERSHEY_SIMPLEX
    text_size = cv2.getTextSize(result_text, font, 0.6, 2)[0]
    text_pos = ((320 - text_size[0]) // 2, (50 + text_size[1]) // 2)

    cv2.putText(padded_image, result_text, text_pos, font, 0.6, (0, 0, 255), 2)
    return padded_image


def draw_blue_tool_result(image: np.ndarray, data: Dict) -> np.ndarray:
    output = data["blue_output"]
    h, w = image.shape[:2]
    image = cv2.resize(image, (320, 320))
    ratio_h, ratio_w = 320 / h, 320 / w

    for res in output:
        if not res:
            continue
        box = res["box"]
        label = f"{res['class_name']}: {res['score']}"

        p1 = (int(box[0] * ratio_w), int(box[1] * ratio_h))
        p2 = (int(box[2] * ratio_w), int(box[3] * ratio_h))
        cv2.rectangle(image, p1, p2, (0, 0, 255), 2)
        cv2.putText(image, label, p1, cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 0, 0), 2)

    return image


def draw_polygons(image, polygons, alpha=0.5):
    overlay = image.copy()
    colors = [
        (255, 0, 0),
        (0, 255, 0),
        (0, 0, 255),
        (255, 255, 0),
        (255, 0, 255),
        (0, 255, 255),
        (128, 0, 0),
        (0, 128, 0),
        (0, 0, 128),
    ]
    class_names = sorted(set([poly_data["class_name"] for poly_data in polygons]))
    height, width = image.shape[:2]
    for poly_data in polygons:
        class_name = poly_data["class_name"]
        polygon = poly_data["polygon"]
        box = poly_data["box"]
        area = poly_data["area"]
        class_id = [k for k, v in enumerate(class_names) if v == class_name][0]
        color = colors[class_id]
        cv2.fillPoly(overlay, [np.array(polygon, dtype=np.int32)], color)
        cv2.polylines(overlay, [np.array(polygon, dtype=np.int32)], True, color, 2)
    output = cv2.addWeighted(overlay, alpha, image, 1 - alpha, 0)
    new_size = (320, 320)
    ratio_h, ratio_w = new_size[0] / height, new_size[1] / width
    output = cv2.resize(output, new_size)
    for poly_data in polygons:
        box = poly_data["box"]
        class_name = poly_data["class_name"]
        area = poly_data["area"]
        class_id = [k for k, v in enumerate(class_names) if v == class_name][0]
        color = colors[class_id]
        x, y, w, h = box
        cv2.rectangle(
            output,
            (int(x * ratio_w), int(y * ratio_h)),
            (int(w * ratio_w), int(h * ratio_h)),
            color,
            1,
        )
        text = f"{class_name}: {area}"
        cv2.putText(
            output,
            text,
            (int(x * ratio_w), int(y * ratio_h) - 10),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.4,
            color,
            1,
        )

    return output


def draw_red_tool_result(image: np.ndarray, data: Dict) -> np.ndarray:
    polygons = data["red_output"]["polygons"]
    class_name = data["red_output"]["class_name"]
    score = data["red_output"]["score"]
    image = draw_polygons(image, polygons)
    image = cv2.putText(
        image,
        f"{class_name}: {score}",
        (10, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.5,
        (0, 0, 255),
        2,
    )
    return image


def draw_seg_tool_result(image: np.ndarray, data: Dict) -> np.ndarray:
    polygons = data["seg_output"]
    image = draw_polygons(image, polygons)
    return image


def draw_reader_tool_result(image: np.ndarray, data: Dict) -> np.ndarray:
    for res in data["reader_output"]:
        points = np.array(res["points"], dtype=np.int32)
        cv2.polylines(image, [points], True, (0, 0, 255), 2)
        x, y, w, h = cv2.boundingRect(points)
        score = int(sum(res["scores"]) / len(res["scores"]))
        label = f"{res['text']}: {score}"

        cv2.putText(
            image,
            label,
            (int(x), int(y - 2)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.4,
            (200, 200, 0),
            1,
            cv2.LINE_AA,
        )
    return image


def draw_qr_tool_result(image: np.ndarray, data: Dict) -> np.ndarray:
    text = data["qr_output"]["text"]
    box = data["qr_output"]["box"]
    cv2.rectangle(image, (box[0], box[1]), (box[2], box[3]), (0, 0, 255), 2)
    cv2.putText(
        image, text, (box[0], box[1]), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 2
    )
    return image


def draw_contour_tool_result(image: np.ndarray, data: Dict) -> np.ndarray:
    polygons = data["contour_output"]
    image = draw_polygons(image, polygons)
    return image


def draw_result_image(
    image: np.ndarray, data: str
) -> Tuple[bool, Union[np.ndarray, str]]:
    data = ast.literal_eval(data)
    tool_type = next(iter(data))

    draw_funcs = {
        "green_output": draw_green_tool_result,
        "blue_output": draw_blue_tool_result,
        "seg_output": draw_seg_tool_result,
        "red_output": draw_red_tool_result,
        "reader_output": draw_reader_tool_result,
        "qr_output": draw_qr_tool_result,
        "contour_output": draw_contour_tool_result,
    }

    if tool_type not in draw_funcs:
        return False, "Tool not found"

    result = draw_funcs[tool_type](image, data)
    result = cv2.resize(result, (320, 320))
    return (False, "image is None") if result is None else (True, result)


def green_filter_output(
    image: np.ndarray, input_filter: Dict, data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    if (
        data["class_name"] == input_filter["class_name"]
        and data["threshold"] <= input_filter["score"]
    ):
        return image, str({"green_output": input_filter}), True
    return None, None, False


def blue_filter_output(
    image: np.ndarray, input_filter: List[Dict], data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    padding = data.get("padding", 0)
    h, w = image.shape[:2]
    output_dets = (
        det
        for det in input_filter
        if det["class_name"] == data["class_name"] and det["score"] >= data["threshold"]
    )
    output_dets = sorted(output_dets, key=lambda x: (x["box"][1], x["box"][0]))
    num_objects = data["num_objects"]
    object_index = data["object_index"] - 1

    if len(output_dets) == num_objects:
        if num_objects == 0:
            return image, str({"blue_output": []}), True
        if object_index < 0 or object_index >= len(output_dets):
            return None, None, False
        box = output_dets[object_index]["box"]
        x1, y1, x2, y2 = box
        x1 = max(x1 - padding, 0)
        y1 = max(y1 - padding, 0)
        x2 = min(x2 + padding, w)
        y2 = min(y2 + padding, h)
        cropped = image[y1:y2, x1:x2]
        return cropped, str({"blue_output": [output_dets[object_index]]}), True
    else:
        return None, None, False


def check_text_and_regex(text: str, pattern: str) -> bool:
    return len(pattern) == len(text) and all(
        t == p or p == "*" for t, p in zip(text, pattern)
    )


def red_filter_output(
    image: Optional[np.ndarray], input_filter: Dict, data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    if image is None:
        return None, None, False

    if (
        data["threshold"] <= input_filter["score"]
        and input_filter["class_name"] == "OK"
    ):
        return image, str({"red_output": input_filter}), True
    return None, None, False


def seg_filter_output(
    image: Optional[np.ndarray], input_filter: Dict, data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    if image is None:
        return None, None, False

    output_filter = [
        res
        for res in input_filter
        if res["class_name"] == data["class_name"] and res["area"] >= data["min_area"]
    ]

    num_objects = data["num_objects"]
    if len(output_filter) != num_objects:
        return None, None, False

    if num_objects == 0:
        return image, str({"red_output": []}), True

    object_index = data["object_index"] - 1
    if not (0 <= object_index < len(output_filter)):
        return None, None, False

    output_filter.sort(key=lambda x: (x["box"][1], x["box"][0]))
    result = output_filter[object_index]

    padding = data.get("padding", 0)
    h_image, w_image = image.shape[:2]

    points = np.array(result["polygon"], dtype=np.int32)
    mask = np.zeros(image.shape[:2], dtype=np.uint8)
    cv2.fillPoly(mask, [points], 255)

    x, y, w, h = cv2.boundingRect(points)
    x1 = max(x - padding, 0)
    y1 = max(y - padding, 0)
    x2 = min(x + w + padding, w_image)
    y2 = min(y + h + padding, h_image)

    cropped_img = image[y1:y2, x1:x2]
    cropped_mask = mask[y1:y2, x1:x2]
    cropped = cv2.bitwise_and(cropped_img, cropped_img, mask=cropped_mask)
    return cropped, str({"seg_output": [result]}), True


def reader_filter_output(
    image: np.ndarray, input_filter: List[Dict], data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    if data["text_index"] <= 0:
        return None, None, False
    char_threshold = data["char_threshold"]
    text_regex = data["textmatching"]
    output_filter = []

    for res in input_filter:
        filtered_chars = [
            (char, score)
            for char, score in zip(res["text"], res["scores"])
            if score >= char_threshold
        ]
        if not filtered_chars:
            continue

        text, scores = zip(*filtered_chars)
        text = "".join(text)
        avg_score = int(sum(scores) / len(scores))

        if avg_score >= data["text_threshold"]:
            output_filter.append(
                {"text": text, "scores": scores, "points": res["points"]}
            )
    if len(output_filter) >= data["text_index"]:
        result = output_filter[data["text_index"] - 1]
        points = np.array(result["points"], dtype=np.int32)
        x, y, w, h = cv2.boundingRect(points)

        if text_regex is None or check_text_and_regex(result["text"], text_regex):
            status = True
        else:
            status = False
        return (image[y : y + h, x : x + w], str({"reader_output": [result]}), status)

    return None, None, False


def contour_filter_output(
    image: Optional[np.ndarray], input_filter: List[Dict], data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    if image is None:
        return None, None, False

    min_area = data["min_area"]
    num_objects = data["num_objects"]
    object_index = data["object_index"] - 1
    output_filter = []
    for res in input_filter:
        if res["area"] >= min_area:
            output_filter.append(res)
    if len(output_filter) == num_objects:
        if object_index < 0 or object_index >= len(output_filter):
            return None, None, False
        if num_objects == 0:
            return image, str({"contour_output": []}), True
        output_filter = sorted(output_filter, key=lambda x: (x["box"][1], x["box"][0]))
        result = output_filter[object_index]
        points = np.array(result["polygon"], dtype=np.int32)
        mask = np.zeros(image.shape[:2], dtype=np.uint8)
        cv2.fillPoly(mask, [points], 255)
        x, y, w, h = cv2.boundingRect(points)
        cropped_img = image[y : y + h, x : x + w]
        cropped_mask = mask[y : y + h, x : x + w]
        cropped = cv2.bitwise_and(cropped_img, cropped_img, mask=cropped_mask)
        return (
            cropped,
            str({"contour_output": [result]}),
            True,
        )
    else:
        return None, None, False


def filter_output(
    image: np.ndarray, input_filter: str, data: Dict
) -> Tuple[Optional[np.ndarray], Optional[str], bool]:
    input_filter = ast.literal_eval(input_filter)
    tool_type = next(iter(input_filter))

    if image is None:
        return None, None, False

    filter_funcs = {
        "green_output": green_filter_output,
        "blue_output": blue_filter_output,
        "red_output": red_filter_output,
        "seg_output": seg_filter_output,
        "reader_output": reader_filter_output,
        "contour_output": contour_filter_output,
    }

    if tool_type not in filter_funcs:
        return None, None, False

    return filter_funcs[tool_type](image, input_filter[tool_type], data)


def smooth_polygon(polygon, min_area=100.0, epsilon_factor=0.001):
    polygon = np.array(polygon).reshape(-1, 1, 2)
    area = cv2.contourArea(polygon)
    if area < min_area:
        return None
    epsilon = epsilon_factor * cv2.arcLength(polygon, True)
    smoothed_polygon = cv2.approxPolyDP(polygon, epsilon, True)
    return smoothed_polygon.reshape(-1, 2).tolist()


def convert_polygon_to_mask(polygon, image_size):
    mask = np.zeros((image_size[1], image_size[0]), dtype=np.uint8)
    cv2.fillPoly(mask, [np.array(polygon, dtype=np.int32)], 255)
    return mask


def is_process_running(pid):
    try:
        process = psutil.Process(int(pid))
        return process.is_running() and process.status() != psutil.STATUS_ZOMBIE
    except psutil.NoSuchProcess:
        return False


def kill_process(pid):
    if is_process_running(pid):
        os.kill(int(pid), signal.SIGINT)
        os.kill(int(pid), signal.SIGTERM)
        print(f"Process {pid} killed")
    else:
        print(f"Process {pid} not found")
