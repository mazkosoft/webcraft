@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 20 or later is required. Install it from https://nodejs.org/.
 pause
 exit /b 1
)
set "PORT=4294"
node scripts\server.mjs --open
if errorlevel 1 (
 echo This review server did not start. If port 4294 is in use, leave your existing editor alone and use the alternate launch command in README-review.md.
 pause
 exit /b 1
)
