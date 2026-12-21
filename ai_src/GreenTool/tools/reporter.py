import os.path as osp
import torch
import matplotlib.pyplot as plt
import json
import os
import shutil
import seaborn as sns
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    roc_auc_score,
    precision_recall_fscore_support,
    confusion_matrix,
)
from matplotlib.gridspec import GridSpec
import matplotlib.patches as patches
import numpy as np
from PIL import Image
from io import BytesIO
from ai_src.mask_utils import cleanup_training_weights


class Reporter:
    def __init__(self, log_dir):
        self.log_dir = log_dir
        print(f"Logging to {self.log_dir}")
        os.makedirs(self.log_dir, exist_ok=True)
        self.metrics = {}

        self.ckpt_log_dir = osp.join(self.log_dir, "weights")
        os.makedirs(self.ckpt_log_dir, exist_ok=True)

        self.data_report_path = osp.join(self.log_dir, "dataset", "data_report.png")
        self.metric_path = osp.join(self.log_dir, "metrics.png")
        self.testing_report_dir = osp.join(self.log_dir, "testing_report")
        os.makedirs(self.testing_report_dir, exist_ok=True)

        self.heatmap_output_path = osp.join(self.testing_report_dir, "heatmap")
        os.makedirs(self.heatmap_output_path, exist_ok=True)

        self.testing_report_path = osp.join(
            self.testing_report_dir, "testing_report.png"
        )
        self.output_model_dir = osp.join(self.log_dir, "output_training")
        self.onnx_model_path = osp.join(self.output_model_dir, "model.onnx")
        os.makedirs(self.output_model_dir, exist_ok=True)

    def log_config(self, train_config):
        self.config_path = osp.join(self.log_dir, "train_config.json")
        config_json = train_config.get_config_dict()
        with open(self.config_path, "w") as f:
            json.dump(config_json, f, indent=4)

    def create_grouped_bar_chart_by_mode(self, modes, data_nums):
        data_list = []
        for mode, data in zip(modes, data_nums):
            for label, count in data.items():
                data_list.append(
                    {"Label": label, "Mode": mode, "Number of Data": count}
                )
        df = pd.DataFrame(data_list)
        sns.set(style="whitegrid")
        plt.figure(figsize=(10, 6))
        barplot = sns.barplot(
            x="Label", y="Number of Data", hue="Mode", data=df, palette="Blues_d"
        )
        barplot.set_title("Data Distribution by Mode", fontsize=16)
        barplot.set_xlabel("Label", fontsize=14)
        barplot.set_ylabel("Number of Data", fontsize=14)
        for p in barplot.patches:
            barplot.annotate(
                format(p.get_height(), ".0f"),  # Format the number with no decimals
                (
                    p.get_x() + p.get_width() / 2.0,
                    p.get_height(),
                ),  # Position at the center of the bar
                ha="center",
                va="center",  # Center alignment
                xytext=(0, 9),  # Distance above the bar
                textcoords="offset points",  # Specify text coordinate
                fontsize=10,
            )  # Font size for the number
        buf = BytesIO()
        plt.savefig(buf, format="PNG", bbox_inches="tight")
        plt.close()
        buf.seek(0)
        return Image.open(buf)

    def create_mode_based_bar_chart_by_label(self, modes, data_nums):
        # Prepare the data for the DataFrame
        data_list = []
        for mode, data in zip(modes, data_nums):
            for label, count in data.items():
                data_list.append(
                    {"Mode": mode, "Label": label, "Number of Data": count}
                )
        df = pd.DataFrame(data_list)
        sns.set(style="whitegrid")
        plt.figure(figsize=(10, 6))
        barplot = sns.barplot(
            x="Mode", y="Number of Data", hue="Label", data=df, palette="Blues_d"
        )
        barplot.set_title("Data Distribution by Label", fontsize=16)
        barplot.set_xlabel("Mode", fontsize=14)
        barplot.set_ylabel("Number of Data", fontsize=14)
        for p in barplot.patches:
            barplot.annotate(
                format(p.get_height(), ".0f"),  # Format the number with no decimals
                (
                    p.get_x() + p.get_width() / 2.0,
                    p.get_height(),
                ),  # Position at the center of the bar
                ha="center",
                va="center",  # Center alignment
                xytext=(0, 5),  # Distance above the bar
                textcoords="offset points",  # Specify text coordinate
                fontsize=10,
            )  # Font size for the number

        buf = BytesIO()
        plt.savefig(buf, format="PNG", bbox_inches="tight")
        plt.close()
        buf.seek(0)
        return Image.open(buf)

    def create_pie_charts(self, modes, data_nums):
        label_counts = {}
        for data in data_nums:
            for label, count in data.items():
                if label not in label_counts:
                    label_counts[label] = 0
                label_counts[label] += count
        mode_counts = [
            sum(data_nums[i][label] for label in data_nums[i])
            for i in range(len(data_nums))
        ]

        label_colors = ["#ff9999", "#66b3ff", "#99ff99"]
        mode_colors = ["#ffcc99", "#c2c2f0", "#ffb3e6"]

        fig, axs = plt.subplots(1, 2, figsize=(14, 7))

        wedges, texts, autotexts = axs[0].pie(
            label_counts.values(),
            labels=label_counts.keys(),
            autopct="%1.1f%%",
            startangle=140,
            colors=label_colors,
            shadow=True,
            wedgeprops=dict(edgecolor="none"),
        )
        axs[0].set_title(
            "Label Distribution (%)", fontsize=24, fontweight="bold", color="#4A4A4A"
        )

        for text in texts:
            text.set_fontsize(14)
            text.set_color("#333333")
            text.set_fontweight("bold")
        for autotext in autotexts:
            autotext.set_color("white")
            autotext.set_fontsize(16)
        wedges, texts, autotexts = axs[1].pie(
            mode_counts,
            labels=modes,
            autopct="%1.1f%%",
            startangle=140,
            colors=mode_colors,
            shadow=True,
            wedgeprops=dict(edgecolor="none"),  # Remove edge color for the background
        )
        axs[1].set_title(
            "Mode Distribution (%)", fontsize=24, fontweight="bold", color="#4A4A4A"
        )

        # Customize text properties for modes
        for text in texts:
            text.set_fontsize(14)
            text.set_color("#333333")  # Dark gray for labels
            text.set_fontweight("bold")  # Make mode text bold
        for autotext in autotexts:
            autotext.set_color("white")  # White color for percentage text
            autotext.set_fontsize(16)
        plt.subplots_adjust(top=0.85)
        plt.tight_layout()
        buf = BytesIO()
        plt.savefig(buf, format="PNG", bbox_inches="tight")
        plt.close()
        buf.seek(0)
        return Image.open(buf)

    def report_metric(self):
        fig, ax = plt.subplots(1, 2, figsize=(12, 6))
        accuracy_keys = ["train_acc", "val_acc"]
        loss_keys = ["train_loss", "val_loss"]
        for key in accuracy_keys:
            if key in self.metrics:
                steps, values = zip(*self.metrics[key])  # Unzip the (step, value) pairs
                steps = [
                    int(step) for step in steps
                ]  # Ensure steps are treated as integers
                ax[0].plot(steps, values, label=key, marker="o")
        ax[0].set_title("Accuracy", fontsize=16)
        ax[0].set_xlabel("Steps", fontsize=12)
        ax[0].set_ylabel("Accuracy", fontsize=12)
        ax[0].legend()
        ax[0].grid(True)
        ax[0].xaxis.set_major_locator(plt.MaxNLocator(integer=True))
        for key in loss_keys:
            if key in self.metrics:
                steps, values = zip(*self.metrics[key])
                steps = [int(step) for step in steps]
                ax[1].plot(steps, values, label=key, marker="o")
        ax[1].set_title("Loss", fontsize=16)
        ax[1].set_xlabel("Steps", fontsize=12)
        ax[1].set_ylabel("Loss", fontsize=12)
        ax[1].legend()
        ax[1].grid(True)
        ax[1].xaxis.set_major_locator(plt.MaxNLocator(integer=True))
        plt.tight_layout()
        plt.savefig(self.metric_path)
        plt.close(fig)

    def report_data(self, data_counters):
        modes = ["train", "val", "test"]
        data_nums = [data_counters[mode] for mode in modes]

        chart_mode = self.create_grouped_bar_chart_by_mode(modes, data_nums)
        chart_label = self.create_mode_based_bar_chart_by_label(modes, data_nums)
        chart_pie = self.create_pie_charts(modes, data_nums)
        combined_width = max(chart_mode.width + chart_label.width, chart_pie.width)
        combined_height = chart_pie.height + max(chart_mode.height, chart_label.height)
        combined_image = Image.new(
            "RGB", (combined_width, combined_height), (255, 255, 255)
        )
        combined_image.paste(chart_mode, (0, 0))
        combined_image.paste(chart_label, (chart_mode.width, 0))
        chart_pie_offset = (combined_width - chart_pie.width) // 2
        combined_image.paste(
            chart_pie,
            (chart_pie_offset, max(chart_mode.height, chart_label.height)),
        )
        combined_image.save(self.data_report_path)

    def export_result_test(
        self, y_true, y_pred, y_true_threshold, threshold, classes_map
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
            auc_score = float(roc_auc_score(y_true, y_pred))
        except ValueError:
            auc_score = 0.0
        try:
            auc_score_threshold = float(roc_auc_score(y_true, y_true_threshold))
        except ValueError:
            auc_score_threshold = 0.0
        macro_f1 = f1_score(y_true, y_pred, average="macro", zero_division=0)
        macro_f1_threshold = f1_score(
            y_true, y_true_threshold, average="macro", zero_division=0
        )
        plt.figure(figsize=(14, 8))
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
            fontweight="bold",  # Makes the text bold
            bbox=dict(
                facecolor="#D3E4CD",
                boxstyle="round,pad=1.5",
                edgecolor="#4B88A2",
                linewidth=2,
            ),
        )
        plt.subplots_adjust(left=0.05, right=0.95, top=0.9, bottom=0.1)
        plt.savefig(self.testing_report_path, dpi=200)
        plt.close()

    def export_output_training(self):
        shutil.copy(self.config_path, self.output_model_dir)
        cleanup_training_weights(self.ckpt_log_dir, keep_best_fp16=True)
        if os.environ.get("KEEP_TRAINING_ZIP", "0").strip() == "1":
            shutil.make_archive(self.output_model_dir, "zip", self.output_model_dir)
            return self.output_model_dir + ".zip"
        return self.output_model_dir

    def create_heatmap_output_path(self):
        shutil.make_archive(self.heatmap_output_path, "zip", self.heatmap_output_path)
        shutil.rmtree(self.heatmap_output_path, ignore_errors=True)
        return self.heatmap_output_path

    def log_metric(self, key, value, step):
        if key not in self.metrics:
            self.metrics[key] = []
        self.metrics[key].append((step, value))

    def log_text(self, msg):
        print(msg)

    def save_checkpoint(self, state_dict, ckpt_name, epoch=0):
        checkpoint = {"state_dict": state_dict, "epoch": epoch}
        torch.save(checkpoint, osp.join(self.ckpt_log_dir, ckpt_name))
