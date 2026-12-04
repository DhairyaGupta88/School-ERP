@echo off
title School ERP - Local Server
cd /d "C:\Users\sahas\.gemini\antigravity\scratch\school-erp"

netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo School ERP is already running!
    echo Opening http://localhost:3000 in your browser...
    start "" http://localhost:3000
    timeout /t 3 >nul
    exit /b 0
)

echo Starting your School ERP Software...
echo Please keep this window open while using the software.
echo.
start "" cmd /c "timeout /t 3 >nul & start http://localhost:3000"
npm run start
pause
