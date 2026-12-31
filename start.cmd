@echo off
rem Starts The Common Library. The first run creates the Python environment and builds the room.
setlocal
cd /d "%~dp0"
rem Package and model caches stay inside the project so they count toward the storage limit.
set "PIP_CACHE_DIR=%CD%\.cache\pip"
set "HF_HOME=%CD%\.cache\huggingface"
set "npm_config_cache=%CD%\.cache\npm"
if not exist .venv\Scripts\python.exe (
  py -3.11 -m venv .venv || goto failed
)
fc /b requirements.txt .venv\installed.txt >nul 2>&1
if errorlevel 1 (
  .venv\Scripts\python -m pip install --disable-pip-version-check -r requirements.txt || goto failed
  copy /y requirements.txt .venv\installed.txt >nul
)
call :room
if errorlevel 1 echo The room could not be built. The plain catalogue still works.
.venv\Scripts\python -m commonlibrary.service %*
if errorlevel 1 goto failed
exit /b 0
:room
where npm >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found, so the room cannot be built.
  exit /b 1
)
fc /b web\package-lock.json web\node_modules\installed.json >nul 2>&1
if errorlevel 1 (
  call npm --prefix web ci --no-audit --no-fund --no-update-notifier || exit /b 1
  copy /y web\package-lock.json web\node_modules\installed.json >nul
)
call npm --prefix web run build --silent -- --logLevel warn || exit /b 1
exit /b 0
:failed
echo The library could not start. See the message above.
pause
exit /b 1
