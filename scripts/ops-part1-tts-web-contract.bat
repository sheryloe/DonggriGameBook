@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_ROOT%\scripts\ops-part1-tts-web-contract.mjs"
echo [P1 TTS Web contract] CMD supervisor
pushd "%TASK_ROOT%"
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 TTS Web contract] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
