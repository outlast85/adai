@echo off
cd /d "%~dp0"
echo Starting ADAI with ngrok tunnel...
npm run dev:ngrok
pause
