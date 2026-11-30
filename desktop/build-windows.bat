@echo off
chcp 65001 >nul
echo === ساخت نسخه ویندوز (EXE + نصب‌کننده) ===
cd /d "%~dp0\.."
call npm install || goto :err
call npm run build || goto :err
cd desktop
call npm install || goto :err
call npm run dist || goto :err
echo.
echo ساخت کامل شد. خروجی‌ها در پوشه desktop\release قرار دارند:
dir /b release\*.exe
pause
exit /b 0
:err
echo خطا در ساخت. پیام‌های بالا را بررسی کنید.
pause
exit /b 1
