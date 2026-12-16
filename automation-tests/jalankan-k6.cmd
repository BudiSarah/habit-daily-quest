@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "live.js" cd /d "%~dp0..\..\..\habit-daily-quest-main\automation-tests" || exit /b 1
set "K6_BIN=%ProgramFiles%\k6\k6.exe"
if not exist "%K6_BIN%" set "K6_BIN=k6.exe"
if /i "%~1"=="inspect" (
    "%K6_BIN%" inspect live.js
    exit /b
)
"%K6_BIN%" run live.js
set "RESULT=%ERRORLEVEL%"
echo.
echo Kode keluar k6 = %RESULT%
echo Folder laporan = %CD%
pause
exit /b %RESULT%
