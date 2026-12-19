@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_PYTHON=F:\DonggriPlatform_Asset\tools\voice\Voicebox\backend\venv\Scripts\python.exe"
set "TASK_EVIDENCE=F:\DonggriPlatform_Asset\codex\logs\DonggrolGameBook\20260729-wave12-closeout"
set "TASK_WHEELS=%TASK_EVIDENCE%\cuda-wheels"
set "TASK_CONFIRM=APPLY_APR_022_QWEN06B_CUDA_FP16"

if /i "%~1"=="--self-test" goto self_test
if /i not "%~1"=="--apply" goto usage
if /i not "%~2"=="%TASK_CONFIRM%" goto confirm_error

if not exist "%TASK_REPO%\scripts\setup-wave12-voicebox-cuda.mjs" goto missing_helper
if not exist "%TASK_PYTHON%" goto missing_python
if not exist "%TASK_EVIDENCE%" mkdir "%TASK_EVIDENCE%"
if errorlevel 1 goto mkdir_error
if not exist "%TASK_WHEELS%" mkdir "%TASK_WHEELS%"
if errorlevel 1 goto mkdir_error

echo [Wave12 Voicebox] phase=wheel-plan
pushd "%TASK_REPO%"
node scripts\setup-wave12-voicebox-cuda.mjs --wheel-plan
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=download-cu128-wheels
"%TASK_PYTHON%" -m pip download --no-deps --dest "%TASK_WHEELS%" --index-url https://download.pytorch.org/whl/cu128 torch==2.11.0+cu128 torchvision==0.26.0+cu128 torchaudio==2.11.0+cu128
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=freeze-wheel-manifest
node scripts\setup-wave12-voicebox-cuda.mjs --write-wheel-manifest
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=verify-wheel-manifest-before-install
node scripts\setup-wave12-voicebox-cuda.mjs --verify-wheel-manifest
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=install-cu128
"%TASK_PYTHON%" -m pip install --no-deps --no-index --find-links "%TASK_WHEELS%" --force-reinstall torch==2.11.0+cu128 torchvision==0.26.0+cu128 torchaudio==2.11.0+cu128
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=verify-installed-cu128
node scripts\setup-wave12-voicebox-cuda.mjs --verify-installed-wheels
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=download-pinned-model
node scripts\setup-wave12-voicebox-cuda.mjs --download-model
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=freeze-model-manifest
node scripts\setup-wave12-voicebox-cuda.mjs --write-model-manifest
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=cuda-doctor
node scripts\setup-wave12-voicebox-cuda.mjs --doctor
if errorlevel 1 goto failed_popd

echo [Wave12 Voicebox] phase=fp16-smoke
node scripts\setup-wave12-voicebox-cuda.mjs --smoke-v2
if errorlevel 1 goto failed_popd

popd
echo [Wave12 Voicebox] success=terminal-verified-cuda-model-smoke
exit /b 0

:self_test
pushd "%TASK_REPO%"
node scripts\setup-wave12-voicebox-cuda.mjs --self-test
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [Wave12 Voicebox] self-test-exit=%TASK_EXIT% mutation=false
exit /b %TASK_EXIT%

:usage
echo Usage: setup-wave12-voicebox-cuda.bat --apply %TASK_CONFIRM%
exit /b 2

:confirm_error
echo [Wave12 Voicebox] failure=confirmation-mismatch
exit /b 3

:missing_helper
echo [Wave12 Voicebox] failure=missing-helper
exit /b 4

:missing_python
echo [Wave12 Voicebox] failure=missing-python
exit /b 5

:mkdir_error
echo [Wave12 Voicebox] failure=evidence-directory
exit /b 6

:failed_popd
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [Wave12 Voicebox] failure=phase-command exit=%TASK_EXIT%
exit /b %TASK_EXIT%
