@echo off
setlocal
chcp 65001 >nul

set "TASK_ROOT=%~dp0.."
set "TASK_PYTHON=F:\DonggriPlatform_Asset\tools\voice\CosyVoice3-P1-v1\venv\Scripts\python.exe"
set "TASK_GENERATOR=%TASK_ROOT%\tools\local-tts-orchestrator\generate-cosyvoice-one-npc.py"
set "TASK_APPROVAL=APR-DGB-LOCAL-TRIVOICE-ONE-NPC-002"

echo [TriVoice] phase=generate-one-npc
echo [TriVoice] speaker=윤해인
echo [TriVoice] engine=cosyvoice3-0.5b
pushd "%TASK_ROOT%" || exit /b 65
"%TASK_PYTHON%" "%TASK_GENERATOR%" --apply --approval "%TASK_APPROVAL%"
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [TriVoice] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
