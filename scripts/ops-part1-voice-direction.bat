@echo off
setlocal
chcp 65001 >nul

set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_NODE=node"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-voice-direction.mjs"

echo [P1 음성 연출] supervisor=CMD
echo [P1 음성 연출] repo=%TASK_REPO%

pushd "%TASK_REPO%" || exit /b 2
"%TASK_NODE%" "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd

if "%TASK_EXIT%"=="0" echo [success] exit_code=%TASK_EXIT%
if not "%TASK_EXIT%"=="0" echo [failure] exit_code=%TASK_EXIT%
exit /b %TASK_EXIT%
