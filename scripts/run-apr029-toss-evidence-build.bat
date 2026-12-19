@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul

cd /d "%~dp0.."
if errorlevel 1 (
  echo [APR-029] FAIL: repository root unavailable
  exit /b 1
)

set "TASK_SCRIPT=scripts\run-apr029-toss-evidence-build.mjs"
echo [APR-029] phase=toss-evidence-build technical-only=true deploy=false
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"

if not "%TASK_EXIT%"=="0" echo [APR-029] FAIL errorlevel=%TASK_EXIT%
if "%TASK_EXIT%"=="0" echo [APR-029] PASS errorlevel=0
exit /b %TASK_EXIT%
