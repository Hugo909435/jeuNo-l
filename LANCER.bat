@echo off
cd /d "%~dp0"
title Mamelons d'or
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000/tv"
node serveur.js
pause
