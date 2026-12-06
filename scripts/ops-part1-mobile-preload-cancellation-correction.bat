@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-mobile-preload-cancellation-correction.mjs"
if not exist "%TASK_SCRIPT%" exit /b 2
where node >nul 2>nul
if errorlevel 1 exit /b 3
pushd "%TASK_REPO%"
echo [P1 PRELOAD CANCELLATION CORRECTION] START %DATE% %TIME%
node "%TASK_SCRIPT%" %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 PRELOAD CANCELLATION CORRECTION] END rc=%TASK_RC% %DATE% %TIME%
popd
exit /b %TASK_RC%
