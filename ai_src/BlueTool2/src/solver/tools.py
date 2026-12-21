from matplotlib import pyplot as plt


def export_metric(metrics, metric_path):
    fig, ax = plt.subplots(1, 2, figsize=(12, 6))
    accuracy_keys = ["val_acc"]
    loss_keys = ["train_loss"]
    for key in accuracy_keys:
        if key in metrics:
            steps, values = zip(*metrics[key])  # Unzip the (step, value) pairs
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
        if key in metrics:
            steps, values = zip(*metrics[key])
            steps = [int(step) for step in steps]
            ax[1].plot(steps, values, label=key, marker="o")
    ax[1].set_title("Loss", fontsize=16)
    ax[1].set_xlabel("Steps", fontsize=12)
    ax[1].set_ylabel("Loss", fontsize=12)
    ax[1].legend()
    ax[1].grid(True)
    ax[1].xaxis.set_major_locator(plt.MaxNLocator(integer=True))
    plt.tight_layout()
    plt.savefig(metric_path)
