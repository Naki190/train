import json
import os
import torch
from ._solver import BaseSolver
from .det_engine import train_one_epoch, evaluate
from ..logger import Logger
import time
from .tools import export_metric


class DetSolver(BaseSolver):
    def __init__(self, cfg):
        super().__init__(cfg)
        self.weights_dir = os.path.join(cfg.output_dir, "weights")
        self.output_dir = cfg.output_dir
        self.metrics = {
            "train_loss": [],
            "val_acc": [],
        }
        os.makedirs(self.weights_dir, exist_ok=True)


    def save_chart_data(self):
        with self.status["chart_data_path"].get_lock():
            with open(self.status["chart_data_path"].value, "w") as f:
                json.dump(self.chart_data, f)

    def fit(self, status):
        self.status = status
        with self.status["chart_data_path"].get_lock():
            self.status["chart_data_path"].value = os.path.join(
                self.output_dir,
                "chart_data.json",
            ).encode("utf-8")
        self.chart_data = {
            "epoch": [],
            "accuracy": {"train": [], "val": []},
            "loss": {"train": [], "val": []},
        }
        self.save_chart_data()
        self.train()
        args = self.cfg
        n_parameters = sum(
            [p.numel() for p in self.model.parameters() if p.requires_grad]
        )
        best_stat = {
            "epoch": -1,
        }
        start_epoch = self.last_epoch + 1

        for epoch in range(start_epoch, args.epoches):
            Logger.info(f"Start Epoch {epoch+1}/{args.epoches}")
            start_time_train = time.time()
            self.train_dataloader.set_epoch(epoch)
            train_stats = train_one_epoch(
                self.model,
                self.criterion,
                self.train_dataloader,
                self.optimizer,
                self.device,
                epoch,
                max_norm=args.clip_max_norm,
                ema=self.ema,
                scaler=self.scaler,
                lr_warmup_scheduler=self.lr_warmup_scheduler,
                status=self.status,
                sample_images_dir=self.status["wrong_val_image_dir"],
            )
            with self.status["stop_training"].get_lock():
                if self.status["stop_training"].value:
                    break

            if self.lr_warmup_scheduler is None or self.lr_warmup_scheduler.finished():
                self.lr_scheduler.step()

            self.last_epoch += 1
            time_elapsed_train = time.time() - start_time_train
            start_time_val = time.time()
            module = self.ema.module if self.ema else self.model
            test_stats, _ = evaluate(
                module,
                self.criterion,
                self.postprocessor,
                self.val_dataloader,
                self.evaluator,
                self.device,
                sample_images_dir=self.status["wrong_val_image_dir"],
                epoch=epoch,
            )
            for k in test_stats:
                if k in best_stat:
                    best_stat["epoch"] = (
                        epoch if test_stats[k][0] > best_stat[k] else best_stat["epoch"]
                    )
                    best_stat[k] = max(best_stat[k], test_stats[k][0])
                else:
                    best_stat["epoch"] = epoch
                    best_stat[k] = test_stats[k][0]
                if best_stat["epoch"] == epoch and self.output_dir:
                    torch.save(
                        self.state_dict(), os.path.join(self.weights_dir, "best.pth")
                    )
            log_stats = {
                **{f"train_{k}": v for k, v in train_stats.items()},
                **{f"test_{k}": v for k, v in test_stats.items()},
                "epoch": epoch,
                "n_parameters": n_parameters,
            }
            self.chart_data["epoch"].append(epoch)
            self.chart_data["loss"]["train"].append(train_stats["loss"])
            self.metrics["train_loss"].append((epoch, train_stats["loss"]))
            self.chart_data["accuracy"]["val"].append(
                round(test_stats["coco_eval_bbox"][0], 4)
            )
            self.metrics["val_acc"].append((epoch, test_stats["coco_eval_bbox"][0]))
            self.save_chart_data()
            with (self.output_dir / "log.txt").open("a") as f:
                f.write(json.dumps(log_stats) + "\n")
            torch.save(self.state_dict(), os.path.join(self.weights_dir, "last.pth"))
            with self.status["progress"].get_lock():
                self.status["progress"].value = round((epoch + 1) / args.epoches, 2)
            with self.status["best_accuracy"].get_lock():
                if test_stats["coco_eval_bbox"][0] > self.status["best_accuracy"].value:
                    self.status["best_accuracy"].value = round(
                        test_stats["coco_eval_bbox"][0], 4
                    )
            time_elapsed_val = time.time() - start_time_val
            Logger.info(
                f"Epoch {epoch + 1}/{args.epoches} completed loss: {train_stats['loss']:.4f} time taken: {time_elapsed_train:.2f}s"
            )
            Logger.info(
                f"Epoch {epoch + 1}/{args.epoches} completed val accuracy: {test_stats['coco_eval_bbox'][0]:.4f} time taken: {time_elapsed_val:.2f}s"
            )

        Logger.info("Exporting metric")
        export_metric(self.metrics, self.status["metric_path"])

    def val(
        self,
    ):
        self.eval()

        module = self.ema.module if self.ema else self.model
        test_stats, coco_evaluator = evaluate(
            module,
            self.criterion,
            self.postprocessor,
            self.val_dataloader,
            self.evaluator,
            self.device,
        )

        if self.output_dir:
            torch.save(
                coco_evaluator.coco_eval["bbox"].eval, self.output_dir / "eval.pth"
            )

        return
