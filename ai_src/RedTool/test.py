import torch
import torch.nn as nn
import torch.nn.functional as F
from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    roc_auc_score,
    f1_score,
    confusion_matrix,
)
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from matplotlib.gridspec import GridSpec
from matplotlib import patches
from .tools import save_wrong_samples
import shutil


def export_result_test(
    y_true, y_pred, y_true_threshold, threshold, classes_map, testing_report_path
):
    acc = accuracy_score(y_true, y_pred)
    acc_threshold = accuracy_score(y_true, y_true_threshold)
    precision, recall, f1, support = precision_recall_fscore_support(
        y_true, y_pred, zero_division=0
    )
    precision_threshold, recall_threshold, f1_threshold, support_threshold = (
        precision_recall_fscore_support(y_true, y_true_threshold, zero_division=0)
    )
    try:
        auc_score = roc_auc_score(y_true, y_pred)
    except ValueError:
        auc_score = 0.0
    try:
        auc_score_threshold = roc_auc_score(y_true, y_true_threshold)
    except ValueError:
        auc_score_threshold = 0.0
    macro_f1 = f1_score(y_true, y_pred, average="macro", zero_division=0)
    macro_f1_threshold = f1_score(
        y_true, y_true_threshold, average="macro", zero_division=0
    )
    fig = plt.figure(figsize=(14, 8))
    gs = GridSpec(1, 2, width_ratios=[3, 1], wspace=0.4)
    ax0 = plt.subplot(gs[0])
    cm = confusion_matrix(y_true, y_pred)
    sns.heatmap(
        cm,
        annot=True,
        cmap="Blues",
        fmt="d",
        xticklabels=classes_map,
        yticklabels=classes_map,
        cbar=False,
        annot_kws={"fontsize": 12, "weight": "bold"},
    )
    ax0.set_xlabel("Predicted labels", fontsize=14, weight="bold")
    ax0.set_ylabel("True labels", fontsize=14, weight="bold")
    ax0.set_title(
        "Confusion Matrix(threshold = 0.5)",
        fontsize=16,
        weight="bold",
        color="#4B88A2",
    )
    rect = patches.Rectangle(
        (0, 0),
        1,
        1,
        transform=ax0.transAxes,
        linewidth=4,
        edgecolor="black",
        facecolor="none",
    )
    ax0.add_patch(rect)
    ax1 = plt.subplot(gs[1])
    ax1.axis("off")
    metrics_text = (
        f"Accuracy: {acc:.4f}\n"
        f"Accuracy (threshold={threshold}): {acc_threshold:.4f}\n"
        f"AUC: {auc_score:.4f}\n"
        f"AUC (threshold={threshold}): {auc_score_threshold:.4f}\n"
        f"Macro F1: {macro_f1:.4f}\n"
        f"Macro F1 (threshold={threshold}): {macro_f1_threshold:.4f}\n"
        f"Precision: {precision}\n"
        f"Recall: {recall}\n"
        f"F1: {f1}\n"
        f"Support: {support}\n"
        f"Precision (threshold={threshold}): {precision_threshold}\n"
        f"Recall (threshold={threshold}): {recall_threshold}\n"
        f"F1 (threshold={threshold}): {f1_threshold}\n"
        f"Support (threshold={threshold}): {support_threshold}\n"
    )
    ax1.text(
        -0.5,
        0.5,
        metrics_text,
        fontsize=12,
        verticalalignment="center",
        ha="left",
        fontweight="bold",
        bbox=dict(
            facecolor="#D3E4CD",
            boxstyle="round,pad=1.5",
            edgecolor="#4B88A2",
            linewidth=2,
        ),
    )
    plt.subplots_adjust(left=0.05, right=0.95, top=0.9, bottom=0.1)
    plt.savefig(testing_report_path, dpi=200)
    plt.close(fig)


def testing(
    model: nn.Module,
    test_loader: torch.utils.data.DataLoader,
    threshold: float,
    device: torch.device = torch.device("cuda" if torch.cuda.is_available() else "cpu"),
    classes_map: dict = None,
    testing_report_path: str = None,
    heatmap_output_path: str = None,
):
    model.eval()
    y_true = []
    y_pred = []
    y_true_threshold = []
    wrong_samples = []

    with torch.no_grad():
        for batch in test_loader:
            if len(batch) == 5:
                images, labels, masks, excl_masks, image_paths = batch
                valid_mask = (1.0 - excl_masks.to(device).float()).clamp(0.0, 1.0)
            else:
                images, labels, masks, image_paths = batch
                valid_mask = None

            inputs = images.to(device).float()
            logits_masks, output_classifications, feature_maps = model(inputs)
            feature_maps = feature_maps.detach()
            class_predictions = torch.argmax(output_classifications, dim=1)
            score_predictions = torch.max(
                F.softmax(output_classifications, dim=1), dim=1
            ).values
            score_predictions = score_predictions.detach()
            prob_masks = torch.sigmoid(logits_masks)
            if valid_mask is not None:
                prob_masks = prob_masks * valid_mask
            pred_masks = (prob_masks > 0.5).long()
            y_true.extend(labels.numpy().astype(int))
            y_pred.extend(class_predictions.cpu().numpy().astype(int))
            for i, (class_pred, score_pred) in enumerate(
                zip(class_predictions, score_predictions)
            ):
                pred = int(class_pred)
                label = int(labels[i])
                if pred != label:
                    wrong_samples.append(
                        (
                            images[i],
                            class_predictions[i],
                            labels[i],
                            score_predictions[i],
                            feature_maps[i],
                            pred_masks[i],
                            masks[i],
                            image_paths[i],
                        )
                    )
                score = score_pred.item()
                y_true_threshold.append(pred if score > threshold else 1000)

    export_result_test(
        y_true, y_pred, y_true_threshold, threshold, classes_map, testing_report_path
    )
    save_wrong_samples(wrong_samples, heatmap_output_path, data_dir=heatmap_output_path)
    shutil.make_archive(heatmap_output_path, "zip", heatmap_output_path)
    # Remove unzipped heatmap folder after zipping to prevent duplicate disk usage
    shutil.rmtree(heatmap_output_path, ignore_errors=True)
    return heatmap_output_path + ".zip"
