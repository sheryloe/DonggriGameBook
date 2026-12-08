@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_REPO%"
node scripts\ops-part1-c12-ch01-social-consequence-retry-002.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 C12 CH01 social consequence retry-002] exit=%TASK_RC%
exit /b %TASK_RC%
