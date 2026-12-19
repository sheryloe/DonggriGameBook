@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
if "%~1"=="" (
  node scripts\ops-part1-semantic-path-distribution-authority.mjs
) else (
  node scripts\ops-part1-semantic-path-distribution-authority.mjs %*
)
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [P1 semantic path distribution authority] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
