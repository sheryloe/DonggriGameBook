@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
echo [P1 QUEST ARC SEMANTICS] START %DATE% %TIME%
node "%TASK_ROOT%\scripts\ops-part1-quest-arc-semantics.mjs" %*
set "TASK_EXIT=%ERRORLEVEL%"
echo [P1 QUEST ARC SEMANTICS] END rc=%TASK_EXIT% %DATE% %TIME%
exit /b %TASK_EXIT%
