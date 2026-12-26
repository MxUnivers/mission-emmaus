param([Parameter(Mandatory=$true)][string]$Release)
$ErrorActionPreference='Stop'
if($Release -notmatch '^r[0-9]{14}-[a-f0-9]{8}$'){throw 'Identifiant de version invalide.'}
$directory=Join-Path $PSScriptRoot ('local-releases/'+$Release)
$manifest=Get-Content -LiteralPath (Join-Path $directory 'manifest.json') -Raw | ConvertFrom-Json
$archive=Join-Path $directory 'api.tgz'
if($manifest.release -ne $Release -or $manifest.apiSourceSha256 -notmatch '^[a-f0-9]{64}$' -or
  $manifest.apiArchiveSha256 -notmatch '^[a-f0-9]{64}$' -or
  (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $manifest.apiArchiveSha256){
  throw 'Archive ou manifeste invalide.'
}
$remote='/tmp/emmaus-verify-'+$Release
$marker=[guid]::NewGuid().ToString('N')
$ssh=Join-Path $PSScriptRoot '.ssh-session.ps1'
$created=$false
try{
  & $ssh -RemoteCommand "umask 077; mkdir -m 700 -- '$remote' && printf '%s\n' '$marker' > '$remote/.verify-marker'"
  $created=$true
  & $ssh -UploadFile $archive -RemoteUploadPath ($remote+'/bundle.tgz')
  $check="set -eu; grep -qx '$marker' '$remote/.verify-marker'; printf '%s  %s\n' '$($manifest.apiArchiveSha256)' '$remote/bundle.tgz' | sha256sum -c -; mkdir '$remote/source'; tar -xzf '$remote/bundle.tgz' -C '$remote/source'; cd '$remote/source'; python3 -B deploy/verify-private-production.py '$Release' '$($manifest.apiSourceSha256)'"
  & $ssh -RemoteCommand $check
}finally{
  if($created){
    # Le marqueur limite le nettoyage au répertoire créé par cette exécution.
    & $ssh -RemoteCommand "if [ -f '$remote/.verify-marker' ] && grep -qx '$marker' '$remote/.verify-marker'; then rm -rf -- '$remote'; else exit 1; fi"
  }
}
