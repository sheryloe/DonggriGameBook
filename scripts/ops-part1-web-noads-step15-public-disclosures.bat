@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 2
node scripts\ops-part1-web-noads-step15-public-disclosures.mjs %*
set "TASK_EXIT=%ERRORLEVEL%"
popd
echo [STEP-15] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
