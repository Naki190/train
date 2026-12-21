from PIL import Image
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from io import BytesIO


def _apply_plot_style():
    for style_name in ("seaborn-v0_8", "seaborn", "ggplot"):
        if style_name in plt.style.available:
            try:
                plt.style.use(style_name)
                return
            except Exception:
                pass
    plt.style.use("default")


def create_label_count_chart(chart_data, title, horizontal=False):
    _apply_plot_style()
    if not chart_data:
        chart_data = {'No Data': 0}
    fig, ax = plt.subplots(figsize=(8, 5))
    colors = ["#2ecc71", "#3498db", "#e67e22", "#9b59b6", "#1abc9c", "#f1c40f"]

    if horizontal:
        bars = ax.barh(
            list(chart_data.keys()),
            list(chart_data.values()),
            color=colors[: len(chart_data)],
            alpha=0.8,
            edgecolor='white',
            linewidth=1.5
        )
        ax.set_xlabel("Count", fontsize=12, fontweight='bold')
        for bar in bars:
            ax.text(
                bar.get_width() + 0.5,
                bar.get_y() + bar.get_height() / 2,
                f"{int(bar.get_width())}",
                va="center",
                fontsize=11,
                color="#2c3e50",
                fontweight='bold'
            )
    else:
        bars = ax.bar(
            list(chart_data.keys()),
            list(chart_data.values()),
            color=colors[: len(chart_data)],
            alpha=0.8,
            edgecolor='white', 
            linewidth=1.5
        )
        ax.set_ylabel("Count", fontsize=12, fontweight='bold')
        for bar in bars:
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                bar.get_height() + 0.5,
                f"{int(bar.get_height())}", 
                ha="center",
                fontsize=11,
                color="#2c3e50",
                fontweight='bold'
            )

    ax.set_title(title, fontsize=16, weight="bold", pad=20)
    ax.grid(True, which="both", linestyle="--", linewidth=0.5, alpha=0.3)
    ax.spines['top'].set_visible(False)
    ax.spines['right'].set_visible(False)
    ax.tick_params(labelsize=10)
    fig.tight_layout()
    fig.patch.set_facecolor('#f8f9fa')
    ax.set_facecolor('#ffffff')

    buf = BytesIO()
    plt.savefig(buf, format="PNG", bbox_inches="tight", dpi=300)
    plt.close(fig)
    buf.seek(0)
    return Image.open(buf)


def visualize_training_data(
    num_training_images,
    num_testing_images,
    num_objects_classes_train,
    num_objects_classes_test,
    save_path,
):
    chart1 = create_label_count_chart(
        {"Training Images": num_training_images, "Testing Images": num_testing_images},
        "Training vs Testing Images Distribution",
    )

    chart2 = create_label_count_chart(
        num_objects_classes_train, "Distribution of Training Objects", horizontal=False
    )
    chart3 = create_label_count_chart(
        num_objects_classes_test, "Distribution of Testing Objects", horizontal=False
    )

    padding = 20
    combined_width = max(chart1.width, chart2.width + chart3.width + padding)
    combined_height = chart1.height + max(chart2.height, chart3.height) + padding
    combined_image = Image.new("RGB", (combined_width, combined_height), "#f8f9fa")
    combined_image.paste(chart1, (combined_width // 2 - chart1.width // 2, 0))
    combined_image.paste(chart2, (padding//2, chart1.height + padding//2))
    combined_image.paste(chart3, (chart2.width + padding, chart1.height + padding//2))
    combined_image.save(save_path, quality=95, dpi=(300, 300))


def draw_metrics(metrics, save_path):
    epochs = list(range(1, len(metrics) + 1))
    train_loss = [metric[0] for metric in metrics]
    train_iou = [metric[1] for metric in metrics]
    val_loss = [metric[2] for metric in metrics]
    val_iou = [metric[3] for metric in metrics]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 6))

    ax1.plot(epochs, train_iou, label="Train IOU", marker="o", color="blue")
    ax1.plot(epochs, val_iou, label="Val IOU", marker="o", color="green")
    ax1.set_title("IOU (Accuracy) per Epoch")
    ax1.set_xlabel("Epoch")
    ax1.set_ylabel("IOU")
    ax1.legend()
    ax1.grid(True)
    ax1.set_xticks(epochs)

    ax2.plot(epochs, train_loss, label="Train Loss", marker="o", color="red")
    ax2.plot(epochs, val_loss, label="Val Loss", marker="o", color="orange")
    ax2.set_title("Loss per Epoch")
    ax2.set_xlabel("Epoch")
    ax2.set_ylabel("Loss")
    ax2.legend()
    ax2.grid(True)
    ax2.set_xticks(epochs)
    plt.tight_layout()
    plt.savefig(save_path)
    plt.close(fig)