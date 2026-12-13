@echo off
cd /d "%~dp0"
echo Starting local server for for.loop standalone player on http://localhost:8091
python -m http.server 8091 2>nul || npx --yes serve -l 8091
pause
