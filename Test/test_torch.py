import torch
from torch.amp.grad_scaler import GradScaler


scaler = GradScaler("cuda")
if torch.cuda.is_available():
    print("CUDA is available!")
    print(f"Device name: {torch.cuda.get_device_name(0)}")
    print(f"CUDA version: {torch.version.cuda}")
else:
    print("CUDA is not available.")
