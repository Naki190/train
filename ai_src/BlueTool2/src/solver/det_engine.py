import sys
import math
from typing import Iterable
import contextlib
import cv2
import numpy as np
import torchvision.transforms.functional as F

import torch
import torch.amp
from torch.cuda.amp.grad_scaler import GradScaler
import os
from ..optim import ModelEMA, Warmup
from ..data import CocoEvaluator
from ..misc import MetricLogger, SmoothedValue
import torchvision.ops
import random


def train_one_epoch(
    model: torch.nn.Module,
    criterion: torch.nn.Module,
    data_loader: Iterable,
    optimizer: torch.optim.Optimizer,
    device: torch.device,
    epoch: int,
    max_norm: float = 0,
    **kwargs,
):
    model.train()
    criterion.train()
    metric_logger = MetricLogger(delimiter="  ")
    metric_logger.add_meter("lr", SmoothedValue(window_size=1, fmt="{value:.6f}"))
    ema: ModelEMA = kwargs.get("ema", None)
    scaler: GradScaler = kwargs.get("scaler", None)
    lr_warmup_scheduler: Warmup = kwargs.get("lr_warmup_scheduler", None)

    first_batch = True
    for i, (samples, targets) in enumerate(data_loader):
        with kwargs["status"]["stop_training"].get_lock():
            if kwargs["status"]["stop_training"].value:
                break

        samples = samples.to(device)
        targets = [{k: v.to(device) for k, v in t.items()} for t in targets]
        global_step = epoch * len(data_loader) + i
        metas = dict(epoch=epoch, step=i, global_step=global_step)
        if scaler is not None:
            with torch.autocast(device_type=str(device), cache_enabled=True):
                outputs = model(samples, targets=targets)
            with torch.autocast(device_type=str(device), enabled=False):
                loss_dict = criterion(outputs, targets, **metas)
            loss = sum(loss_dict.values())
            scaler.scale(loss).backward()
            if max_norm > 0:
                scaler.unscale_(optimizer)
                torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm)
            scaler.step(optimizer)
            scaler.update()
            optimizer.zero_grad()
        else:
            outputs = model(samples, targets=targets)
            loss_dict = criterion(outputs, targets, **metas)

            loss: torch.Tensor = sum(loss_dict.values())
            optimizer.zero_grad()
            loss.backward()
            if max_norm > 0:
                torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm)

            optimizer.step()

        if ema is not None:
            ema.update(model)
        if lr_warmup_scheduler is not None:
            lr_warmup_scheduler.step()
        loss_value = sum(loss_dict.values())
        if not math.isfinite(loss_value):
            print("Loss is {}, stopping training".format(loss_value))
            sys.exit(1)
        metric_logger.update(loss=loss_value, **loss_dict)
        metric_logger.update(lr=optimizer.param_groups[0]["lr"])
    return {k: meter.global_avg for k, meter in metric_logger.meters.items()}


@contextlib.contextmanager
def suppress_output():
    with open(os.devnull, "w") as devnull:
        old_stdout = sys.stdout
        sys.stdout = devnull
        try:
            yield
        finally:
            sys.stdout = old_stdout


def convert_to_image(input):
    img = input.cpu()
    img = F.to_pil_image(img)
    img = np.array(img)
    img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)
    return img


@torch.no_grad()
def evaluate(
    model: torch.nn.Module,
    criterion: torch.nn.Module,
    postprocessor,
    data_loader,
    coco_evaluator: CocoEvaluator,
    device,
    **kwargs,  # Add kwargs parameter
):
    model.eval()
    criterion.eval()
    coco_evaluator.cleanup()

    sample_images_dir = kwargs.get("sample_images_dir")
    epoch = kwargs.get("epoch", 0)

    def save_sample_images(sample_list, result_list, targets_list, epoch):
        data_dir = os.path.join(sample_images_dir, f"epoch_{epoch}")
        os.makedirs(data_dir, exist_ok=True)

        for i in range(len(sample_list)):
            img = convert_to_image(sample_list[i])
            boxes = result_list[i]["boxes"]
            scores = result_list[i]["scores"]
            labels = result_list[i]["labels"]
            keep = torchvision.ops.nms(boxes, scores, iou_threshold=0.5)
            boxes = boxes[keep]
            scores = scores[keep]
            labels = labels[keep]

            for box, score, label in zip(boxes, scores, labels):
                if score > 0.5:
                    x1, y1, x2, y2 = box.cpu().numpy()
                    x1, y1, x2, y2 = map(int, [x1, y1, x2, y2])

                    cv2.rectangle(img, (x1, y1), (x2, y2), (255, 255, 255), 4)
                    cv2.rectangle(img, (x1, y1), (x2, y2), (0, 255, 0), 2)

                    cv2.putText(
                        img,
                        f"Class {int(label)}: {float(score):.2f}",
                        (x2 - 50, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.5,
                        (0, 255, 0),
                        2,
                    )

                target_boxes = targets_list[i]["boxes"].cpu().numpy()
                target_labels = targets_list[i]["labels"].cpu().numpy()
                for box, label in zip(target_boxes, target_labels):
                    x1, y1, x2, y2 = map(int, box)
                    cv2.rectangle(img, (x1, y1), (x2, y2), (0, 0, 255), 2)
                    cv2.putText(
                        img,
                        f"GT Class {int(label)}",
                        (x1 + 5, y2 - 15),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.5,
                        (0, 0, 255),
                        2,
                    )

            height, width = img.shape[:2]
            img = cv2.resize(img, (int(width * 640 / height), 640))
            cv2.imwrite(os.path.join(data_dir, f"val_epoch_{epoch}_{i}.jpg"), img)

    sample_list = []
    result_list = []
    targets_list = []

    for samples, targets in data_loader:

        samples = samples.to(device)
        targets = [{k: v.to(device) for k, v in t.items()} for t in targets]
        outputs = model(samples)

        orig_target_sizes = torch.stack([t["orig_size"] for t in targets], dim=0)
        results = postprocessor(outputs, orig_target_sizes)

        if sample_images_dir is not None and epoch % 5 == 0 and len(sample_list) < 15:
            orig_sample_sizes = torch.stack(
                [torch.tensor([s.shape[1], s.shape[2]]) for s in samples], dim=0
            ).to(device)
            sample_results = postprocessor(outputs, orig_sample_sizes)
            for i in range(len(results)):
                if len(sample_list) < 15:
                    sample_list.append(samples[i])
                    result_list.append(sample_results[i])
                    targets_list.append({k: v.cpu() for k, v in targets[i].items()})
                else:
                    break

        res = {
            target["image_id"].item(): output
            for target, output in zip(targets, results)
        }
        if coco_evaluator is not None:
            coco_evaluator.update(res)

    if sample_images_dir is not None and epoch % 5 == 0:
        save_sample_images(sample_list, result_list, targets_list, epoch)
    if coco_evaluator is not None:
        try:
            with suppress_output():
                coco_evaluator.synchronize_between_processes()
                coco_evaluator.accumulate()
                coco_evaluator.summarize()
        except Exception as e:
            print(f"Warning: Error during evaluation accumulation: {e}")
    stats = {}
    stats["coco_eval_bbox"] = coco_evaluator.coco_eval["bbox"].stats
    if not isinstance(stats["coco_eval_bbox"], list):
        stats["coco_eval_bbox"] = stats["coco_eval_bbox"].tolist()
    return stats, coco_evaluator
