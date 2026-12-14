@echo off
rem Opens the catalogue of the design system in the browser (decision 3 of docs/restructure-plan.md).
rem Double-click this file. It needs Node as package.json "engines" says. The first time it installs the packages (npm install).
rem It starts the Vite dev server, which starts the program's server with it, and opens the page; close this window to stop it.
cd /d "%~dp0"
set missing=
if not exist node_modules\vite\bin\vite.js set missing=1
if not exist server\node_modules\zod\package.json set missing=1
if defined missing (
  echo Installing packages, once...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node node_modules\vite\bin\vite.js --bypass-lock --open /
pause
