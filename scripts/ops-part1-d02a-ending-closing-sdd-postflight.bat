@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-d02a-ending-closing-sdd-postflight.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 D02A SDD postflight] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
