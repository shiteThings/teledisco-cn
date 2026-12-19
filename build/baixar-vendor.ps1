# Baixa os binários de apoio para vendor\ (rclone.exe e winfsp.msi), das páginas oficiais de Releases,
# com versão fixa e SHA-256 conferido. Usado pelo GitHub Actions e também para compilar no PC.
# Uso: powershell -ExecutionPolicy Bypass -File build\baixar-vendor.ps1
# Para atualizar: troque a versão, a URL e o SHA-256 (o do rclone confere com o SHA256SUMS oficial dele).
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest fica muito lento com a barra de progresso
$vendor = Join-Path $PSScriptRoot '..\vendor'
New-Item -ItemType Directory -Force $vendor | Out-Null

$RCLONE_VER = 'v1.76.1'
$RCLONE_ZIP = "rclone-$RCLONE_VER-windows-amd64"
$RCLONE_URL = "https://github.com/rclone/rclone/releases/download/$RCLONE_VER/$RCLONE_ZIP.zip"
$RCLONE_SHA = 'dd427474e0cdb8bf1461c742340c893f153ec7bede92e5c1c80659248ec1dfa8'

$WINFSP_URL = 'https://github.com/winfsp/winfsp/releases/download/v2.2/winfsp-2.2.26323.msi'
$WINFSP_SHA = '36ce01f9eedbbe6842b7fb4bedc79d7d4f71983e8aceb6877b46a07b331c7e19'

function Get-Conferido([string]$url, [string]$sha, [string]$destino) {
  $tmp = "$destino.download"
  Write-Host "Baixando $url"
  Invoke-WebRequest -Uri $url -OutFile $tmp -UseBasicParsing
  $h = (Get-FileHash -Algorithm SHA256 $tmp).Hash.ToLower()
  if ($h -ne $sha) { Remove-Item $tmp -Force; throw "SHA-256 diferente em $url`n  esperado: $sha`n  recebido: $h" }
  Move-Item $tmp $destino -Force
  Write-Host "  OK ($h)"
}

# rclone: vem em .zip; só o rclone.exe vai para vendor\
$zip = Join-Path $env:TEMP "$RCLONE_ZIP.zip"
Get-Conferido $RCLONE_URL $RCLONE_SHA $zip
$ext = Join-Path $env:TEMP "$RCLONE_ZIP-ext"
if (Test-Path $ext) { Remove-Item $ext -Recurse -Force }
Expand-Archive -Path $zip -DestinationPath $ext
Copy-Item (Join-Path $ext "$RCLONE_ZIP\rclone.exe") (Join-Path $vendor 'rclone.exe') -Force
Remove-Item $zip, $ext -Recurse -Force

Get-Conferido $WINFSP_URL $WINFSP_SHA (Join-Path $vendor 'winfsp.msi')

Write-Host "Pronto: vendor\rclone.exe ($RCLONE_VER) e vendor\winfsp.msi"
