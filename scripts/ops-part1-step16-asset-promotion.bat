@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
if /i "%~1"=="apply" goto apply
node scripts\ops-part1-step16-asset-promotion.mjs
set "TASK_RC=%ERRORLEVEL%"
echo [STEP-16 PLAN] exit=%TASK_RC%
exit /b %TASK_RC%
:apply
node scripts\ops-part1-step16-asset-promotion.mjs --apply --confirm-p1-step16-asset-promotion
set "TASK_RC=%ERRORLEVEL%"
echo [STEP-16 APPLY] exit=%TASK_RC%
exit /b %TASK_RC%
