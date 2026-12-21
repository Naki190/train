import ai_src.SegTool.segmentation_models as smp
import torch
import torch.nn.functional as nnF
import numpy as np
import cv2
import os
import torchvision.transforms.functional as F
import random

from ai_src.mask_utils import prune_old_epoch_dirs


class CustomModel(torch.nn.Module):
    def __init__(
        self,
        arch,
        encoder_name,
        in_channels,
        out_classes,
        training_sample_epoch_path=None,
        **kwargs,
    ):
        super().__init__()
        self.model = smp.create_model(
            arch,
            encoder_name=encoder_name,
            in_channels=in_channels,
            activation=None,
            classes=out_classes,
            **kwargs,
        )
        self.training_sample_epoch_path = training_sample_epoch_path
        params = smp.encoders.get_preprocessing_params(encoder_name)
        self.number_of_classes = out_classes
        self.register_buffer("std", torch.tensor(params["std"]).view(1, 3, 1, 1))
        self.register_buffer("mean", torch.tensor(params["mean"]).view(1, 3, 1, 1))
        self.loss_fn = smp.losses.DiceLoss(smp.losses.MULTICLASS_MODE, from_logits=True)

    def forward(self, image):
        mean = self.mean.to(image.device)
        std = self.std.to(image.device)
        image = (image - mean) / std
        mask = self.model(image)
        return mask

    def compute_loss_and_metrics(self, batch, device):
        if len(batch) == 3:
            image, mask, excl_mask = batch
            excl_mask = excl_mask.to(device)
            valid_mask = (1.0 - excl_mask.float()).clamp(0.0, 1.0)  # (B, H, W)
        else:
            image, mask = batch
            excl_mask = None
            valid_mask = None

        mask = mask.long().to(device)
        logits_mask = self.forward(image.to(device)).contiguous()

        if valid_mask is not None and torch.any(excl_mask > 0):
            # Ignore excluded pixels in both loss and metrics
            masked_gt = mask.clone()
            masked_gt[excl_mask > 0] = 0
            probs = logits_mask.softmax(dim=1) * valid_mask.unsqueeze(1)
            one_hot = (
                nnF.one_hot(masked_gt, num_classes=self.number_of_classes)
                .permute(0, 3, 1, 2)
                .float()
                * valid_mask.unsqueeze(1)
            )
            dims = (0, 2, 3)
            intersection = (probs * one_hot).sum(dim=dims)
            cardinality = (probs + one_hot).sum(dim=dims)
            dice_per_class = (2.0 * intersection + 1e-5) / (cardinality + 1e-5)
            loss = (1.0 - dice_per_class).mean()

            pred_mask = probs.argmax(dim=1)
            pred_mask[excl_mask > 0] = 0
            target_for_metrics = masked_gt
        else:
            loss = self.loss_fn(logits_mask, mask)
            prob_mask = logits_mask.softmax(dim=1)
            pred_mask = prob_mask.argmax(dim=1)
            target_for_metrics = mask

        tp, fp, fn, tn = smp.metrics.get_stats(
            pred_mask,
            target_for_metrics,
            mode="multiclass",
            num_classes=self.number_of_classes,
        )
        return loss, tp, fp, fn, tn

    def train_one_epoch(
        self, epoch, dataloader, optimizer, scheduler, device, stop_training,
        progress_val=None, num_epochs=1,
    ):
        self.train()
        epoch_loss = 0.0
        tp_list, fp_list, fn_list, tn_list = [], [], [], []

        for i, batch in enumerate(dataloader):
            with stop_training.get_lock():
                if stop_training.value:
                    break
            batch = [x.to(device) for x in batch]
            optimizer.zero_grad()
            loss, tp, fp, fn, tn = self.compute_loss_and_metrics(batch, device)
            loss.backward()
            optimizer.step()
            epoch_loss += loss.item()
            tp_list.append(tp)
            fp_list.append(fp)
            fn_list.append(fn)
            tn_list.append(tn)
            if progress_val is not None and len(dataloader) > 0:
                with progress_val.get_lock():
                    progress_val.value = min(0.99, (epoch + (i + 1) / len(dataloader)) / max(1, num_epochs))

        return epoch_loss / len(dataloader), tp_list, fp_list, fn_list, tn_list

    def evaluate(
        self, dataloader, device, wrong_val_image_dir, epoch, is_last_epoch=False
    ):
        self.eval()
        val_loss = 0.0
        tp_list, fp_list, fn_list, tn_list = [], [], [], []
        num_samples = 15
        all_batches = list(dataloader)
        selected_indices = random.sample(
            range(len(all_batches)), min(num_samples, len(all_batches))
        )
        batches = []
        with torch.no_grad():
            for i, batch in enumerate(all_batches):
                batch = [x.to(device) for x in batch]
                loss, tp, fp, fn, tn = self.compute_loss_and_metrics(batch, device)
                val_loss += loss.item()
                tp_list.append(tp)
                fp_list.append(fp)
                fn_list.append(fn)
                tn_list.append(tn)
                if (epoch % 5 == 0 or is_last_epoch) and i in selected_indices:
                    batches.append(batch)

        if epoch % 5 == 0 or is_last_epoch:
            data_dir = os.path.join(wrong_val_image_dir, f"epoch_{epoch}")
            os.makedirs(data_dir, exist_ok=True)
            for idx, batch in enumerate(batches):
                img_tensor = batch[0][0].cpu().clone()
                pil_img = F.to_pil_image(img_tensor)
                img = np.array(pil_img)
                gt = batch[1][0].cpu().numpy()
                with torch.no_grad():
                    pred_mask = self.forward(batch[0].to(device))
                    pred_mask = pred_mask.softmax(dim=1)
                    pred_mask = pred_mask.argmax(dim=1)[0].cpu().numpy()
                if len(batch) == 3:
                    excl = batch[2][0].cpu().numpy()
                    pred_mask[excl > 0] = 0

                gt_overlay = np.zeros_like(img)
                pred_overlay = np.zeros_like(img)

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
                    (128, 128, 0),
                    (128, 0, 128),
                    (0, 128, 128),
                ]

                for c in range(1, self.number_of_classes):
                    color = colors[(c - 1) % len(colors)]
                    gt_overlay[gt == c, :] = color
                    pred_overlay[pred_mask == c, :] = color

                alpha = 0.3
                gt_vis = cv2.addWeighted(img.copy(), 1, gt_overlay, alpha, 0)
                pred_vis = cv2.addWeighted(img.copy(), 1, pred_overlay, alpha, 0)

                cv2.putText(
                    gt_vis,
                    "Ground Truth",
                    (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (255, 255, 255),
                    2,
                )
                cv2.putText(
                    pred_vis,
                    "Prediction",
                    (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (255, 255, 255),
                    2,
                )

                combined = np.hstack([gt_vis, pred_vis])
                height, width = combined.shape[:2]
                combined = cv2.resize(combined, (int(width * 640 / height), 640))
                sample_path = os.path.join(data_dir, f"{idx}.jpg")
                cv2.imwrite(sample_path, combined, [cv2.IMWRITE_JPEG_QUALITY, 85])

            prune_old_epoch_dirs(wrong_val_image_dir, keep_last=2)

        return val_loss / len(dataloader), tp_list, fp_list, fn_list, tn_list

    def compute_metrics(self, tp_list, fp_list, fn_list, tn_list):
        tp = torch.cat(tp_list)
        fp = torch.cat(fp_list)
        fn = torch.cat(fn_list)
        tn = torch.cat(tn_list)
        per_image_iou = smp.metrics.iou_score(
            tp, fp, fn, tn, reduction="micro-imagewise"
        )
        dataset_iou = smp.metrics.iou_score(tp, fp, fn, tn, reduction="micro")
        return {
            "per_image_iou": per_image_iou.item(),
            "dataset_iou": dataset_iou.item(),
        }
