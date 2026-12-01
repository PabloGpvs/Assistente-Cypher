@echo off
cd /d "%~dp0"
title Assistente Cypher
node scripts\configurar-banco.js
if errorlevel 1 (
  echo.
  echo Algo deu errado. Copie a mensagem acima e mande para o Claude.
  pause
  exit /b 1
)
echo.
echo Iniciando o servidor em http://localhost:3000 ...
npm run dev
pause
