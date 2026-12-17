@echo off
cd /d "%~dp0"
title CodeMentor - http://localhost:5173/
echo CodeMentor: http://localhost:5173/
".venv\Scripts\python.exe" launch_web.py
if errorlevel 1 pause
