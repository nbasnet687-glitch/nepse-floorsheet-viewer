@echo off
cd /d "C:\Users\nbasn\Desktop\floorsheet-viewer"
netstat -ano | findstr ":3000" | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo NEPSE Floorsheet Viewer is already running on http://localhost:3000
    start "" "http://localhost:3000"
    exit /b 0
)
echo Starting NEPSE Floorsheet Viewer on http://localhost:3000 ...
start "" "http://localhost:3000"
node server.js
