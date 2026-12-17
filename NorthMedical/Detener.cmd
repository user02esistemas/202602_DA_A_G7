@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Servidor.ps1" -Detener
if errorlevel 1 pause
