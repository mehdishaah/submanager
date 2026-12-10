@echo off
setlocal enableextensions
title Subscription Manager - dev run
cd /d "%~dp0.."
call npm install --no-audit --no-fund
if errorlevel 1 goto :fail
call npm run build
if errorlevel 1 goto :fail
cd /d "%~dp0"
call npm install --no-audit --no-fund
if errorlevel 1 goto :fail
call npm start
exit /b 0
:fail
echo [ERROR] Failed. Read the messages above.
pause
exit /b 1
