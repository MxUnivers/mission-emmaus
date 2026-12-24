@echo off
REM ============================================================================
REM  Joyce Africa Shop - Deploiement BACKEND (double-cliquable)
REM  Lance le script PowerShell qui : zippe le backend (sans node_modules/.env),
REM  l'envoie en SSH, le dezippe sur le serveur et redemarre pm2.
REM  Il te demandera ton mot de passe SSH au moment du deploiement.
REM ============================================================================
setlocal
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy-backend.ps1"
set "EXITCODE=%ERRORLEVEL%"

echo.
if "%EXITCODE%"=="0" (
  echo [OK] Deploiement termine.
) else (
  echo [ERREUR] Le deploiement a echoue ^(code %EXITCODE%^).
)
echo.
pause
endlocal
