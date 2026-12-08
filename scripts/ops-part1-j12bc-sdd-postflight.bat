@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
if errorlevel 1 exit /b %ERRORLEVEL%
node scripts\ops-part1-j12bc-sdd-postflight.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 J12BC SDD POSTFLIGHT] exit=%TASK_RC%
exit /b %TASK_RC%
