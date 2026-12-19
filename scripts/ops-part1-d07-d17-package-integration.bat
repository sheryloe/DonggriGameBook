@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
if "%~1"=="" (node scripts\ops-part1-d07-d17-package-integration.mjs) else (node scripts\ops-part1-d07-d17-package-integration.mjs %*)
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 D07 D17 package integration] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
