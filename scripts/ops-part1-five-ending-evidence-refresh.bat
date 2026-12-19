@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-five-ending-evidence-refresh.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [P1 five ending evidence refresh] exit=%TASK_RC%
exit /b %TASK_RC%
