@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
pushd "%TASK_ROOT%" || exit /b 1
node scripts\ops-part1-choice-effect-truth-sdd-postflight.mjs %*
set "TASK_RC=%ERRORLEVEL%"
popd
echo [P1 choice effect truth SDD postflight] exit=%TASK_RC%
exit /b %TASK_RC%
