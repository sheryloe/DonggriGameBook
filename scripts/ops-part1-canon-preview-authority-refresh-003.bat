@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-canon-preview-authority-refresh-003.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [P1 canon preview authority refresh 003] exit=%TASK_RC%
exit /b %TASK_RC%
