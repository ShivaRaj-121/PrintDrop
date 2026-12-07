@echo off
cd /d "%~dp0backend"

if not exist .venv (
  py -3.12 -m venv .venv
  if errorlevel 1 python -m venv .venv
)

call .venv\Scripts\activate.bat
python -c "import sys; print(sys.version)" >nul 2>&1
if errorlevel 1 (
  echo The Python used by backend\.venv is unavailable or broken.
  echo Install Python 3.11 or 3.12, delete backend\.venv, and run this file again.
  pause
  exit /b 1
)
python -c "import sys; raise SystemExit(0 if (3, 11) <= sys.version_info[:2] <= (3, 12) else 1)" >nul 2>&1
if errorlevel 1 (
  echo PrintDrop requires Python 3.11 or 3.12. Delete backend\.venv after installing a supported version.
  pause
  exit /b 1
)

set DJANGO_DEBUG=1
set PRINTDROP_HTTPS=0
python -m pip install -r requirements.txt
if errorlevel 1 (
  echo Backend dependency installation failed. Check the error above and try again.
  pause
  exit /b 1
)
python manage.py migrate
if errorlevel 1 (
  echo Database migration failed. Check the error above.
  pause
  exit /b 1
)

echo.
echo Backend (HTTP) -^> http://127.0.0.1:8000
python manage.py runserver 0.0.0.0:8000
