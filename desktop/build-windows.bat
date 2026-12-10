@echo off
setlocal enableextensions
title Subscription Manager - Windows build
cd /d "%~dp0.."
set "CSC_IDENTITY_AUTO_DISCOVERY=false"

echo.
echo ============================================================
echo   Subscription Manager - building Windows EXE
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 goto :nonode
where npm >nul 2>nul
if errorlevel 1 goto :nonode

echo [1/3] Installing web app dependencies ...
call npm install --no-audit --no-fund
if errorlevel 1 goto :fail

echo.
echo [2/3] Building web app ...
call npm run build
if errorlevel 1 goto :fail
if not exist "dist\index.html" goto :fail

echo.
echo [3/3] Packaging desktop app ...
call :desktop_build
if not errorlevel 1 goto :done

echo.
echo First attempt failed. Cleaning cache and retrying with download mirrors ...
if exist "%LOCALAPPDATA%\electron-builder\Cache\winCodeSign" rmdir /s /q "%LOCALAPPDATA%\electron-builder\Cache\winCodeSign" >nul 2>nul
if exist "%~dp0release" rmdir /s /q "%~dp0release" >nul 2>nul
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
set "ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/"
call :desktop_build
if errorlevel 1 goto :fail

:done
echo.
echo ============================================================
echo   BUILD FINISHED. Output folder: desktop\release
echo ============================================================
dir /b "%~dp0release\*.exe"
echo.
echo   *-Setup-*.exe     = installer
echo   *-Portable-*.exe  = runs from any folder, no install
echo.
if exist "%~dp0release" start "" explorer "%~dp0release"
pause
exit /b 0

:desktop_build
pushd "%~dp0"
call npm install --no-audit --no-fund
if errorlevel 1 goto :desktop_fail
call npm run dist
if errorlevel 1 goto :desktop_fail
popd
exit /b 0
:desktop_fail
popd
exit /b 1

:nonode
echo [ERROR] Node.js was not found. Install Node.js 20 or newer from https://nodejs.org and run this file again.
pause
exit /b 1

:fail
echo.
echo [ERROR] Build failed. Read the messages above.
echo         Tip: check your internet connection or VPN, then run this file again.
pause
exit /b 1
