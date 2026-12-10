@echo off
rem A to Z: double-click this file to start the website on this computer.
cd /d "%~dp0"
title A to Z website
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed on this computer yet. It is free and takes two minutes:
  echo     1. Go to https://nodejs.org
  echo     2. Download the "LTS" version and install it
  echo     3. Double-click this file again
  echo.
  start "" https://nodejs.org
  pause
  exit /b 1
)
node server.js --open
echo.
echo   The site has stopped. Double-click start.bat to run it again.
pause
