@echo off
rem Start de presentatie op Windows. Geen Python of Node nodig: de server staat klaar in bin\.
rem   start.bat             gsm als afstandsbediening via dezelfde wifi
rem   start.bat --tunnel    gsm via een wegwerp-tunnel van Cloudflare
rem   start.bat check       controleer talk\content.js en talk\SCRIPT.md
cd /d "%~dp0"
title Voxel-presentatie
if not exist "bin\talk-windows-amd64.exe" (
  echo De server ontbreekt: bin\talk-windows-amd64.exe. Pak de zip volledig uit en probeer opnieuw.
  pause
  exit /b 1
)
if /i "%~1"=="check" (
  "bin\talk-windows-amd64.exe" check
  exit /b %errorlevel%
)
"bin\talk-windows-amd64.exe" --open %*
echo.
echo De server is gestopt. Sluit dit venster.
pause
