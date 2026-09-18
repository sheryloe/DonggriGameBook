@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul

set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-emotive-tts-promotion.mjs"

echo [phase] DonggrolGameBook P1 medium.v003 TTS 승격 감독

where node >nul 2>nul
if errorlevel 1 (
  echo [failure] node 실행 파일을 찾을 수 없습니다.
  exit /b 21
)

if not exist "%TASK_SCRIPT%" (
  echo [failure] 작업 도구가 없습니다: %TASK_SCRIPT%
  exit /b 22
)

pushd "%TASK_REPO%"
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd

if "%TASK_EXIT%"=="0" echo [success] exit_code=%TASK_EXIT%
if not "%TASK_EXIT%"=="0" echo [failure] exit_code=%TASK_EXIT%
exit /b %TASK_EXIT%
