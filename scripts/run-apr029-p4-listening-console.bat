@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul

cd /d "%~dp0.."
if errorlevel 1 (
  echo [APR-029] FAIL: 저장소 루트로 이동하지 못했습니다.
  exit /b 1
)

set "TASK_SCRIPT=scripts\serve-apr029-p4-listening-console.mjs"
echo [APR-029] phase=operator-listening-console host=127.0.0.1 port=4177
node "%TASK_SCRIPT%" %*
set "TASK_RC=%ERRORLEVEL%"

if not "%TASK_RC%"=="0" echo [APR-029] FAIL errorlevel=%TASK_RC%
if "%TASK_RC%"=="0" echo [APR-029] STOPPED errorlevel=0
exit /b %TASK_RC%
