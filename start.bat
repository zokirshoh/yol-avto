@echo off
cd /d "%~dp0"
echo Yo'l Avto ishga tushmoqda...
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js topilmadi. https://nodejs.org dan o'rnating va qayta urinib ko'ring.
  pause
  exit /b 1
)
call npm install
call npm run dev
pause
