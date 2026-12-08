@echo off
setlocal
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
if errorlevel 1 goto :fail
echo [P1 APPROVED VOICE PROFILE] START %date% %time%
node scripts\ops-part1-approved-voice-profile.mjs %*
set "TASK_RC=%ERRORLEVEL%"
echo [P1 APPROVED VOICE PROFILE] END rc=%TASK_RC% %date% %time%
exit /b %TASK_RC%
:fail
set "TASK_RC=%ERRORLEVEL%"
echo [P1 APPROVED VOICE PROFILE] FAIL rc=%TASK_RC% %date% %time%
exit /b %TASK_RC%
