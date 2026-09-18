@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
echo [P1 QUEST RESOLUTION RECEIPTS] phase=supervisor-start %DATE% %TIME%
cmd.exe /d /c node "%TASK_ROOT%\scripts\ops-part1-quest-resolution-receipts.mjs" %*
set "TASK_EXIT=%ERRORLEVEL%"
if not "%TASK_EXIT%"=="0" (
  echo [P1 QUEST RESOLUTION RECEIPTS] phase=failed rc=%TASK_EXIT% %DATE% %TIME%
) else (
  echo [P1 QUEST RESOLUTION RECEIPTS] phase=success rc=%TASK_EXIT% %DATE% %TIME%
)
exit /b %TASK_EXIT%
