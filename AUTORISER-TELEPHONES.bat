@echo off
rem Autorise les telephones du meme reseau a joindre le jeu (port 3000). A lancer une seule fois.
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
powershell -NoProfile -Command "Remove-NetFirewallRule -DisplayName 'Mamelons d or' -ErrorAction SilentlyContinue; New-NetFirewallRule -DisplayName 'Mamelons d or' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet -Profile Any | Select-Object DisplayName,Enabled,Action"
echo.
echo Si tu vois "Mamelons d or  True  Allow", c'est bon. Sinon, envoie une photo de cette fenetre.
pause
