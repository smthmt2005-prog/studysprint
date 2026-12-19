@echo off
setlocal

cd /d "%~dp0"

title StudySprint - Local Application

echo.
echo ==========================================
echo           STUDYSPRINT
echo        LOCAL APPLICATION STARTUP
echo ==========================================
echo.

if not exist package.json (
    echo ERROR: package.json was not found.
    echo Make sure this file is inside the project root.
    goto :error
)

where node >nul 2>&1
if errorlevel 1 goto :missing_node

where npm >nul 2>&1
if errorlevel 1 goto :missing_node

echo Node.js:
node --version

echo.
echo npm:
call npm.cmd --version

echo.
echo Checking project dependencies...

call npm.cmd ls --depth=0 >nul 2>&1

if errorlevel 1 (
    echo Dependencies are missing or incomplete.
    echo Installing required packages...
    call npm.cmd install --no-audit --no-fund
    if errorlevel 1 goto :error
) else (
    echo Dependencies are already installed.
)

echo.
echo Dependencies are ready.
echo.
echo Starting StudySprint...
echo The application will open in your browser.
echo Keep this window open while using the application.
echo.

call npm.cmd run dev -- --host 127.0.0.1 --open

if errorlevel 1 goto :error

goto :end

:missing_node
echo.
echo ERROR: Node.js and npm are required.
echo Install the compatible Node.js LTS release from:
echo https://nodejs.org/
echo Then run this file again.
goto :error

:error
echo.
echo STARTUP FAILED.
echo Read the messages above to identify the problem.
pause
exit /b 1

:end
echo.
echo StudySprint development server stopped.
pause