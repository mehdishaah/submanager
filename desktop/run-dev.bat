@echo off
chcp 65001 >nul
cd /d "%~dp0\.."
call npm install && call npm run build
cd desktop
call npm install && call npm start
