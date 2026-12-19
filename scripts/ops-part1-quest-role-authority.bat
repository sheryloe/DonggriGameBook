@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
echo [P1 QUEST ROLE AUTHORITY] START %DATE% %TIME%
node "%TASK_ROOT%\scripts\ops-part1-quest-role-authority.mjs" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [P1 QUEST ROLE AUTHORITY] END rc=%TASK_EXIT% %DATE% %TIME%
exit /b %TASK_EXIT%
