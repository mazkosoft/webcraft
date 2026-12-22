@echo off
setlocal
if not exist "%~dp0app\server.cjs" (
  >&2 echo Webcraft files are missing. Extract the entire package to a new writable folder.
  exit /b 1
)
cd /d "%~dp0app" || exit /b 1
node --version >nul 2>&1
if errorlevel 1 (
  >&2 echo Webcraft cannot start: Node.js is not available in this command window.
  >&2 echo Install Node.js for Windows ^(LTS, version 20 or newer^).
  >&2 echo Close and reopen your command window, then run node --version to check.
  >&2 echo After it reports version 20 or newer, double-click START.cmd again.
  >&2 echo Press any key to close this window.
  pause >nul
  exit /b 1
)
set "WEBCRAFT_STUDY_PORT=remember"
echo Webcraft local editor
echo Open the loopback address printed below.
node server.cjs
exit /b %errorlevel%
