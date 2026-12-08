@echo off
cd /d "%~dp0"
echo Starting ADAI dev server...
echo.
echo Open http://localhost:3000 in your browser
echo Press Ctrl+C to stop the server
echo.
npm run dev
pause
