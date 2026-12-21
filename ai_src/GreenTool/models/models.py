import os
import torch
import torch.nn as nn
from torchvision import models


class CustomModel:
    def __init__(self, model_name, num_classes, feature_extract=False):
        self.model = self._init_model(model_name, num_classes, feature_extract)

    @staticmethod
    def _set_parameter_requires_grad(model, feature_extracting):
        if feature_extracting:
            for param in model.parameters():
                param.requires_grad = False

    def _init_model(self, model_name, num_classes, feature_extract):
        model_configs = {
            "small-2": (models.efficientnet_b0, "classifier", 1),
            "small": (
                models.resnet18,
                "fc",
                None,
                "weights/green_tool/green_small.pth",
            ),
            "normal": (
                models.resnet50,
                "fc",
                None,
                "weights/green_tool/green_normal.pth",
            ),
            "large": (
                models.resnet101,
                "fc",
                None,
                "weights/green_tool/green_large.pth",
            ),
        }

        if model_name not in model_configs:
            raise ValueError("Invalid model name")

        model_fn, classifier_name, feature_index, pretrained_path = model_configs[
            model_name
        ] + (None,) * (4 - len(model_configs[model_name]))
        if pretrained_path and os.path.exists(pretrained_path):
            model = model_fn(weights=None)
            model.load_state_dict(torch.load(pretrained_path, map_location="cpu"), strict=False)
        else:
            try:
                model = model_fn(weights="DEFAULT")
                if pretrained_path:
                    try:
                        os.makedirs(os.path.dirname(pretrained_path), exist_ok=True)
                        torch.save(model.state_dict(), pretrained_path)
                    except Exception:
                        pass
            except Exception as e:
                print(f"[GreenTool] Pretrained weights unavailable ({e}); using random initialization.")
                model = model_fn(weights=None)
            self._set_parameter_requires_grad(model, feature_extract)

        classifier = getattr(model, classifier_name)
        num_ftrs = (
            classifier[feature_index].in_features
            if feature_index is not None
            else classifier.in_features
        )
        setattr(
            model,
            classifier_name,
            nn.Sequential(
                nn.Dropout(p=0.5, inplace=True), nn.Linear(num_ftrs, num_classes)
            ),
        )

        return model

    def get_model(self, pretrained=None):
        class CustomCAMModel(nn.Module):
            def __init__(self, base_model):
                super().__init__()
                self.base_model = base_model
                self.feature_extractor = nn.Sequential(
                    *list(base_model.children())[:-2]
                )
                self.global_avg_pool = base_model.avgpool
                self.fc = base_model.fc if hasattr(base_model, "fc") else base_model.classifier
                if pretrained:
                    self.load_state_dict(torch.load(pretrained)["state_dict"])

            def forward(self, x, return_feature_map=True):
                feature_map = self.feature_extractor(x)
                pooled_features = self.global_avg_pool(feature_map).flatten(1)
                logits = self.fc(pooled_features)
                if return_feature_map:
                    return feature_map, logits
                return logits

        return CustomCAMModel(self.model)