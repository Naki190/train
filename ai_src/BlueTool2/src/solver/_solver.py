import torch
import torch.nn as nn
from datetime import datetime
from pathlib import Path
from typing import Dict
from ..misc import dist_utils, suppress_output
from ..core import BaseConfig


def to(m: nn.Module, device: str):
    if m is None:
        return None
    return m.to(device)


class BaseSolver(object):
    def __init__(self, cfg: BaseConfig) -> None:
        self.cfg = cfg

    def _setup(
        self,
    ):
        cfg = self.cfg
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model = cfg.model
        if self.cfg.tuning:
            self.load_tuning_state(self.cfg.tuning)
        self.model = dist_utils.warp_model(
            self.model.to(device),
            sync_bn=cfg.sync_bn,
            find_unused_parameters=cfg.find_unused_parameters,
        )
        self.wrong_val_image_dir = cfg.wrong_val_image_dir
        self.criterion = to(cfg.criterion, device)
        self.postprocessor = to(cfg.postprocessor, device)
        self.ema = to(cfg.ema, device)
        self.scaler = cfg.scaler
        self.device = device
        self.last_epoch = self.cfg.last_epoch

        self.output_dir = Path(cfg.output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def train(
        self,
    ):
        self._setup()
        self.optimizer = self.cfg.optimizer
        self.lr_scheduler = self.cfg.lr_scheduler
        self.lr_warmup_scheduler = self.cfg.lr_warmup_scheduler
        with suppress_output():
            self.train_dataloader = dist_utils.warp_loader(
                self.cfg.train_dataloader, shuffle=self.cfg.train_dataloader.shuffle
            )
            self.val_dataloader = dist_utils.warp_loader(
                self.cfg.val_dataloader, shuffle=self.cfg.val_dataloader.shuffle
            )
        self.evaluator = self.cfg.evaluator
        if self.cfg.resume:
            print(f"Resume checkpoint from {self.cfg.resume}")
            self.load_resume_state(self.cfg.resume)

    def eval(
        self,
    ):
        self._setup()
        self.val_dataloader = dist_utils.warp_loader(
            self.cfg.val_dataloader, shuffle=self.cfg.val_dataloader.shuffle
        )
        self.evaluator = self.cfg.evaluator
        if self.cfg.resume:
            print(f"Resume checkpoint from {self.cfg.resume}")
            self.load_resume_state(self.cfg.resume)

    def to(self, device):
        for k, v in self.__dict__.items():
            if hasattr(v, "to"):
                v.to(device)

    def state_dict(self):
        state = {}
        state["date"] = datetime.now().isoformat()
        state["last_epoch"] = self.last_epoch

        for k, v in self.__dict__.items():
            if hasattr(v, "state_dict"):
                v = dist_utils.de_parallel(v)
                state[k] = v.state_dict()

        return state

    def load_state_dict(self, state):
        if "last_epoch" in state:
            self.last_epoch = state["last_epoch"]

        for k, v in self.__dict__.items():
            if hasattr(v, "load_state_dict") and k in state:
                v = dist_utils.de_parallel(v)
                v.load_state_dict(state[k])

            if hasattr(v, "load_state_dict") and k not in state:
                print(f"Not load {k}.state_dict")

    def load_resume_state(self, path: str):
        """load resume"""
        # for cuda:0 memory
        if path.startswith("http"):
            state = torch.hub.load_state_dict_from_url(path, map_location="cpu")
        else:
            state = torch.load(path, map_location="cpu")

        self.load_state_dict(state)

    def load_tuning_state(
        self,
        path: str,
    ):
        """only load model for tuning and skip missed/dismatched keys"""
        if path.startswith("http"):
            state = torch.hub.load_state_dict_from_url(path, map_location="cpu")
        else:
            print(path)
            state = torch.load(path, map_location="cpu")

        module = dist_utils.de_parallel(self.model)

        # TODO hard code
        if "ema" in state:
            stat, infos = self._matched_state(
                module.state_dict(), state["ema"]["module"]
            )
        else:
            stat, infos = self._matched_state(module.state_dict(), state["model"])

        module.load_state_dict(stat, strict=False)

    @staticmethod
    def _matched_state(state: Dict[str, torch.Tensor], params: Dict[str, torch.Tensor]):
        missed_list = []
        unmatched_list = []
        matched_state = {}
        for k, v in state.items():
            if k in params:
                if v.shape == params[k].shape:
                    matched_state[k] = params[k]
                else:
                    unmatched_list.append(k)
            else:
                missed_list.append(k)

        return matched_state, {"missed": missed_list, "unmatched": unmatched_list}

    def fit(
        self,
    ):
        raise NotImplementedError("")

    def val(
        self,
    ):
        raise NotImplementedError("")
