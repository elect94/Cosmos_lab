@echo off
chcp 65001 > NUL
set PYTHONIOENCODING=utf-8
cd /d "%~dp0"
rem  data\questions.csv  ->  data\questions.js
where python > NUL 2>&1 && (python tools\csv2js.py) || (py tools\csv2js.py)
echo.
pause
