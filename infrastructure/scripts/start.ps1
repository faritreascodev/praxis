# Con -Origen se abre también desde otros dispositivos por esa dirección HTTPS.
param([ValidatePattern('^https://[a-z0-9.-]+(:\d+)?$')][string]$Origen)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '../..')
if (!(Test-Path 'node_modules')) {
  pnpm.cmd install --frozen-lockfile
  if ($LASTEXITCODE) { throw 'Falló la instalación' }
}
if (!(Test-Path 'apps/api/.data/.configured') -and !$env:DATABASE_URL) {
  $env:ADMIN_EMAIL = Read-Host 'Correo para tu cuenta local'
  $password = Read-Host 'Contraseña de 12 a 128 caracteres' -AsSecureString
  try {
    $env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    pnpm.cmd --filter api run setup
    if ($LASTEXITCODE) { throw 'No se creó la cuenta. Comprueba el correo y la longitud de contraseña.' }
    New-Item -ItemType File 'apps/api/.data/.configured' | Out-Null
  } finally {
    Remove-Item Env:ADMIN_PASSWORD,Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
    $password.Dispose()
  }
}
if ($Origen) {
  $env:ORIGIN = "http://localhost:3100,$Origen"
  pnpm.cmd start
} else {
  pnpm.cmd dev
}

