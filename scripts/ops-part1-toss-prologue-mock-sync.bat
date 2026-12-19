@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 2
node scripts\ops-part1-toss-prologue-mock-sync.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [T009 Toss prologue mock sync] exit=%TASK_RC%
exit /b %TASK_RC%
