@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_HELPER=%TASK_REPO%\scripts\setup-wave11-voicebox-deps.mjs"

if not exist "%TASK_HELPER%" (
  echo [Voicebox] helper missing: %TASK_HELPER%
  exit /b 2
)

cd /d "%TASK_REPO%"
node "%TASK_HELPER%" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo.
echo [Voicebox] exit=%TASK_EXIT%
if not "%TASK_EXIT%"=="0" echo [Voicebox] failed closed. Check the F-drive evidence STATUS.json and setup.log.
exit /b %TASK_EXIT%
