@echo off
title MotorLand Motors LTD - Showroom Desktop Billing Studio
echo ======================================================================
echo    MOTORLAND MOTORS LTD - SHOWROOM DESKTOP BILLING STUDIO (WINDOWS)
echo    Local PC Database & Invoice Generator with Supabase Status Sync
echo ======================================================================
echo.
echo Checking dependencies...

if not exist node_modules (
    echo Installing required packages...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install packages. Please make sure Node.js is installed.
        pause
        exit /b %errorlevel%
    )
)

echo Starting Showroom Desktop Billing Studio...
call npm start
if %errorlevel% neq 0 (
    echo [ERROR] Application closed with an error.
    pause
)
