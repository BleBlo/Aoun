@echo off
REM Starts the Aoun dev server and the public ngrok tunnel in two windows that
REM keep running independently of any editor or AI session. It first stops any
REM dev server already on port 3000 and any running ngrok, so it works even if
REM another session started them first. Keep both windows open; your machine
REM staying on keeps the link live.
REM For a permanent URL, claim a free static domain in the ngrok dashboard and
REM change the tunnel line below to:  ngrok.exe http 3000 --url=YOUR-DOMAIN

echo Stopping any existing Aoun dev server (port 3000) and tunnel...

REM Kill whatever is listening on port 3000, regardless of which session ran it.
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { try { Stop-Process -Id $_ -Force -ErrorAction Stop } catch {} }"

REM Kill any running ngrok agent.
taskkill /IM ngrok.exe /F >nul 2>&1

REM Give the OS and ngrok's cloud a moment to release the port and session.
timeout /t 3 >nul

echo Starting Aoun dev server and tunnel...

start "Aoun dev server" cmd /k "cd /d C:\Users\BleBlo\Aoun && npm run dev"

REM Wait for the dev server to come up before the tunnel forwards to it.
timeout /t 6 >nul

start "Aoun tunnel" cmd /k "C:\Users\BleBlo\ngrok\ngrok.exe http 3000"

echo.
echo Aoun is starting in two new windows.
echo The public link is printed in the "Aoun tunnel" window (https://...ngrok-free.dev).
echo Keep both windows open. Close them to take it offline.
echo.
pause
