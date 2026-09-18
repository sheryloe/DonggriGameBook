@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-narrative-systems.mjs"

if not exist "%TASK_SCRIPT%" (
  echo [P1 NARRATIVE SYSTEMS] FAIL script_missing
  exit /b 2
)

where node >nul 2>nul
if errorlevel 1 (
  echo [P1 NARRATIVE SYSTEMS] FAIL node_missing
  exit /b 3
)

pushd "%TASK_REPO%"
echo [P1 NARRATIVE SYSTEMS] supervisor=CMD
node "%TASK_SCRIPT%" %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 NARRATIVE SYSTEMS] exit_code=%TASK_RC%
popd
exit /b %TASK_RC%

