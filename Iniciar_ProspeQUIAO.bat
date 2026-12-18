@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js nao encontrado. Instale a versao LTS em https://nodejs.org
  pause
  exit /b 1
)
echo Iniciando ProspeQUIAO CRM em http://127.0.0.1:3456 ...
start "" "http://127.0.0.1:3456"
node server.js
pause
