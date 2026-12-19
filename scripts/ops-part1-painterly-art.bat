@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
set "TASK_ROOT=G:\Donggri_DevDrive\repos\DonggrolGameBook"
cd /d "%TASK_ROOT%"
node scripts\ops-part1-painterly-art.mjs %* > "%TASK_ROOT%\output\p1-painterly-last.log"
set "TASK_EXIT=%ERRORLEVEL%"
if "%TASK_EXIT%"=="3" (
  for /f "usebackq tokens=2,3 delims=	" %%A in (`findstr /b "COPY_REQUEST" "%TASK_ROOT%\output\p1-painterly-last.log"`) do (
    copy /y "%%A" "%%B" >nul
    if errorlevel 1 exit /b 1
  )
  node scripts\ops-part1-painterly-art.mjs %* --verify-promotion
  set "TASK_EXIT=!ERRORLEVEL!"
)
type "%TASK_ROOT%\output\p1-painterly-last.log"
echo [P1 painterly art] exit=%TASK_EXIT%
exit /b %TASK_EXIT%
