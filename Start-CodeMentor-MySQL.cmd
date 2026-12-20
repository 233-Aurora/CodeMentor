@echo off
cd /d "%~dp0"
title CodeMentor MySQL
if not exist ".venv\Scripts\python.exe" goto missing
".venv\Scripts\python.exe" setup_mysql.py
if errorlevel 1 goto failed
exit /b 0
:missing
echo Python environment missing. Run Start-CodeMentor.cmd once to install dependencies.
:failed
echo CodeMentor did not start. Check the messages above.
pause
exit /b 1
