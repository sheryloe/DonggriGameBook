@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%"
node scripts\ops-part1-combat-reward-closure.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [part1-combat-reward-closure] exit=%TASK_RC%
exit /b %TASK_RC%
