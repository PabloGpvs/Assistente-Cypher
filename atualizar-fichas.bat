@echo off
cd /d "%~dp0"
title Assistente Cypher - atualizar fichas
node scripts\atualizar-fichas.js
if errorlevel 1 (
  echo.
  echo Algo deu errado. Copie a mensagem acima e mande para o Claude.
  pause
  exit /b 1
)
echo.
echo Pronto. Feche o servidor antigo, se estiver aberto, e inicie de novo com: npm.cmd run dev
pause
