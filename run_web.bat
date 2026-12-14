@echo off
setlocal EnableExtensions
set "WEB_ROOT=%~dp0"
cd /d "%WEB_ROOT%"

if /I "%~1"=="_api" goto service_api
if /I "%~1"=="_worker" goto service_worker
if /I "%~1"=="_recovery" goto service_recovery
if /I "%~1"=="_frontend" goto service_frontend

echo Starting PE-Claw Web on http://127.0.0.1:5173

set "PYTHONPATH=%WEB_ROOT%.venv\Lib\site-packages;%WEB_ROOT%src"
set "WEB_PYTHON="
if exist ".venv\Scripts\python.exe" (
  set "WEB_PYTHON=%WEB_ROOT%.venv\Scripts\python.exe"
  "%WEB_ROOT%.venv\Scripts\python.exe" -c "import fastapi, uvicorn, celery, redis, sqlalchemy, numpy, scipy, pandas, matplotlib" >nul 2>&1
  if errorlevel 1 set "WEB_PYTHON="
)
if not defined WEB_PYTHON (
  for /f "delims=" %%P in ('py -3.13 -c "import sys; print(sys.executable)" 2^>nul') do set "WEB_PYTHON=%%P"
)
if not defined WEB_PYTHON (
  for /f "delims=" %%P in ('py -3.12 -c "import sys; print(sys.executable)" 2^>nul') do set "WEB_PYTHON=%%P"
)
if not defined WEB_PYTHON (
  for /f "delims=" %%P in ('py -3.11 -c "import sys; print(sys.executable)" 2^>nul') do set "WEB_PYTHON=%%P"
)
if not defined WEB_PYTHON (
  echo ERROR: Python 3.11 or newer was not found. Install Python and its Windows py launcher.
  pause
  exit /b 1
)
"%WEB_PYTHON%" -c "import fastapi, uvicorn, celery, redis, sqlalchemy, numpy, scipy, pandas, matplotlib; import pe_claw_web.api.main" >nul 2>&1
if errorlevel 1 (
  echo ERROR: Python web dependencies are missing or incompatible.
  echo Install them with: py -3.13 -m pip install -e ".[web-test]"
  pause
  exit /b 1
)

where node.exe >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js 22.12 or newer was not found.
  pause
  exit /b 1
)
node.exe -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||(major===22&&minor>=12)?0:1)" >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js 22.12 or newer is required.
  pause
  exit /b 1
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm was not found. Reinstall Node.js with npm enabled.
  pause
  exit /b 1
)
if not exist "web\frontend\node_modules\vite\bin\vite.js" (
  echo Installing frontend dependencies from package-lock.json...
  call npm.cmd ci --prefix "%WEB_ROOT%web\frontend"
  if errorlevel 1 (
    echo ERROR: Frontend dependency installation failed.
    pause
    exit /b 1
  )
)

if not defined PE_CLAW_DATABASE_URL set "PE_CLAW_DATABASE_URL=sqlite:///pe_claw_jobs.db"
if not defined PE_CLAW_REDIS_URL set "PE_CLAW_REDIS_URL=redis://127.0.0.1:6379/0"
if not defined PE_CLAW_ARTIFACT_ROOT set "PE_CLAW_ARTIFACT_ROOT=outputs/web_jobs"

"%WEB_PYTHON%" -c "import redis; raise SystemExit(0 if redis.Redis.from_url('redis://127.0.0.1:6379/0', socket_connect_timeout=1).ping() else 1)" >nul 2>&1
if errorlevel 1 call :start_redis
if errorlevel 1 (
  echo ERROR: Redis is unavailable. Install Redis or Memurai, or set PE_CLAW_REDIS_SERVER.
  pause
  exit /b 1
)

call :ensure_api
call :ensure_worker
call :ensure_recovery
call :ensure_frontend
call :wait_for_api
if errorlevel 1 (
  echo ERROR: The API did not become ready on port 8000. Check the PE-Claw API window.
  pause
  exit /b 1
)
call :wait_for_frontend
if errorlevel 1 (
  echo ERROR: The frontend did not become ready on port 5173. Check the PE-Claw Frontend window.
  pause
  exit /b 1
)
echo.
echo PE-Claw Web is ready at http://127.0.0.1:5173
echo Keep the service windows open while using the application.
echo Close the service windows to stop their processes.
start "" "http://127.0.0.1:5173"
exit /b 0

:start_redis
set "WEB_REDIS="
if defined PE_CLAW_REDIS_SERVER if exist "%PE_CLAW_REDIS_SERVER%" set "WEB_REDIS=%PE_CLAW_REDIS_SERVER%"
if not defined WEB_REDIS for /f "delims=" %%R in ('where redis-server.exe 2^>nul') do if not defined WEB_REDIS set "WEB_REDIS=%%R"
if not defined WEB_REDIS for /f "delims=" %%R in ('where memurai.exe 2^>nul') do if not defined WEB_REDIS set "WEB_REDIS=%%R"
if not defined WEB_REDIS if exist "%TEMP%\pe-claw-redis-5.0.14.1\redis-server.exe" set "WEB_REDIS=%TEMP%\pe-claw-redis-5.0.14.1\redis-server.exe"
if not defined WEB_REDIS exit /b 1
echo Starting local Redis on 127.0.0.1:6379...
start "PE-Claw Redis" /min "%WEB_REDIS%" --port 6379 --bind 127.0.0.1 --save "" --appendonly no
for /l %%I in (1,1,15) do (
  "%WEB_PYTHON%" -c "import redis; raise SystemExit(0 if redis.Redis.from_url('redis://127.0.0.1:6379/0', socket_connect_timeout=1).ping() else 1)" >nul 2>&1
  if not errorlevel 1 goto redis_ready
  timeout /t 1 /nobreak >nul
)
exit /b 1
:redis_ready
exit /b 0

:ensure_api
curl.exe --silent --show-error --fail http://127.0.0.1:8000/api/v1/health >nul 2>&1
if not errorlevel 1 (
  echo Reusing the API already listening on port 8000.
  exit /b 0
)
echo Starting FastAPI...
start "PE-Claw API" cmd /k ""%WEB_ROOT%run_web.bat" _api"
exit /b 0

:ensure_worker
powershell.exe -NoProfile -Command "$p = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'python.exe' -and $_.CommandLine -match 'pe_claw_web.workers.celery_app.*worker' }; if ($p) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 (
  echo Reusing the Celery Worker already running.
  exit /b 0
)
echo Starting Celery Worker...
start "PE-Claw Worker" cmd /k ""%WEB_ROOT%run_web.bat" _worker"
exit /b 0

:ensure_recovery
powershell.exe -NoProfile -Command "$p = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'python.exe' -and $_.CommandLine -match 'pe_claw_web.jobs.maintenance recover --loop' }; if ($p) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 (
  echo Reusing the recovery loop already running.
  exit /b 0
)
echo Starting the recovery loop...
start "PE-Claw Recovery" cmd /k ""%WEB_ROOT%run_web.bat" _recovery"
exit /b 0

:ensure_frontend
curl.exe --silent --show-error --fail http://127.0.0.1:5173/ >nul 2>&1
if not errorlevel 1 (
  echo Reusing the frontend already listening on port 5173.
  exit /b 0
)
echo Starting Vite frontend...
start "PE-Claw Frontend" cmd /k ""%WEB_ROOT%run_web.bat" _frontend"
exit /b 0

:wait_for_api
for /l %%I in (1,1,30) do (
  curl.exe --silent --show-error --fail http://127.0.0.1:8000/api/v1/health >nul 2>&1
  if not errorlevel 1 exit /b 0
  timeout /t 1 /nobreak >nul
)
exit /b 1

:wait_for_frontend
for /l %%I in (1,1,30) do (
  curl.exe --silent --show-error --fail http://127.0.0.1:5173/ >nul 2>&1
  if not errorlevel 1 exit /b 0
  timeout /t 1 /nobreak >nul
)
exit /b 1

:service_api
"%WEB_PYTHON%" -m uvicorn pe_claw_web.api.main:app --host 127.0.0.1 --port 8000
exit /b %errorlevel%

:service_worker
"%WEB_PYTHON%" -m celery -A pe_claw_web.workers.celery_app:celery_app worker --pool=solo --loglevel=info
exit /b %errorlevel%

:service_recovery
"%WEB_PYTHON%" -m pe_claw_web.jobs.maintenance recover --loop
exit /b %errorlevel%

:service_frontend
cd /d "%WEB_ROOT%web\frontend"
call npm.cmd run dev
exit /b %errorlevel%
