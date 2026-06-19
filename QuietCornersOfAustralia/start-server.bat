@echo off
title Quiet Corners of Australia — Server
color 0A
echo.
echo  ========================================================
echo   Quiet Corners of Australia — Backend Server
echo  ========================================================
echo.

:: Move to the server directory (same folder as this bat file is one level up)
cd /d "%~dp0server"

:: Check if node_modules exist, if not install them
if not exist "node_modules\express" (
    echo  [1/2] Installing dependencies...
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo.
        echo  ERROR: npm install failed. Make sure Node.js is installed.
        echo  Download from: https://nodejs.org/
        pause
        exit /b 1
    )
    echo  [1/2] Dependencies installed!
) else (
    echo  [1/2] Dependencies already installed.
)

echo.
echo  [2/2] Starting server...
echo.
echo  --------------------------------------------------------
echo   Website:       http://localhost:3000
echo   Admin panel:   http://localhost:3000/admin.html
echo  --------------------------------------------------------
echo   Admin phone:   +61402745853
echo   Admin pass:    QuietCorners2026!
echo  --------------------------------------------------------
echo.
echo  Press Ctrl+C to stop the server.
echo.

node index.js

pause
