param(
    [string]$PythonExe = "",
    [switch]$SkipFrontendBuild
)

$ErrorActionPreference = "Stop"

function Test-HasPyInstaller([string]$Py) {
    if (-not $Py -or -not (Test-Path $Py)) { return $false }
    & $Py -c "import PyInstaller" 2>$null
    return ($LASTEXITCODE -eq 0)
}

# Resolve Python with PyInstaller (auto-check active python + common conda/venv envs)
$pyPath = $null
if ($PythonExe -ne "") {
    $pyPath = (Get-Command $PythonExe -ErrorAction Stop).Source
} else {
    $candidates = @()
    $cmdPy = Get-Command "python" -ErrorAction SilentlyContinue
    if ($cmdPy) { $candidates += $cmdPy.Source }
    if ($env:CONDA_PREFIX) { $candidates += (Join-Path $env:CONDA_PREFIX "python.exe") }
    $candidates += @(
        "$env:USERPROFILE\miniconda3\envs\ims\python.exe",
        "$env:USERPROFILE\anaconda3\envs\ims\python.exe",
        "C:\Users\Admin\miniconda3\envs\ims\python.exe",
        "C:\ProgramData\miniconda3\envs\ims\python.exe",
        ".\venv\Scripts\python.exe",
        ".\.venv\Scripts\python.exe"
    )
    foreach ($c in $candidates) {
        if (Test-HasPyInstaller $c) {
            $pyPath = $c
            break
        }
    }
    if (-not $pyPath -and $cmdPy) {
        $pyPath = $cmdPy.Source
    }
}

if (-not $pyPath) {
    throw "Python not found. Pass -PythonExe 'C:\path\to\python.exe' or activate your conda env first."
}

$sitePackages = & $pyPath -c "import site; print([p for p in site.getsitepackages() if 'site-packages' in p][0])"
Write-Host "Using Python : $pyPath"
Write-Host "Site-packages: $sitePackages"

if (-not (Test-HasPyInstaller $pyPath)) {
    throw "PyInstaller is NOT installed in '$pyPath'. Please activate your IMS conda/venv environment (e.g. 'conda activate ims') or run: `"$pyPath`" -m pip install pyinstaller"
}

# 1. Build LabelTool React frontend
if (-not $SkipFrontendBuild -and (Test-Path "app/LabelTool/package.json")) {
    Write-Host "Building LabelTool frontend (app/LabelTool)..."
    Push-Location "app/LabelTool"
    try {
        if (-not (Test-Path "node_modules")) {
            npm install
            if ($LASTEXITCODE -ne 0) { throw "npm install failed!" }
        }
        npm run build
        if ($LASTEXITCODE -ne 0) { throw "LabelTool frontend build (npm run build) failed!" }
    } finally {
        Pop-Location
    }
}

# 1.5 Verify torch + torchvision::nms + CUDA GPU availability before PyInstaller build
Write-Host "Checking torch, torchvision::nms & CUDA GPU availability..."
$cudaCheck = & $pyPath -c "import torch, torchvision; assert hasattr(torch.ops.torchvision, 'nms'), 'torchvision::nms missing!'; avail = torch.cuda.is_available(); gpu = torch.cuda.get_device_name(0) if avail else 'NONE'; print(f'OK: torch={torch.__version__} torchvision={torchvision.__version__} cuda_build={torch.version.cuda} gpu_available={avail} gpu={gpu}'); print('CUDA_OK' if avail else 'CUDA_MISSING')"
if ($LASTEXITCODE -ne 0) {
    throw "torch / torchvision mismatch in '$pyPath'! Reinstall matching torch + torchvision from the same CUDA index (e.g. cu124) before building."
}
$cudaCheck | ForEach-Object { if ($_ -ne "CUDA_OK" -and $_ -ne "CUDA_MISSING") { Write-Host $_ } }
if ($cudaCheck -contains "CUDA_MISSING") {
    Write-Warning "PyTorch in '$pyPath' does NOT detect a CUDA GPU (training will run on CPU!)."
    Write-Warning "If this PC has an NVIDIA GPU, install CUDA PyTorch before building:"
    Write-Warning "  `"$pyPath`" -m pip install --force-reinstall torch torchvision --index-url https://download.pytorch.org/whl/cu124"
}

# 2. Run PyInstaller using resolved Python
Write-Host "Starting PyInstaller build..."
& $pyPath -m PyInstaller main.spec --noconfirm --clean
if ($LASTEXITCODE -ne 0) {
    throw "PyInstaller build failed with exit code $LASTEXITCODE!"
}

# 3. Assemble portable folder matching AI train structure
Write-Host "Copying resources to dist/app..."
New-Item -ItemType Directory -Path "dist/app/app" -Force | Out-Null
New-Item -ItemType Directory -Path "dist/app/weights" -Force | Out-Null
New-Item -ItemType Directory -Path "dist/app/data" -Force | Out-Null

$excludeDirs = @("node_modules", ".git", ".vite")
Get-ChildItem -Path "app" | ForEach-Object {
    if ($_.Name -eq "LabelTool") {
        New-Item -ItemType Directory -Path "dist/app/app/LabelTool" -Force | Out-Null
        if (Test-Path "app/LabelTool/dist") {
            Copy-Item -Path "app/LabelTool/dist" -Destination "dist/app/app/LabelTool/dist" -Recurse -Force
        }
    } elseif ($excludeDirs -notcontains $_.Name) {
        Copy-Item -Path $_.FullName -Destination "dist/app/app/$($_.Name)" -Recurse -Force
    }
}

if (Test-Path "weights") {
    Copy-Item -Path "weights/*" -Destination "dist/app/weights" -Recurse -Force -ErrorAction SilentlyContinue
}
if (Test-Path ".env") {
    Copy-Item -Path ".env" -Destination "dist/app/.env" -Force
}

# 4. Copy CUDA 12 / cuDNN 9 DLLs for ONNX Runtime GPU only
# (Do NOT copy into torch/lib: PyTorch wheels bundle their own matched cuDNN DLLs
# and torch/__init__.py loads every DLL in torch/lib, causing WinError 127 on version mismatch.)
Write-Host "Copying CUDA and cuDNN DLLs for ONNX Runtime GPU support..."
$nvidiaPath = Join-Path $sitePackages "nvidia"
$ortCapiPath = "dist/app/_internal/onnxruntime/capi"
New-Item -ItemType Directory -Path $ortCapiPath -Force | Out-Null
if (Test-Path $nvidiaPath) {
    Get-ChildItem -Path $nvidiaPath -Filter "*.dll" -Recurse | Copy-Item -Destination $ortCapiPath -Force
    Write-Host "CUDA/cuDNN DLLs copied to onnxruntime/capi successfully!"
} else {
    Write-Warning "NVIDIA packages not found in $nvidiaPath. CPU runtime will still work; install nvidia-cudnn-cu12 / nvidia-cublas-cu12 for portable GPU."
}

if (-not (Test-Path "dist/app/ims_ai.exe")) {
    throw "Build finished but dist/app/ims_ai.exe was not created!"
}

Write-Host ""
Write-Host "====================================================="
Write-Host "Portable build completed! Output folder: dist/app"
Write-Host "Run: dist/app/ims_ai.exe"
Write-Host "====================================================="
