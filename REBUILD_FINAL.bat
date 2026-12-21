@echo off
setlocal
cd /d "%~dp0"
echo =====================================================
echo   IMS AI TOOL - FINAL PORTABLE REBUILD
echo =====================================================
if not exist "main.py" (
    echo [ERROR] Hay giai nen ghi de vao thu muc goc ims_ai-main (noi chua main.py) roi chay lai!
    pause
    exit /b 1
)
if not exist "weights\seg_tool\red_small.pth" (
    if exist "dist\app\weights\seg_tool\red_small.pth" (
        echo Copying weights from dist\app\weights to weights...
        xcopy /E /I /Y "dist\app\weights\*" "weights\" >nul
    )
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build_portable.ps1" -SkipFrontendBuild
if errorlevel 1 (
    echo.
    echo [FAILED] Build bi loi. Xem chi tiet o tren.
    pause
    exit /b 1
)
echo.
echo [OK] Build hoan tat! Chay app tai: dist\app\ims_ai.exe
pause
