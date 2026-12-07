@echo off
cd /d "%~dp0frontend"
if not exist node_modules call npm ci
if errorlevel 1 (
  echo Frontend dependency installation failed. Check the error above.
  pause
  exit /b 1
)
echo.
echo Open http://127.0.0.1:5173
call npm run dev
