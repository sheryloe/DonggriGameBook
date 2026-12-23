@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-choice-resource-repeat-safety-fixture-correction.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [P1 F10/F11 fixture correction] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
