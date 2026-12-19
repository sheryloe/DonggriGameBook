@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=%~dp0.."
echo [P1 INVENTORY RESOURCE SAFETY] phase=supervisor-start %date% %time%
node "%TASK_ROOT%\scripts\ops-part1-inventory-resource-safety.mjs" %*
set "TASK_RC=%ERRORLEVEL%"
if not "%TASK_RC%"=="0" (
  echo [P1 INVENTORY RESOURCE SAFETY] phase=failed rc=%TASK_RC% %date% %time%
) else (
  echo [P1 INVENTORY RESOURCE SAFETY] phase=success rc=0 %date% %time%
)
exit /b %TASK_RC%
