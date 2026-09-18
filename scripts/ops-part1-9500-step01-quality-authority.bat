@echo off
setlocal
chcp 65001 >nul
set "TASK_REPO=G:\Donggri_DevDrive\repos\DonggrolGameBook"
set "TASK_SCRIPT=%TASK_REPO%\scripts\ops-part1-9500-step01-quality-authority.mjs"
where node >nul 2>nul
if errorlevel 1 (
  echo [p1-9500-step01-quality-authority] error=node_not_found
  exit /b 9009
)
if not exist "%TASK_SCRIPT%" (
  echo [p1-9500-step01-quality-authority] error=script_not_found path=%TASK_SCRIPT%
  exit /b 2
)
pushd "%TASK_REPO%"
if errorlevel 1 (
  echo [p1-9500-step01-quality-authority] error=repo_unavailable path=%TASK_REPO%
  exit /b 3
)
echo [p1-9500-step01-quality-authority] phase=supervising
set "TASK_SOURCE_SHA256="
for /f "usebackq delims=" %%H in (`node -e "const fs=require('node:fs'),crypto=require('node:crypto');process.stdout.write(crypto.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('hex'))" "%TASK_SCRIPT%"`) do set "TASK_SOURCE_SHA256=%%H"
if not defined TASK_SOURCE_SHA256 (
  echo [p1-9500-step01-quality-authority] error=source_hash_unavailable
  popd
  exit /b 4
)
node "%TASK_SCRIPT%" "--launcher-source-sha256=%TASK_SOURCE_SHA256%" %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [p1-9500-step01-quality-authority] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
