@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-ch05-contingency-readback.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 CH05 contingency readback] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
