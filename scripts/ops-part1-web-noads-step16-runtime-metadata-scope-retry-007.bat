@echo off
setlocal
chcp 65001 >nul
cd /d "G:\Donggri_DevDrive\repos\DonggrolGameBook"
node scripts\ops-part1-web-noads-step16-runtime-metadata-scope-retry-007.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [STEP-16 runtime metadata scope retry-007] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
