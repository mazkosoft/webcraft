@echo off
setlocal
if not exist "%~dp0..\START.cmd" (
  >&2 echo Webcraft startup file is missing. Extract the entire package and run its START.cmd.
  exit /b 1
)
call "%~dp0..\START.cmd"
exit /b %errorlevel%
