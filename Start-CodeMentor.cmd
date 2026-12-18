@echo off
cd /d "%~dp0"
title CodeMentor - http://localhost:5173/
echo CodeMentor: http://localhost:5173/
if exist ".venv\Scripts\python.exe" if exist "web\dist\index.html" goto launch
echo First launch: installing Python dependencies and building the web app...
where npm.cmd >nul 2>&1 || goto missing
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv || goto missing
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
call npm.cmd --prefix web ci || goto failed
call npm.cmd --prefix web run build || goto failed
:launch
".venv\Scripts\python.exe" launch_web.py
if errorlevel 1 goto failed
exit /b 0
:missing
echo Install Python 3.14 and Node.js 24, add both to PATH, then retry.
:failed
echo Setup or launch failed. See the messages above.
pause
exit /b 1
