@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-encounter-preview-authority-refresh.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 encounter preview authority refresh] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
