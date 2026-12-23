@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
if /i not "%~1"=="--apply" goto :plan
if /i not "%~2"=="--confirm-ui-only-closure" goto :confirm_error
cd /d "%TASK_ROOT%"
node scripts\qa-part1-ui-only-closure.mjs
set "TASK_RC=%ERRORLEVEL%"
echo [STEP-18 UI-ONLY] exit=%TASK_RC%
exit /b %TASK_RC%
:plan
echo PLAN: UI-only CH01-CH05 x3, map/reload, media/offline/reconnect
echo APPLY: %~nx0 --apply --confirm-ui-only-closure
exit /b 0
:confirm_error
echo ERROR: --apply --confirm-ui-only-closure required
exit /b 2
