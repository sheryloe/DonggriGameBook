@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
echo [P1 ITEM SEMANTICS] phase=supervisor-start %DATE% %TIME%
cmd.exe /d /c node "%TASK_ROOT%\scripts\ops-part1-item-semantics.mjs" %*
set "TASK_EXIT=%ERRORLEVEL%"
if not "%TASK_EXIT%"=="0" (
  echo [P1 ITEM SEMANTICS] phase=failed rc=%TASK_EXIT% %DATE% %TIME%
) else (
  echo [P1 ITEM SEMANTICS] phase=success rc=%TASK_EXIT% %DATE% %TIME%
)
exit /b %TASK_EXIT%
