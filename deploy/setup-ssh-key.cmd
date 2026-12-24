@echo off
REM ============================================================================
REM  Joyce Africa Shop - Installer la cle SSH (a faire UNE seule fois)
REM  Apres ca, deploy-backend.cmd ne demandera plus de mot de passe.
REM ============================================================================
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-ssh-key.ps1"
echo.
pause
endlocal
