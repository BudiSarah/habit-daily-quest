@echo off
setlocal
cd /d "%~dp0" || exit /b 1
call npm.cmd run check:azure:db || exit /b 1
call npm.cmd run test:azure:7
exit /b %ERRORLEVEL%
