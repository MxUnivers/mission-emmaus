# =============================================================================
#  Joyce Africa Shop - Deploiement du BACKEND (joyce-africa-shop-api)
#  -----------------------------------------------------------------------------
#  En une commande : zippe le backend (SANS node_modules ni .env), l'envoie en
#  SSH, le dezippe sur le serveur et redemarre pm2.
#  (Fichier volontairement en ASCII pur pour eviter tout probleme d'encodage
#   avec Windows PowerShell.)
# =============================================================================

$ErrorActionPreference = 'Stop'
$ScriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $ScriptDir 'deploy.config.ps1'

Write-Host "=== Deploiement BACKEND (dossier portable) ===" -ForegroundColor Cyan

# --- 1) Charger / demander la configuration serveur --------------------------
if (Test-Path $ConfigPath) { . $ConfigPath; Write-Host "Config chargee : $ConfigPath" -ForegroundColor DarkGray }

# Dossier LOCAL a deployer : par defaut le PARENT du dossier 'deploy'
# (tu places donc le dossier 'deploy' A L'INTERIEUR du backend de ton projet).
# Surchargeable via $LocalDir dans deploy.config.ps1.
if (-not $LocalDir) { $LocalDir = Split-Path -Parent $ScriptDir }
if (-not (Test-Path $LocalDir)) { Write-Host "Dossier a deployer introuvable : $LocalDir" -ForegroundColor Red; exit 1 }
if (-not (Test-Path (Join-Path $LocalDir 'package.json'))) {
  Write-Host "Attention : aucun package.json dans '$LocalDir' - est-ce bien le dossier backend ?" -ForegroundColor Yellow
}
Write-Host "Dossier a deployer : $LocalDir" -ForegroundColor DarkGray

function Ask($current, $label, $default) {
  if ($current) { return $current }
  $suffix = ''
  if ($default) { $suffix = " [$default]" }
  $v = Read-Host "$label$suffix"
  if (-not $v -and $default) { return $default }
  return $v
}

$SshHost   = Ask $SshHost   "Hote/serveur SSH (ex: 123.45.67.89 ou ssh.mon-serveur.com)" $null
$SshUser   = Ask $SshUser   "Utilisateur SSH (ex: root ou u123456)" $null
$SshPort   = Ask $SshPort   "Port SSH" "22"
$RemoteDir = Ask $RemoteDir "Chemin du backend sur le serveur (ex: /home/$SshUser/joyce-africa-shop-api)" $null
$Pm2App    = Ask $Pm2App    "Nom de l'app pm2" "joyce-africa-shop-api"

if (-not $SshHost -or -not $SshUser -or -not $RemoteDir) {
  Write-Host "Configuration incomplete. Abandon." -ForegroundColor Red; exit 1
}

# Parametres du conteneur Podman (surchargeables dans deploy.config.ps1)
if (-not $ImageName)     { $ImageName = 'joyceafricashop:latest' }
if (-not $ContainerName) { $ContainerName = 'joyceafricashop' }
if (-not $PortMap)       { $PortMap = '5002:5000' }   # hote:conteneur
if (-not $AppPort)       { $AppPort = '5000' }        # PORT dans le conteneur
if (-not $NodeEnv)       { $NodeEnv = 'production' }

# --- 2) Fabriquer le zip (exclut node_modules, .env, logs, fichiers de diag) --
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$stage = Join-Path $env:TEMP "jas-deploy-$stamp"
$tar   = Join-Path $env:TEMP "jas-backend-$stamp.tgz"
Write-Host "Preparation des fichiers..." -ForegroundColor Yellow

# On exclut aussi le dossier 'deploy' lui-meme ($ScriptDir) : il contient
# deploy.config.ps1 (avec eventuellement le mot de passe) -> ne JAMAIS l'envoyer.
$null = robocopy $LocalDir $stage /E /NFL /NDL /NJH /NJS /NP `
  /XD "node_modules" ".git" "backups" "logs" "test" "$ScriptDir" `
  /XF ".env" ".env.*" "*.log" "_diag_*.js" "_fix_*.js"
if ($LASTEXITCODE -ge 8) { Write-Host "Erreur de copie (robocopy $LASTEXITCODE)" -ForegroundColor Red; exit 1 }

# On utilise tar (dispo sous Windows 10/11 ET Linux) : chemins en '/', pas de
# probleme d'antislash comme avec Compress-Archive/unzip.
if (Test-Path $tar) { Remove-Item $tar -Force }
tar -czf $tar -C $stage .
if ($LASTEXITCODE -ne 0) { Write-Host "Erreur de creation de l'archive (tar $LASTEXITCODE)" -ForegroundColor Red; exit 1 }
$sizeMB = [math]::Round((Get-Item $tar).Length / 1MB, 2)
Write-Host "Archive creee : $tar ($sizeMB Mo)" -ForegroundColor Green

# --- 3) Detecter PuTTY (pscp/plink) pour un mot de passe saisi une seule fois -
$pscpCmd  = Get-Command pscp.exe  -ErrorAction SilentlyContinue
$plinkCmd = Get-Command plink.exe -ErrorAction SilentlyContinue
$pscp  = if ($pscpCmd)  { $pscpCmd.Source }  else { $null }
$plink = if ($plinkCmd) { $plinkCmd.Source } else { $null }
$usePutty = $pscp -and $plink

$remoteTmp = "/tmp/jas-backend-$stamp.tgz"

$remoteCmd = @"
set -e
mkdir -p '$RemoteDir'
tar -xzf '$remoteTmp' -C '$RemoteDir'
rm -f '$remoteTmp'
cd '$RemoteDir'
echo '--- Build de l image (podman) ---'
podman build --no-cache -t $ImageName .
echo '--- (Re)demarrage du conteneur ---'
podman run -d --replace --name $ContainerName --env-file .env -p $PortMap -e NODE_ENV=$NodeEnv -e PORT=$AppPort localhost/$ImageName
echo '--- Conteneur actif ---'
podman ps --filter name=$ContainerName
"@

# SSH passe la commande au shell de connexion (par exemple zsh). Encoder le
# script evite la conversion CRLF et les differences de quoting entre shells.
$remoteScript = $remoteCmd.Replace("`r`n", "`n").Replace("`r", "`n")
$encodedScript = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($remoteScript))
$remoteCommand = "echo $encodedScript | base64 -d | bash"

Write-Host ""
Write-Host "Connexion au serveur $SshUser@${SshHost}:$SshPort" -ForegroundColor Cyan

if ($usePutty) {
  # Mot de passe : soit renseigne dans deploy.config.ps1 (`$SshPassword),
  # soit saisi une fois (masque) ici. Transmis a pscp/plink.
  if ($SshPassword) {
    $pw = $SshPassword
    Write-Host "(Mot de passe pris depuis deploy.config.ps1)" -ForegroundColor DarkGray
  } else {
    $sec = Read-Host "Mot de passe SSH" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    $pw   = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
  try {
    Write-Host "Envoi de l'archive..." -ForegroundColor Yellow
    & $pscp -P $SshPort -pw $pw $tar "$SshUser@${SshHost}:$remoteTmp"
    if ($LASTEXITCODE -ne 0) { throw "Echec de l'envoi (pscp)" }
    Write-Host "Deploiement sur le serveur..." -ForegroundColor Yellow
    & $plink -ssh -P $SshPort -pw $pw "$SshUser@$SshHost" $remoteCommand
    if ($LASTEXITCODE -ne 0) { throw "Echec des commandes distantes (plink)" }
  } finally { $pw = $null }
}
else {
  # OpenSSH integre : le mot de passe est demande (2 fois : envoi puis execution).
  # NB : OpenSSH ne permet pas d'injecter un mot de passe depuis un fichier ; si
  # tu as renseigne `$SshPassword, installe PuTTY pour qu'il soit utilise, sinon
  # tape-le simplement quand il est demande (ou configure une cle SSH).
  if ($SshPassword) { Write-Host "(Astuce : installe PuTTY pour utiliser le mot de passe de deploy.config.ps1 automatiquement.)" -ForegroundColor DarkGray }
  Write-Host "(PuTTY non detecte - OpenSSH sera utilise ; le mot de passe sera demande 2 fois)" -ForegroundColor DarkGray
  Write-Host "Envoi de l'archive..." -ForegroundColor Yellow
  scp -P $SshPort $tar "$SshUser@${SshHost}:$remoteTmp"
  if ($LASTEXITCODE -ne 0) { Write-Host "Echec de l'envoi (scp)" -ForegroundColor Red; exit 1 }
  Write-Host "Deploiement sur le serveur..." -ForegroundColor Yellow
  ssh -p $SshPort "$SshUser@$SshHost" $remoteCommand
  if ($LASTEXITCODE -ne 0) { Write-Host "Echec des commandes distantes (ssh)" -ForegroundColor Red; exit 1 }
}

# --- 4) Nettoyage local ------------------------------------------------------
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $tar -Force -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "[OK] Deploiement backend termine." -ForegroundColor Green
Write-Host "     Verifie : $SshUser@$SshHost -> podman ps" -ForegroundColor DarkGray
