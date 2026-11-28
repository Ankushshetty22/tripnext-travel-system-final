@echo off
title TripNext - Smart Travel Planning & Expense Management System
echo =======================================================================
echo   TRIPNEXT TRAVEL PLANNING & EXPENSE MANAGEMENT SYSTEM (v2.0)
echo =======================================================================
echo.
echo Starting TripNext Backend & Web Application...
echo.
echo Freeing port 3000 from any previous background Node instances...
taskkill /F /IM node.exe >nul 2>&1
echo.
echo Demo Accounts for Instant Evaluation:
echo   - Regular User:  user@tripnext.com   Password: User@123  (Phone: +91 98765 43210)
echo   - Administrator: admin@tripnext.com  Password: Admin@123 (Phone: +91 98450 12345)
echo   - Currency:      Indian Rupees (INR / ₹)
echo.
echo Note: If port 3000 is already in use, the server will automatically switch to port 3001.
echo.
echo Launching default web browser...
start "" "http://localhost:3000"
echo.
echo Running server on Node.js... (Press Ctrl+C to stop)
node "%~dp0server.js"
pause
