@echo off
chcp 65001 > NUL
set PYTHONIOENCODING=utf-8
cd /d "%~dp0"
rem  data\questions.csv -> data\questions.js  /  data\exam.csv -> data\exam.js (시험지 검사 포함)
where python > NUL 2>&1 && (python tools\csv2js.py) || (py tools\csv2js.py)
echo.
pause
