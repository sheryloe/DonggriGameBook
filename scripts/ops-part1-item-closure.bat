@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=%~dp0.."
echo [P1 ITEM CLOSURE] phase=supervisor-start %date% %time%
node "%TASK_ROOT%\scripts\ops-part1-item-closure.mjs" %*
set "TASK_RC=%ERRORLEVEL%"
if not "%TASK_RC%"=="0" (
  echo [P1 ITEM CLOSURE] phase=failed rc=%TASK_RC% %date% %time%
) else (
  echo [P1 ITEM CLOSURE] phase=success rc=0 %date% %time%
)
exit /b %TASK_RC%
