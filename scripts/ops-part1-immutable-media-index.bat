@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-immutable-media-index.mjs"

if not exist "%TASK_SCRIPT%" (
  echo [P1 IMMUTABLE MEDIA INDEX] FAIL: script not found: %TASK_SCRIPT%
  exit /b 2
)

where node >nul 2>nul
if errorlevel 1 (
  echo [P1 IMMUTABLE MEDIA INDEX] FAIL: node.exe not found
  exit /b 3
)

pushd "%TASK_REPO%"
echo [P1 IMMUTABLE MEDIA INDEX] START %DATE% %TIME%
node "%TASK_SCRIPT%" %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 IMMUTABLE MEDIA INDEX] END rc=%TASK_RC% %DATE% %TIME%
popd
exit /b %TASK_RC%
