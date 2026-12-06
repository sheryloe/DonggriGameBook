@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
node "%TASK_ROOT%\scripts\ops-part1-d07-bounded-reachability.mjs" %*
set "TASK_RC=%ERRORLEVEL%"
echo [D-07 bounded reachability] exit=%TASK_RC%
exit /b %TASK_RC%
