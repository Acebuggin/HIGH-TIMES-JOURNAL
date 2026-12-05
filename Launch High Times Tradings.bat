@echo off
setlocal EnableExtensions
title HIGH TIMES TRADINGS - Local Development

set "APP_URL=http://127.0.0.1:3100"

rem This launcher works both inside the project folder and directly next to it.
set "PROJECT=%~dp0"
if not exist "%PROJECT%package.json" if exist "%PROJECT%HIGH TIMES TRADINGS JOURNAL\package.json" set "PROJECT=%PROJECT%HIGH TIMES TRADINGS JOURNAL\"

if not exist "%PROJECT%package.json" (
  echo.
  echo ERROR: Could not find the HIGH TIMES TRADINGS project.
  echo Looked in:
  echo   %~dp0
  echo   %~dp0HIGH TIMES TRADINGS JOURNAL
  echo.
  echo Keep this launcher inside the project folder or directly next to it.
  pause
  exit /b 1
)

cd /d "%PROJECT%"

where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo ERROR: Node.js is not installed or is not on PATH.
  echo Install Node.js 22 LTS, then run this launcher again.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo.
  echo ERROR: npm is not available on PATH.
  pause
  exit /b 1
)

rem If a healthy instance is already running, just open it.
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 '%APP_URL%/api/health'; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1"
if not errorlevel 1 (
  echo HIGH TIMES TRADINGS is already running at %APP_URL%
  start "" "%APP_URL%"
  exit /b 0
)

rem A server left behind by an earlier run can hold port 3100 while failing every
rem request. Stop it only when the listener is this project's own Node process.
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess); if ($p -and $p.Name -eq 'node.exe' -and $p.CommandLine -and $p.CommandLine.IndexOf('%PROJECT%', [StringComparison]::OrdinalIgnoreCase) -ge 0) { & taskkill /PID $p.ProcessId /T /F 2>&1 | Out-Null; exit 0 } }; exit 1"
if not errorlevel 1 (
  echo Stopping a stale HIGH TIMES TRADINGS server on port 3100...
  powershell -NoProfile -Command "for ($i = 0; $i -lt 30; $i++) { if (-not (Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue)) { exit 0 }; Start-Sleep -Milliseconds 500 }; exit 1"
  rem The stopped server leaves a half-written cache behind; start clean instead.
  if exist "apps\web\.next" rmdir /S /Q "apps\web\.next"
)

rem Anything else on the port is not ours to stop.
netstat -ano | findstr /R /C:":3100 .*LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo.
  echo ERROR: Port 3100 is already in use by another program.
  echo Stop that program or change the development port before launching HTT.
  netstat -ano | findstr /R /C:":3100 .*LISTENING"
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    echo Created local .env from .env.example
  )
)

if not exist "node_modules" (
  echo Installing dependencies from package-lock.json...
  call npm install
  if errorlevel 1 (
    echo.
    echo ERROR: npm install failed. Review the output above.
    pause
    exit /b 1
  )
)

rem Only run the local migration automatically when no external database is configured.
rem A commented-out, empty or shell-style "export DATABASE_URL=" still means the
rem embedded database, read the way the application's own env loader reads it.
set "EXTERNAL_DB="
if exist ".env" (
  powershell -NoProfile -Command "if (Select-String -Path '.env' -Pattern '^\s*(export\s+)?DATABASE_URL\s*=\s*\S' -Quiet) { exit 0 } else { exit 1 }"
  if not errorlevel 1 set "EXTERNAL_DB=1"
)
if not defined EXTERNAL_DB (
  echo Applying local database migrations...
  call npm run db:migrate
  if errorlevel 1 (
    echo.
    echo ERROR: Local database migration failed. Review the output above.
    pause
    exit /b 1
  )
) else (
  echo DATABASE_URL is configured; automatic migration was skipped.
)

echo.
echo Starting HIGH TIMES TRADINGS at %APP_URL%
echo Keep this window open while you use the journal. Press Ctrl+C to stop.
echo.

rem Open the browser only after the health endpoint answers.
start "" powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 180; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 '%APP_URL%/api/health'; if ($r.StatusCode -eq 200) { Start-Process '%APP_URL%'; break } } catch {}; Start-Sleep -Seconds 1 }"

call npm run dev
set "EXITCODE=%ERRORLEVEL%"
echo.
if not "%EXITCODE%"=="0" echo The development server stopped with exit code %EXITCODE%.
pause
exit /b %EXITCODE%
