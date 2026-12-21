import ai_src.SegTool.segmentation_models as smp
import torch
from torch import nn
import torch.nn.functional as F
from .tools import save_wrong_samples


class ChannelAttention(nn.Module):
    def __init__(self, channels, reduction=16):
        super().__init__()
        mid_channels = channels // reduction
        self.fc = nn.Sequential(
            nn.Linear(channels, mid_channels),
            nn.ReLU(inplace=True),
            nn.Linear(mid_channels, channels),
        )

    def forward(self, x):
        b, c = x.shape[:2]
        avg_pool = F.adaptive_avg_pool2d(x, 1).view(b, -1)
        max_pool = F.adaptive_max_pool2d(x, 1).view(b, -1)
        attention = torch.sigmoid(self.fc(avg_pool) + self.fc(max_pool)).view(
            b, c, 1, 1
        )
        return x * attention


class CustomModel(nn.Module):
    """
    Multi-Label RedTool (Direction 1):
    - 1 shared Encoder + 1 shared Decoder (U-Net)
    - N independent Sigmoid defect channels (num_defect_classes >= 1)
    - Masked per-channel BCEWithLogitsLoss + per-channel Binary DiceLoss (NO Softmax)
    - Keeps exact ONNX output contract: (mask [B, N, H, W], classifier [B, 2], feature [B, C, h, w])
    """

    def __init__(
        self,
        encoder_name,
        in_channels=3,
        out_classes=2,
        num_defect_classes=1,
        training_sample_epoch_path=None,
        **kwargs,
    ):
        super().__init__()
        self.num_defect_classes = max(1, int(num_defect_classes))
        self.segmentation_model = smp.Unet(
            encoder_name=encoder_name,
            encoder_weights="imagenet",
            in_channels=in_channels,
            classes=self.num_defect_classes,
            activation=None,
        )
        encoder_out_channels = self.segmentation_model.encoder.out_channels[-1]
        self.channel_attention = ChannelAttention(encoder_out_channels)
        self.spatial_attention = nn.Sequential(
            nn.Conv2d(2, 1, kernel_size=7, padding=3), nn.Sigmoid()
        )

        self.global_avg_pool = nn.AdaptiveAvgPool2d(1)
        self.classifier = nn.Sequential(
            nn.Linear(encoder_out_channels, 512),
            nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(512, 2),
        )
        self.training_sample_epoch_path = training_sample_epoch_path
        self.number_of_classes = out_classes
        self.bce_loss = nn.BCEWithLogitsLoss()
        self.ce_loss = nn.CrossEntropyLoss()

    def forward(self, x):
        features = self.segmentation_model.encoder(x)
        attended_features = self.channel_attention(features[-1])
        avg_out = torch.mean(attended_features, dim=1, keepdim=True)
        max_out, _ = torch.max(attended_features, dim=1, keepdim=True)
        spatial_attention = self.spatial_attention(torch.cat([avg_out, max_out], dim=1))
        attended_features = attended_features * spatial_attention

        mask = self.segmentation_model.decoder(*features)
        mask = self.segmentation_model.segmentation_head(mask)  # (B, N, H, W)

        # Collapse multi-channel defect logits via max for spatial focus map (ONNX-safe)
        if self.num_defect_classes > 1:
            mask_for_attn, _ = torch.max(mask, dim=1, keepdim=True)
        else:
            mask_for_attn = mask

        target_h = int(attended_features.shape[2])
        target_w = int(attended_features.shape[3])
        mask_attention = torch.sigmoid(
            F.interpolate(
                mask_for_attn,
                size=(target_h, target_w),
                mode="bilinear",
                align_corners=False,
            )
        )
        focused_feature_map = attended_features * mask_attention
        pooled_features = self.global_avg_pool(attended_features).flatten(1)
        classification = self.classifier(pooled_features)
        return mask, classification, focused_feature_map

    @torch.no_grad()
    def get_attention_weights(self, x):
        features = self.segmentation_model.encoder(x)
        attended_features = self.channel_attention(features[-1])
        avg_out = torch.mean(attended_features, dim=1, keepdim=True)
        max_out, _ = torch.max(attended_features, dim=1, keepdim=True)
        spatial_attention = self.spatial_attention(torch.cat([avg_out, max_out], dim=1))
        return spatial_attention.squeeze()

    @torch.no_grad()
    def get_feature_maps(self, x):
        features = self.segmentation_model.encoder(x)
        attended_features = self.channel_attention(features[-1])
        avg_out = torch.mean(attended_features, dim=1, keepdim=True)
        max_out, _ = torch.max(attended_features, dim=1, keepdim=True)
        spatial_attention = self.spatial_attention(torch.cat([avg_out, max_out], dim=1))
        return attended_features * spatial_attention

    def compute_loss_and_metrics(self, batch):
        if len(batch) == 5:
            images, labels, masks, excl_masks, image_paths = batch
            valid_mask = (1.0 - excl_masks.float()).clamp(0.0, 1.0)  # (B, 1, H, W)
        else:
            images, labels, masks, image_paths = batch
            valid_mask = torch.ones(
                (masks.shape[0], 1, masks.shape[2], masks.shape[3]),
                dtype=torch.float32,
                device=masks.device,
            )

        logits_masks, output_classifications, feature_maps = self(images.float())
        target_masks = masks.float() * valid_mask  # (B, N, H, W)

        # Independent per-channel Masked BCEWithLogitsLoss (zero gradient in excluded regions)
        bce_map = F.binary_cross_entropy_with_logits(
            logits_masks, target_masks, reduction="none"
        )
        valid_denom = (valid_mask.sum() * float(self.num_defect_classes)).clamp_min(1.0)
        bce_loss = (bce_map * valid_mask).sum() / valid_denom

        # Independent per-channel Masked Soft Binary Dice Loss (no cross-channel Softmax competition)
        probs = torch.sigmoid(logits_masks) * valid_mask  # (B, N, H, W)
        dims = (2, 3)
        intersection = (probs * target_masks).sum(dim=dims)  # (B, N)
        cardinality = (probs + target_masks).sum(dim=dims)  # (B, N)
        dice_score = (2.0 * intersection + 1e-5) / (cardinality + 1e-5)
        dice_loss = (1.0 - dice_score).mean()

        seg_loss = bce_loss + dice_loss
        class_loss = self.ce_loss(output_classifications, labels)
        loss = 2.0 * seg_loss + 0.5 * class_loss

        pred_masks = (probs > 0.5).long()  # (B, N, H, W)

        # Flatten (B, N, H, W) -> (B*N, H, W) for binary micro IoU across all defect channels
        b_sz, c_sz, h_sz, w_sz = pred_masks.shape
        tp, fp, fn, tn = smp.metrics.get_stats(
            pred_masks.reshape(b_sz * c_sz, h_sz, w_sz),
            target_masks.long().reshape(b_sz * c_sz, h_sz, w_sz),
            mode="binary",
            threshold=0.5,
        )
        class_predictions = torch.argmax(output_classifications, dim=1)
        score_predictions = torch.max(
            F.softmax(output_classifications, dim=1), dim=1
        ).values
        accuracies = (class_predictions == labels).float().mean()

        return (
            loss,
            tp,
            fp,
            fn,
            tn,
            images,
            accuracies,
            class_predictions,
            score_predictions,
            labels,
            feature_maps,
            pred_masks,
            target_masks.long(),
            image_paths,
        )

    def train_one_epoch(
        self,
        epoch,
        dataloader,
        optimizer,
        scheduler,
        device,
        stop_training,
        scaler=None,
        amp_dtype=None,
        progress_val=None,
        num_epochs=1,
    ):
        self.train()
        epoch_loss = 0.0
        epoch_accuracy = 0.0
        tp_list, fp_list, fn_list, tn_list = [], [], [], []
        use_amp = amp_dtype is not None and device.type == "cuda"

        for i, batch in enumerate(dataloader):
            with stop_training.get_lock():
                if stop_training.value:
                    break

            batch = [x.to(device) for x in batch[:-1]] + [batch[-1]]
            optimizer.zero_grad(set_to_none=True)

            autocast_device = "cuda" if device.type == "cuda" else "cpu"
            with torch.amp.autocast(
                device_type=autocast_device, dtype=amp_dtype, enabled=use_amp
            ):
                metrics = self.compute_loss_and_metrics(batch)
            loss = metrics[0]

            if use_amp and scaler is not None:
                scaler.scale(loss).backward()
                scaler.step(optimizer)
                scaler.update()
            else:
                loss.backward()
                optimizer.step()

            epoch_loss += loss.item()
            epoch_accuracy += metrics[6].item()
            tp_list.append(metrics[1])
            fp_list.append(metrics[2])
            fn_list.append(metrics[3])
            tn_list.append(metrics[4])
            if progress_val is not None and len(dataloader) > 0:
                with progress_val.get_lock():
                    progress_val.value = min(
                        0.99, (epoch + (i + 1) / len(dataloader)) / max(1, num_epochs)
                    )

        if scheduler is not None:
            scheduler.step()

        return (
            epoch_loss / max(1, len(dataloader)),
            epoch_accuracy / max(1, len(dataloader)),
            tp_list,
            fp_list,
            fn_list,
            tn_list,
        )

    def evaluate(
        self,
        dataloader,
        device,
        wrong_val_image_dir,
        epoch,
        is_last_epoch=False,
        amp_dtype=None,
    ):
        self.eval()
        val_loss = 0.0
        val_accuracy = 0.0
        tp_list, fp_list, fn_list, tn_list = [], [], [], []
        samples = []
        n_wrong_samples = n_right_ok_samples = n_right_ng_samples = 0
        use_amp = amp_dtype is not None and device.type == "cuda"

        with torch.no_grad():
            for batch in dataloader:
                batch = [x.to(device) for x in batch[:-1]] + [batch[-1]]
                autocast_device = "cuda" if device.type == "cuda" else "cpu"
                with torch.amp.autocast(
                    device_type=autocast_device, dtype=amp_dtype, enabled=use_amp
                ):
                    metrics = self.compute_loss_and_metrics(batch)
                loss, tp, fp, fn, tn = metrics[:5]
                images = metrics[5]
                class_predictions = metrics[7]
                labels = metrics[9]
                feature_maps = metrics[10]
                prob_masks = metrics[11]
                true_masks = metrics[12]
                score_predictions = metrics[8]
                image_paths = metrics[13]
                if epoch % 5 == 0 or is_last_epoch:
                    for data in zip(
                        images,
                        class_predictions,
                        labels,
                        score_predictions,
                        feature_maps,
                        prob_masks,
                        true_masks,
                        image_paths,
                    ):
                        _, pred_class, true_class, *_ = data
                        pred_class = int(pred_class.item())
                        true_class = int(true_class.item())
                        if pred_class != true_class and n_wrong_samples < 15:
                            samples.append(data)
                            n_wrong_samples += 1
                            continue
                        if n_right_ok_samples + n_right_ng_samples >= 15:
                            continue
                        if pred_class == true_class == 0 and n_right_ng_samples < 15:
                            samples.append(data)
                            n_right_ng_samples += 1
                        elif pred_class == true_class == 1 and n_right_ok_samples < 5:
                            samples.append(data)
                            n_right_ok_samples += 1
                val_loss += loss.item()
                val_accuracy += metrics[6].item()
                tp_list.append(tp)
                fp_list.append(fp)
                fn_list.append(fn)
                tn_list.append(tn)

            if epoch % 5 == 0 or is_last_epoch:
                save_wrong_samples(samples, wrong_val_image_dir, epoch)

        return (
            val_loss / max(1, len(dataloader)),
            val_accuracy / max(1, len(dataloader)),
            tp_list,
            fp_list,
            fn_list,
            tn_list,
        )

    def compute_metrics(self, tp_list, fp_list, fn_list, tn_list):
        tp, fp, fn, tn = [torch.cat(x) for x in (tp_list, fp_list, fn_list, tn_list)]
        return {
            "per_image_iou": smp.metrics.iou_score(
                tp, fp, fn, tn, reduction="micro-imagewise"
            ).item(),
            "dataset_iou": smp.metrics.iou_score(
                tp, fp, fn, tn, reduction="micro"
            ).item(),
        }
