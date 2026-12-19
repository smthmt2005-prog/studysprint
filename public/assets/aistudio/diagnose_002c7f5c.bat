@echo off
setlocal

cd /d "%~dp0"

title StudySprint - Diagnostics

echo.
echo ==========================================
echo        STUDYSPRINT DIAGNOSTICS
echo ==========================================
echo.

node scripts/doctor.mjs > studysprint-diagnostics.txt 2>&1
type studysprint-diagnostics.txt

echo.
echo Diagnostics saved to studysprint-diagnostics.txt
echo.
pause