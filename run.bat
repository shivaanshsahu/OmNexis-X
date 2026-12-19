@echo off
setlocal EnableExtensions
title CivicResolve Launcher

rem ============================================================================
rem  CivicResolve (GOV-01) / CIVIX AI - Single-File Windows Launcher
rem  Usage: Double-click run.bat, or run "run.bat [--no-browser]" from terminal
rem ============================================================================

cd /d "%~dp0"
set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"
set "VENV_DIR=%BACKEND_DIR%\.venv"
set "VENV_PY=%VENV_DIR%\Scripts\python.exe"
set "OPEN_BROWSER=1"
if /I "%~1"=="--no-browser" set "OPEN_BROWSER=0"

echo.
echo  ============================================================
echo   CivicResolve ^(GOV-01^) / CIVIX AI Launcher
echo  ============================================================
echo.

rem ----------------------------------------------------------------------------
rem 1. Verify project layout and .env
rem ----------------------------------------------------------------------------
if not exist "%BACKEND_DIR%\app\main.py" (
    echo [ERROR] Could not find backend\app\main.py under "%ROOT_DIR%".
    goto :fail
)
if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Could not find frontend\package.json under "%ROOT_DIR%".
    goto :fail
)

if not exist "%ROOT_DIR%\.env" (
    if exist "%ROOT_DIR%\.env.example" (
        copy /Y "%ROOT_DIR%\.env.example" "%ROOT_DIR%\.env" >nul
        echo [WARN] Created .env from .env.example. Add your NVIDIA NIM keys and
        echo        ADMIN_USERNAME / ADMIN_PASSWORD in .env for full AI and admin features.
    ) else (
        echo [WARN] No .env file found at repo root.
    )
) else (
    echo [OK] Found .env at repo root.
)

rem ----------------------------------------------------------------------------
rem 2. Locate uv (optional, fastest) and prepare backend\.venv
rem ----------------------------------------------------------------------------
set "UV_EXE="
where uv >nul 2>&1
if not errorlevel 1 (
    for /f "delims=" %%I in ('where uv 2^>nul') do if not defined UV_EXE set "UV_EXE=%%I"
)
if not defined UV_EXE if exist "%USERPROFILE%\.local\bin\uv.exe" set "UV_EXE=%USERPROFILE%\.local\bin\uv.exe"

if exist "%VENV_PY%" (
    "%VENV_PY%" -c "import sys" >nul 2>&1
    if errorlevel 1 (
        echo [WARN] Existing backend\.venv appears broken. Recreating...
        rmdir /S /Q "%VENV_DIR%" >nul 2>&1
    )
)

if exist "%VENV_PY%" goto :check_py_deps

echo [SETUP] Creating Python virtual environment in backend\.venv...

if defined UV_EXE (
    "%UV_EXE%" venv --python 3.12 --seed "%VENV_DIR%"
    if not errorlevel 1 goto :check_py_deps
    echo [INFO] Retrying uv venv without --seed...
    "%UV_EXE%" venv --python 3.12 "%VENV_DIR%"
    if not errorlevel 1 goto :check_py_deps
    echo [INFO] Retrying uv venv with default available Python...
    "%UV_EXE%" venv --seed "%VENV_DIR%"
    if not errorlevel 1 goto :check_py_deps
    "%UV_EXE%" venv "%VENV_DIR%"
    if not errorlevel 1 goto :check_py_deps
)

set "SYS_PY="
set "SYS_PY_ARG="
call :try_py "py" "-3.12"
if not defined SYS_PY call :try_py "py" "-3.13"
if not defined SYS_PY call :try_py "py" "-3.11"
if not defined SYS_PY call :try_py "py" "-3"
if not defined SYS_PY call :try_py "%APPDATA%\uv\python\cpython-3.12-windows-x86_64-none\python.exe" ""
if not defined SYS_PY call :try_py "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" ""
if not defined SYS_PY call :try_py "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" ""
if not defined SYS_PY call :try_py "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" ""
if not defined SYS_PY call :try_py "%LOCALAPPDATA%\Python\bin\python.exe" ""
if not defined SYS_PY call :try_py "python" ""
if not defined SYS_PY call :try_py "python3" ""

if not defined SYS_PY (
    echo [ERROR] No working Windows Python 3 interpreter found ^(skipped Windows Store stub and MSYS2^).
    echo         Install Python 3.12 from https://www.python.org/downloads/ or install uv.
    goto :fail
)

echo [INFO] Using Python interpreter: %SYS_PY% %SYS_PY_ARG%
if defined SYS_PY_ARG (
    "%SYS_PY%" %SYS_PY_ARG% -m venv "%VENV_DIR%"
) else (
    "%SYS_PY%" -m venv "%VENV_DIR%"
)
if errorlevel 1 (
    echo [ERROR] Failed to create backend\.venv.
    goto :fail
)

:check_py_deps
"%VENV_PY%" -c "import fastapi, uvicorn, sqlalchemy, pydantic, dotenv, multipart, httpx, openai" >nul 2>&1
if not errorlevel 1 (
    echo [OK] Backend Python dependencies ready.
    goto :check_node
)

echo [SETUP] Installing backend dependencies from backend\requirements.txt...
if defined UV_EXE (
    "%UV_EXE%" pip install --python "%VENV_PY%" -r "%BACKEND_DIR%\requirements.txt"
    if not errorlevel 1 goto :verify_py_deps
    echo [WARN] uv pip install failed; falling back to venv pip...
)
"%VENV_PY%" -m pip --version >nul 2>&1
if errorlevel 1 (
    echo [WARN] pip in backend\.venv is missing or corrupted. Repairing with ensurepip...
    for /d %%D in ("%VENV_DIR%\Lib\site-packages\pip*") do rmdir /S /Q "%%D" >nul 2>&1
    "%VENV_PY%" -m ensurepip --upgrade
    if errorlevel 1 (
        echo [ERROR] Failed to repair pip in backend\.venv. Delete backend\.venv and retry.
        goto :fail
    )
)
"%VENV_PY%" -m pip install -r "%BACKEND_DIR%\requirements.txt"
if errorlevel 1 (
    echo [ERROR] Failed to install backend Python dependencies.
    goto :fail
)

:verify_py_deps
"%VENV_PY%" -c "import fastapi, uvicorn, sqlalchemy, pydantic, dotenv, multipart, httpx, openai" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Backend dependencies installed but failed import verification.
    goto :fail
)
echo [OK] Backend Python dependencies installed and verified.

rem ----------------------------------------------------------------------------
rem 3. Verify Node.js / npm and install frontend dependencies if needed
rem ----------------------------------------------------------------------------
:check_node
where node >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\nodejs\node.exe" (
        set "PATH=C:\Program Files\nodejs;%PATH%"
    )
)
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install Node.js LTS from https://nodejs.org/
    goto :fail
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm.cmd not found in PATH. Reinstall Node.js LTS from https://nodejs.org/
    goto :fail
)

if exist "%FRONTEND_DIR%\node_modules\.bin\vite.cmd" (
    echo [OK] Frontend node_modules ready.
    goto :check_ports
)

echo [SETUP] Installing frontend dependencies in frontend\...
pushd "%FRONTEND_DIR%"
call npm.cmd install
set "NPM_ERR=%errorlevel%"
popd
if not "%NPM_ERR%"=="0" (
    echo [ERROR] npm install failed in frontend\.
    goto :fail
)
echo [OK] Frontend dependencies installed.

rem ----------------------------------------------------------------------------
rem 4. Check ports 8000 (backend) and 5173 (frontend)
rem ----------------------------------------------------------------------------
:check_ports
set "START_BACKEND=1"
"%VENV_PY%" -c "import socket,sys; s=socket.socket(); s.settimeout(0.5); r=s.connect_ex(('127.0.0.1',8000)); s.close(); sys.exit(0 if r==0 else 1)" >nul 2>&1
if errorlevel 1 goto :check_frontend_port

"%VENV_PY%" -c "import json,sys,urllib.request; o=urllib.request.build_opener(urllib.request.ProxyHandler({})); d=json.loads(o.open('http://127.0.0.1:8000/api/health',timeout=2).read().decode()); sys.exit(0 if d.get('status')=='ok' else 1)" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Port 8000 is already in use by another process. Free port 8000 and retry.
    goto :fail
)
echo [OK] Backend is already running on http://localhost:8000
set "START_BACKEND=0"

:check_frontend_port
set "START_FRONTEND=1"
"%VENV_PY%" -c "import socket; c=socket.create_connection(('localhost',5173),0.5); c.close()" >nul 2>&1
if errorlevel 1 goto :launch_servers

"%VENV_PY%" -c "import sys,urllib.request; o=urllib.request.build_opener(urllib.request.ProxyHandler({})); body=o.open('http://localhost:5173/',timeout=4).read().decode('utf-8','ignore'); sys.exit(0 if 'CIVIX' in body else 1)" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Port 5173 is already in use by another process. Free port 5173 and retry.
    goto :fail
)
echo [OK] Frontend is already running on http://localhost:5173
set "START_FRONTEND=0"

rem ----------------------------------------------------------------------------
rem 5. Launch backend & frontend in dedicated console windows
rem ----------------------------------------------------------------------------
:launch_servers
if "%START_BACKEND%"=="1" (
    echo [START] Launching FastAPI backend on http://localhost:8000 ...
    start "CivicResolve Backend (Port 8000)" /D "%BACKEND_DIR%" cmd /k ""%VENV_PY%" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
)

if "%START_FRONTEND%"=="1" (
    echo [START] Launching Vite frontend on http://localhost:5173 ...
    start "CivicResolve Frontend (Port 5173)" /D "%FRONTEND_DIR%" cmd /k "npm.cmd run dev"
)

rem ----------------------------------------------------------------------------
rem 6. Wait for both servers to become ready (up to 45 seconds)
rem ----------------------------------------------------------------------------
echo [WAIT] Waiting for backend and frontend to respond...
set /a WAIT_COUNT=0
set "BACKEND_OK=0"
set "FRONTEND_OK=0"

:wait_loop
if "%BACKEND_OK%"=="0" (
    "%VENV_PY%" -c "import json,sys,urllib.request; o=urllib.request.build_opener(urllib.request.ProxyHandler({})); d=json.loads(o.open('http://127.0.0.1:8000/api/health',timeout=2).read().decode()); sys.exit(0 if d.get('status')=='ok' else 1)" >nul 2>&1
    if not errorlevel 1 set "BACKEND_OK=1"
)
if "%FRONTEND_OK%"=="0" (
    "%VENV_PY%" -c "import sys,urllib.request; o=urllib.request.build_opener(urllib.request.ProxyHandler({})); body=o.open('http://localhost:5173/',timeout=4).read().decode('utf-8','ignore'); sys.exit(0 if 'CIVIX' in body else 1)" >nul 2>&1
    if not errorlevel 1 set "FRONTEND_OK=1"
)
if "%BACKEND_OK%%FRONTEND_OK%"=="11" goto :ready

set /a WAIT_COUNT+=1
if %WAIT_COUNT% GEQ 45 (
    echo.
    if "%BACKEND_OK%"=="0" echo [ERROR] Backend did not respond on http://localhost:8000/api/health within 45s.
    if "%BACKEND_OK%"=="0" echo         Check the "CivicResolve Backend ^(Port 8000^)" window for errors.
    if "%FRONTEND_OK%"=="0" echo [ERROR] Frontend did not respond on http://localhost:5173 within 45s.
    if "%FRONTEND_OK%"=="0" echo         Check the "CivicResolve Frontend ^(Port 5173^)" window for errors.
    goto :fail
)
ping -n 2 127.0.0.1 >nul
goto :wait_loop

:ready
echo.
echo  ============================================================
echo   CivicResolve is RUNNING
echo  ============================================================
echo   Frontend    : http://localhost:5173
echo   Backend API : http://localhost:8000/api
echo   Health      : http://localhost:8000/api/health
echo   API Docs    : http://localhost:8000/docs
echo.
"%VENV_PY%" -c "import json,urllib.request; o=urllib.request.build_opener(urllib.request.ProxyHandler({})); d=json.loads(o.open('http://127.0.0.1:8000/api/health',timeout=3).read().decode()); k=d.get('nvidia_keys_configured',{}); print('   DB Dialect  :', d.get('database_dialect')); print('   NIM Keys    :', ', '.join(f'{n}={k.get(n)}' for n in ('intake','retrieval','routing','vision','pool_count','default')))" 2>nul
echo.
echo   To stop the app: close the Backend and Frontend windows
echo   ^(or press Ctrl+C in each window^).
echo  ============================================================
echo.

if "%OPEN_BROWSER%"=="1" start "" "http://localhost:5173"
pause
exit /b 0

rem ----------------------------------------------------------------------------
rem Subroutine: test whether a Python command is a real Windows CPython with venv
rem ----------------------------------------------------------------------------
:try_py
set "_CAND=%~1"
set "_ARG=%~2"
if not "%_ARG%"=="" goto :try_py_with_arg
if exist "%_CAND%" goto :try_py_exec_noarg
where "%_CAND%" >nul 2>&1
if errorlevel 1 exit /b 0
:try_py_exec_noarg
"%_CAND%" -c "import sys, venv; e=sys.executable.lower(); sys.exit(0 if ('windowsapps' not in e and 'msys' not in e and 'ucrt64' not in e) else 1)" >nul 2>&1
if errorlevel 1 exit /b 0
set "SYS_PY=%_CAND%"
set "SYS_PY_ARG="
exit /b 0
:try_py_with_arg
where "%_CAND%" >nul 2>&1
if errorlevel 1 exit /b 0
"%_CAND%" %_ARG% -c "import sys, venv; e=sys.executable.lower(); sys.exit(0 if ('windowsapps' not in e and 'msys' not in e and 'ucrt64' not in e) else 1)" >nul 2>&1
if errorlevel 1 exit /b 0
set "SYS_PY=%_CAND%"
set "SYS_PY_ARG=%_ARG%"
exit /b 0

:fail
echo.
echo  Launcher exited with an error. Press any key to close...
pause >nul
exit /b 1
