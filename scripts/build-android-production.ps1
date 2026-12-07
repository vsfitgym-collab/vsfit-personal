$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$envFile = Join-Path $projectRoot '.env'
if (-not (Test-Path -LiteralPath $envFile)) {
  throw "Arquivo .env nao encontrado em $projectRoot"
}

$envValues = @{}
foreach ($line in Get-Content -LiteralPath $envFile) {
  if ($line -match '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
    $name = $matches[1]
    $value = $matches[2].Trim()
    if ($value.Length -ge 2 -and (
      ($value.StartsWith('"') -and $value.EndsWith('"')) -or
      ($value.StartsWith("'") -and $value.EndsWith("'"))
    )) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    $envValues[$name] = $value
  }
}

$supabaseUrl = $envValues['EXPO_PUBLIC_SUPABASE_URL']
$supabaseAnonKey = $envValues['EXPO_PUBLIC_SUPABASE_ANON_KEY']
$parsedUrl = $null
$hasValidUrl = -not [string]::IsNullOrWhiteSpace($supabaseUrl) -and
  [Uri]::TryCreate($supabaseUrl, [UriKind]::Absolute, [ref]$parsedUrl) -and
  $parsedUrl.Scheme -eq 'https'
if (-not $hasValidUrl -or
    [string]::IsNullOrWhiteSpace($supabaseAnonKey) -or
    $supabaseAnonKey.Length -lt 20) {
  throw 'EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY esta ausente ou invalida no .env.'
}

$easCli = @('eas-cli@28.2.0')

Write-Host 'Atualizando variaveis Supabase no ambiente EAS production...'
& npx @easCli env:set --name EXPO_PUBLIC_SUPABASE_URL --value $supabaseUrl --environment production --visibility sensitive --non-interactive
if ($LASTEXITCODE -ne 0) {
  throw 'Falha ao configurar EXPO_PUBLIC_SUPABASE_URL no EAS.'
}

& npx @easCli env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value $supabaseAnonKey --environment production --visibility sensitive --non-interactive
if ($LASTEXITCODE -ne 0) {
  throw 'Falha ao configurar EXPO_PUBLIC_SUPABASE_ANON_KEY no EAS.'
}

Write-Host 'Iniciando build Android de producao no EAS...'
$buildOutput = & npx @easCli build --platform android --profile production --clear-cache --wait --json
if ($LASTEXITCODE -ne 0) {
  throw 'O build EAS falhou. Consulte a saida acima para ver os detalhes.'
}

$builds = @(ConvertFrom-Json -InputObject ($buildOutput -join [Environment]::NewLine))
$build = $builds | Where-Object { $_.id } | Select-Object -First 1
if (-not $build) {
  throw 'O EAS nao retornou um build Android concluido.'
}

Write-Host 'Baixando o APK gerado...'
$downloadOutput = & npx @easCli build:download --build-id $build.id --json
if ($LASTEXITCODE -ne 0) {
  throw 'Falha ao baixar o APK do EAS.'
}

$download = ConvertFrom-Json -InputObject ($downloadOutput -join [Environment]::NewLine)
$downloadedApk = $download.path
if (-not $downloadedApk -or
    [IO.Path]::GetExtension($downloadedApk) -ne '.apk' -or
    -not (Test-Path -LiteralPath $downloadedApk -PathType Leaf)) {
  throw 'O EAS nao retornou um caminho valido para o APK baixado.'
}

$apkDestination = Join-Path $projectRoot 'app-release.apk'
$apkTemporary = Join-Path $projectRoot 'app-release.apk.tmp'
try {
  Copy-Item -LiteralPath $downloadedApk -Destination $apkTemporary -Force
  Move-Item -LiteralPath $apkTemporary -Destination $apkDestination -Force
}
finally {
  if (Test-Path -LiteralPath $apkTemporary) {
    Remove-Item -LiteralPath $apkTemporary -Force
  }
}

Write-Host "APK pronto: $apkDestination"
