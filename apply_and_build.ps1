param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoDir,
    [string]$PythonExe = "",
    [switch]$PatchOnly,
    [switch]$SkipFrontendBuild
)

$ErrorActionPreference = "Stop"

$PatchDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Test-Path $TargetRepoDir)) {
    throw "Target repo folder not found: $TargetRepoDir"
}

$TargetRepoDir = (Resolve-Path $TargetRepoDir).Path
$BackupDir = Join-Path $TargetRepoDir ("_backup_before_upgrade_" + (Get-Date -Format "yyyyMMdd_HHmmss"))

Write-Host "Patch source : $PatchDir"
Write-Host "Target repo  : $TargetRepoDir"
Write-Host "Backup folder: $BackupDir"

# Clean up any stray files from earlier v1 patch paths if present
$strayPaths = @(
    "app\LabelTool\src\components\tool_label",
    "app\LabelTool\src\services\annotion-service.ts",
    "app\LabelTool\src\utils\mask-engine.ts"
)
foreach ($sp in $strayPaths) {
    $fullSp = Join-Path $TargetRepoDir $sp
    if (Test-Path $fullSp) {
        Remove-Item -Path $fullSp -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "  [CLEANED] $sp"
    }
}

$skipFiles = @("apply_and_build.ps1", "README_UPGRADE.md")

Get-ChildItem -Path $PatchDir -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($PatchDir.Length).TrimStart("\", "/")
    if ($skipFiles -contains $rel) { return }

    $dst = Join-Path $TargetRepoDir $rel
    if (Test-Path $dst) {
        $bak = Join-Path $BackupDir $rel
        New-Item -ItemType Directory -Path (Split-Path -Parent $bak) -Force | Out-Null
        Copy-Item -Path $dst -Destination $bak -Force
    }
    New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
    Copy-Item -Path $_.FullName -Destination $dst -Force
    Write-Host "  [PATCHED] $rel"
}

Write-Host "`nAll patch files applied cleanly!"

if (-not $PatchOnly) {
    Push-Location $TargetRepoDir
    try {
        $buildParams = @{}
        if ($PythonExe -ne "") { $buildParams["PythonExe"] = $PythonExe }
        if ($SkipFrontendBuild) { $buildParams["SkipFrontendBuild"] = $true }
        & .\build_portable.ps1 @buildParams
    } finally {
        Pop-Location
    }
}
