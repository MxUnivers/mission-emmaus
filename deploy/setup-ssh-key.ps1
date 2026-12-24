# =============================================================================
#  Joyce Africa Shop - Installation d'une CLE SSH (a faire UNE seule fois)
#  -----------------------------------------------------------------------------
#  Objectif : ne plus JAMAIS taper de mot de passe lors des deploiements.
#  Ce script :
#    1) cree une cle SSH sur ton PC (si elle n'existe pas),
#    2) installe la cle publique sur le serveur (mot de passe demande UNE fois),
#    3) apres ca, deploy-backend.cmd se connecte sans mot de passe.
#  (Fichier en ASCII pur pour eviter tout probleme d'encodage.)
# =============================================================================

$ErrorActionPreference = 'Stop'
$ScriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $ScriptDir 'deploy.config.ps1'

Write-Host "=== Installation cle SSH - Joyce Africa Shop ===" -ForegroundColor Cyan
if (Test-Path $ConfigPath) { . $ConfigPath; Write-Host "Config chargee : $ConfigPath" -ForegroundColor DarkGray }

function Ask($current, $label, $default) {
  if ($current) { return $current }
  $suffix = ''
  if ($default) { $suffix = " [$default]" }
  $v = Read-Host "$label$suffix"
  if (-not $v -and $default) { return $default }
  return $v
}

$SshHost = Ask $SshHost "Hote/serveur SSH (ex: 186.240.147.223)" $null
$SshUser = Ask $SshUser "Utilisateur SSH (ex: root)" $null
$SshPort = Ask $SshPort "Port SSH" "22"
if (-not $SshHost -or -not $SshUser) { Write-Host "Infos serveur incompletes. Abandon." -ForegroundColor Red; exit 1 }

# --- 1) Creer la cle si absente ---------------------------------------------
$sshDir = Join-Path $HOME ".ssh"
if (-not (Test-Path $sshDir)) { New-Item -ItemType Directory -Path $sshDir | Out-Null }
$key = Join-Path $sshDir "id_ed25519"
if (-not (Test-Path $key)) {
  Write-Host "Generation d'une nouvelle cle SSH." -ForegroundColor Yellow
  Write-Host "IMPORTANT : quand il demande 'Enter passphrase', appuie 2 fois sur Entree (AUCUNE phrase)." -ForegroundColor Yellow
  ssh-keygen -t ed25519 -f $key
  if (-not (Test-Path $key)) { Write-Host "Echec de ssh-keygen." -ForegroundColor Red; exit 1 }
} else {
  Write-Host "Cle existante detectee : $key" -ForegroundColor DarkGray
}

$pubPath = "$key.pub"
if (-not (Test-Path $pubPath)) { Write-Host "Cle publique introuvable ($pubPath)." -ForegroundColor Red; exit 1 }

# --- 2) Installer la cle publique sur le serveur (mot de passe UNE fois) ------
Write-Host ""
Write-Host "Installation de la cle sur $SshUser@$SshHost (ton mot de passe sera demande UNE fois)" -ForegroundColor Cyan

$remote = "umask 077; mkdir -p ~/.ssh; cat >> ~/.ssh/authorized_keys; chmod 600 ~/.ssh/authorized_keys; echo CLE_INSTALLEE"
Get-Content $pubPath | ssh -p $SshPort "$SshUser@$SshHost" $remote
if ($LASTEXITCODE -ne 0) {
  Write-Host "Echec de l'installation de la cle." -ForegroundColor Red
  Write-Host "Verifie que le mot de passe root est correct et que la connexion par mot de passe est autorisee sur le serveur." -ForegroundColor Yellow
  exit 1
}

Write-Host ""
Write-Host "[OK] Cle installee. Les prochains deploiements ne demanderont plus de mot de passe." -ForegroundColor Green
Write-Host "     Tu peux maintenant lancer deploy-backend.cmd." -ForegroundColor DarkGray
Write-Host "     (Conseil : dans deploy.config.ps1, remets un # devant la ligne \$SshPassword.)" -ForegroundColor DarkGray
