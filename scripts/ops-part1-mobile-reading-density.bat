@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 2
node scripts\ops-part1-mobile-reading-density.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [T009 P1 mobile reading density] exit=%TASK_RC%
exit /b %TASK_RC%
