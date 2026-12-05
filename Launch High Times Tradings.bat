@echo off
setlocal EnableExtensions
title HIGH TIMES TRADINGS - Local Development

rem Keep the port in step with the dev script in apps/web/package.json. The name is
rem not PORT on purpose: a child process would inherit that and Next.js would read it.
set "HTT_PORT=3100"
set "APP_URL=http://127.0.0.1:%HTT_PORT%"
rem State that must come only from this run, never from an inherited environment.
set "CLEAN_CACHE="

rem This launcher works both inside the project folder and directly next to it.
set "PROJECT=%~dp0"
if not exist "%PROJECT%package.json" if exist "%PROJECT%HIGH-TIMES-JOURNAL\package.json" set "PROJECT=%PROJECT%HIGH-TIMES-JOURNAL\"
if not exist "%PROJECT%package.json" if exist "%PROJECT%HIGH TIMES TRADINGS JOURNAL\package.json" set "PROJECT=%PROJECT%HIGH TIMES TRADINGS JOURNAL\"
if not exist "%PROJECT%package.json" goto :noProject
cd /d "%PROJECT%" || goto :noProject

where node >nul 2>&1 || goto :noTools
where npm >nul 2>&1 || goto :noTools
where powershell >nul 2>&1 || goto :noTools

rem The one health test, shared by the startup probe and the browser hand-off.
rem Only the journal's own JSON answer counts, so an unrelated 200 is not adopted.
set "HEALTH=function Test-Htt { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 ($env:APP_URL + '/api/health'); return ($r.StatusCode -eq 200 -and ($r.Content | ConvertFrom-Json).status -eq 'ok') } catch { return $false } }; "

rem One probe answers everything: no listener (2), already running (0), a stale
rem server of this project holding the port without answering (10), a stranger (3),
rem or our own server that would not stop (11).
rem Only a Next.js process from this folder is ever stopped, so the "next" test
rem has to stay in step with the "dev" script in apps/web/package.json.
echo Checking for an instance on port %HTT_PORT%...
powershell -NoProfile -Command "%HEALTH%$c = Get-NetTCPConnection -LocalPort ([int]$env:HTT_PORT) -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $c) { exit 2 }; if (Test-Htt) { exit 0 }; Start-Sleep -Seconds 2; if (Test-Htt) { exit 0 }; Start-Sleep -Seconds 2; if (Test-Htt) { exit 0 }; $c = Get-NetTCPConnection -LocalPort ([int]$env:HTT_PORT) -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $c) { exit 2 }; $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess); if (-not $p -or $p.Name -ne 'node.exe' -or -not $p.CommandLine -or $p.CommandLine.IndexOf($env:PROJECT, [StringComparison]::OrdinalIgnoreCase) -lt 0 -or $p.CommandLine -notmatch 'next') { exit 3 }; & taskkill /PID $p.ProcessId /T /F 2>&1 | Out-Null; for ($i = 0; $i -lt 30; $i++) { if (-not (Get-NetTCPConnection -LocalPort ([int]$env:HTT_PORT) -State Listen -ErrorAction SilentlyContinue)) { exit 10 }; Start-Sleep -Milliseconds 500 }; exit 11"
if not errorlevel 1 goto :running
if errorlevel 11 goto :stuck
if errorlevel 10 goto :reclaimed
if errorlevel 3 goto :busy
goto :launch

:reclaimed
echo Stopped the previous HIGH TIMES TRADINGS server on port %HTT_PORT% and starting a fresh one.
echo.
set "CLEAN_CACHE=1"

:launch
rem A reclaimed server and a cache with no route manifest both leave a tree that
rem cannot be trusted, so one place decides to rebuild it.
if exist "apps\web\.next" if not exist "apps\web\.next\routes-manifest.json" set "CLEAN_CACHE=1"
if defined CLEAN_CACHE if exist "apps\web\.next" (
  echo Rebuilding the development cache...
  rmdir /S /Q "apps\web\.next"
)

if not exist ".env" if exist ".env.example" (
  copy /Y ".env.example" ".env" >nul
  echo Created local .env from .env.example
)

if not exist "node_modules" (
  echo Installing dependencies from package-lock.json...
  call npm install
  if errorlevel 1 goto :installFailed
)

rem Only the embedded database is migrated here; an external one is left alone.
rem A commented, empty or shell-style "export DATABASE_URL=" still means embedded.
set "EXTERNAL_DB="
if exist ".env" (
  powershell -NoProfile -Command "if (Select-String -Path ($env:PROJECT + '.env') -Pattern '^\s*(export\s+)?DATABASE_URL\s*=\s*\S' -Quiet) { exit 0 } else { exit 1 }"
  if not errorlevel 1 set "EXTERNAL_DB=1"
)
if defined EXTERNAL_DB (
  echo DATABASE_URL is configured; automatic migration was skipped.
) else (
  echo Applying local database migrations...
  call npm run db:migrate
  if errorlevel 1 goto :migrateFailed
)

echo.
echo Starting HIGH TIMES TRADINGS at %APP_URL%
echo Keep this window open while you use the journal. Press Ctrl+C to stop.
echo.

rem Open the browser only once the health endpoint answers.
start "" powershell -NoProfile -WindowStyle Hidden -Command "%HEALTH%for ($i = 0; $i -lt 120; $i++) { if (Test-Htt) { Start-Process $env:APP_URL; exit 0 }; Start-Sleep -Seconds 1 }"

call npm run dev
set "EXITCODE=%ERRORLEVEL%"
echo.
if not "%EXITCODE%"=="0" echo The development server stopped with exit code %EXITCODE%.
pause
exit /b %EXITCODE%

:running
echo HIGH TIMES TRADINGS is already running at %APP_URL%
start "" "%APP_URL%"
exit /b 0

:stuck
echo.
echo ERROR: A server holding port %HTT_PORT% could not be stopped.
echo Port %HTT_PORT% is held by:
netstat -ano | findstr /R /C:":%HTT_PORT% .*LISTENING"
echo Close the window running it, or end it with taskkill /PID n /T /F
echo where n is the last number above.
pause
exit /b 1

:busy
echo.
echo ERROR: Port %HTT_PORT% is already in use by another program.
echo Port %HTT_PORT% is held by:
netstat -ano | findstr /R /C:":%HTT_PORT% .*LISTENING"
echo Close the window that started it, or end it with taskkill /PID n /T /F
echo where n is the last number above. To use another port, change HTT_PORT and
echo the dev script in apps/web/package.json.
pause
exit /b 1

:noProject
echo.
echo ERROR: Could not find the HIGH TIMES TRADINGS project.
echo Looked in:
echo   "%~dp0"
echo   "%~dp0HIGH TIMES TRADINGS JOURNAL"
echo.
echo Keep this launcher inside the project folder or directly next to it.
pause
exit /b 1

:noTools
echo.
echo ERROR: Node.js, npm and Windows PowerShell must all be available on PATH.
echo Install Node.js 22 LTS, then run this launcher again.
pause
exit /b 1

:installFailed
echo.
echo ERROR: npm install failed. Review the output above.
pause
exit /b 1

:migrateFailed
echo.
echo ERROR: Local database migration failed. Review the output above.
pause
exit /b 1
