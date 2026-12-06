@echo off
setlocal
chcp 65001 >nul

set "TASK_ROOT=%~dp0.."
set "TASK_NODE=node"
set "TASK_CLI=%TASK_ROOT%\tools\local-tts-orchestrator\cli.mjs"

if "%~1"=="" (
  echo [TriVoice] 명령이 필요합니다: verify, doctor, plan-canary, plan-full
  exit /b 64
)

echo [TriVoice] phase=%~1
echo [TriVoice] root=%TASK_ROOT%
pushd "%TASK_ROOT%" || exit /b 65
%TASK_NODE% "%TASK_CLI%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [TriVoice] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
