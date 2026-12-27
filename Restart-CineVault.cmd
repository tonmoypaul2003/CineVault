@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-CineVault.ps1" -Restart %*
if errorlevel 1 (
  pause
  exit /b 1
)
