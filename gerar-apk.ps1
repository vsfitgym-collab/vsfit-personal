
$ErrorActionPreference = "Stop"

# ==========================================
# CONFIGURACOES
# ==========================================

$ProjectPath = "C:\Users\lslp3\workspace\vsfit-personal\VSFIT Personal"
$FinalApk = Join-Path $ProjectPath "app-release.apk"
$TempApk = Join-Path $env:TEMP "vsfit-personal-production.apk"

Write-Host ""
Write-Host "==========================================" -ForegroundColor Red
Write-Host "       VSFIT PERSONAL - BUILD APK" -ForegroundColor White
Write-Host "==========================================" -ForegroundColor Red
Write-Host ""

# ==========================================
# 1. VERIFICAR PASTA DO PROJETO
# ==========================================

if (!(Test-Path $ProjectPath)) {
    throw "Pasta do projeto nao encontrada: $ProjectPath"
}

Set-Location $ProjectPath

Write-Host "[1/6] Pasta do projeto encontrada." -ForegroundColor Green

# ==========================================
# 2. VERIFICAR EAS.JSON
# ==========================================

$EasFile = Join-Path $ProjectPath "eas.json"

if (!(Test-Path $EasFile)) {
    throw "eas.json nao encontrado. Configure o EAS antes de continuar."
}

$EasConfig = Get-Content $EasFile -Raw | ConvertFrom-Json

if (!$EasConfig.build.production) {
    throw "Perfil production nao encontrado no eas.json."
}

if ($EasConfig.build.production.android.buildType -ne "apk") {
    throw "O perfil production precisa ter android.buildType = apk."
}

Write-Host "[2/6] Perfil production configurado para APK." -ForegroundColor Green

# ==========================================
# 3. VERIFICAR DEPENDENCIAS
# ==========================================

if (!(Test-Path (Join-Path $ProjectPath "node_modules"))) {
    Write-Host "Instalando dependencias..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) {
        throw "Falha ao instalar dependencias."
    }
}

# ==========================================
# 4. VERIFICAR EAS CLI
# ==========================================

Write-Host "[3/6] Verificando EAS CLI..." -ForegroundColor Yellow

npx eas-cli --version

if ($LASTEXITCODE -ne 0) {
    throw "Nao foi possivel executar o EAS CLI."
}

# ==========================================
# 5. GERAR BUILD DE PRODUCAO
# ==========================================

Write-Host ""
Write-Host "[4/6] Iniciando build Android de PRODUCAO..." -ForegroundColor Cyan
Write-Host "Aguarde a compilacao terminar." -ForegroundColor Yellow
Write-Host ""

npx eas-cli build --platform android --profile production

if ($LASTEXITCODE -ne 0) {
    throw "A build falhou. Consulte as mensagens do EAS."
}

# ==========================================
# 6. BAIXAR E ORGANIZAR APK
# ==========================================

Write-Host ""
Write-Host "[5/6] Baixando o APK da build mais recente..." -ForegroundColor Cyan

if (Test-Path $TempApk) {
    Remove-Item $TempApk -Force
}

# O eas-cli 28 removeu --latest/--path do build:download e ainda pergunta qual
# APK abrir quando o artefato traz debug e release. Entao consultamos a lista
# de builds, baixamos o .tar.gz e ficamos so com o app-release.apk.
#
# O npx escreve avisos do npm em stderr. No PowerShell 5.1, com
# $ErrorActionPreference = "Stop", isso vira erro fatal e derruba o script,
# entao esta consulta roda com a preferencia em Continue e o resultado e
# conferido pelo exit code.
$PreviousPreference = $ErrorActionPreference
$ErrorActionPreference = 'Continue'

$BuildsRaw = (npx eas-cli build:list --platform android --limit 1 --non-interactive --json | Out-String)
$BuildListExit = $LASTEXITCODE

$ErrorActionPreference = $PreviousPreference

if ($BuildListExit -ne 0) {
    throw "Falha ao consultar as builds do EAS."
}

$JsonStart = $BuildsRaw.IndexOf('[')

if ($JsonStart -lt 0) {
    throw "Falha ao consultar as builds do EAS."
}

$Build = ($BuildsRaw.Substring($JsonStart) | ConvertFrom-Json) | Select-Object -First 1

if (!$Build) {
    throw "Nenhuma build Android encontrada."
}

if ($Build.status -ne 'FINISHED') {
    throw "A build mais recente ainda nao terminou (status: $($Build.status))."
}

$ArtifactUrl = $Build.artifacts.applicationArchiveUrl

if (!$ArtifactUrl) {
    throw "A build $($Build.id) nao tem APK disponivel."
}

$CommitLabel = if ($Build.gitCommitHash) { $Build.gitCommitHash.Substring(0, 7) } else { 'sem commit' }
Write-Host "Build $($Build.id) - commit $CommitLabel" -ForegroundColor DarkGray

$TempTgz = Join-Path $env:TEMP "vsfit-personal-production.tar.gz"
$TempDir = Join-Path $env:TEMP "vsfit-personal-apk"

Remove-Item $TempTgz -Force -ErrorAction SilentlyContinue
Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue

$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri $ArtifactUrl -OutFile $TempTgz -ErrorAction Stop
New-Item -ItemType Directory -Force $TempDir | Out-Null
tar -xzf $TempTgz -C $TempDir

if ($LASTEXITCODE -ne 0) {
    throw "Falha ao extrair o APK baixado."
}

$Extracted = Get-ChildItem $TempDir -Recurse -Filter 'app-release.apk' -ErrorAction SilentlyContinue | Select-Object -First 1

if (!$Extracted) {
    $Extracted = Get-ChildItem $TempDir -Recurse -Filter '*.apk' -ErrorAction SilentlyContinue | Select-Object -First 1
}

if (!$Extracted) {
    throw "O arquivo APK nao foi encontrado apos o download."
}

Copy-Item $Extracted.FullName $TempApk -Force
Remove-Item $TempTgz -Force -ErrorAction SilentlyContinue
Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue

if (!(Test-Path $TempApk)) {
    throw "O arquivo APK nao foi encontrado apos o download."
}

Write-Host "[6/6] Movendo APK para a pasta do projeto..." -ForegroundColor Cyan

if (Test-Path $FinalApk) {
    Remove-Item $FinalApk -Force
}

Move-Item -Path $TempApk -Destination $FinalApk -Force

Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
Write-Host "        BUILD CONCLUIDA COM SUCESSO" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host ""
Write-Host "APK salvo em:" -ForegroundColor White
Write-Host $FinalApk -ForegroundColor Yellow
Write-Host ""

$FileInfo = Get-Item $FinalApk
Write-Host "Tamanho: $([math]::Round($FileInfo.Length / 1MB, 2)) MB" -ForegroundColor White
Write-Host ""
