@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-9500-step02-runtime-closure.mjs"
where node >nul 2>nul
if errorlevel 1 (
  echo [p1-9500-step02-runtime-closure] error=node_not_found
  exit /b 9009
)
if not exist "%TASK_SCRIPT%" (
  echo [p1-9500-step02-runtime-closure] error=script_not_found path=%TASK_SCRIPT%
  exit /b 2
)
pushd "%TASK_REPO%"
if errorlevel 1 (
  echo [p1-9500-step02-runtime-closure] error=repo_unavailable path=%TASK_REPO%
  exit /b 3
)
node "%TASK_SCRIPT%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [p1-9500-step02-runtime-closure] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
