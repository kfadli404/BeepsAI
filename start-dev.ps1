param(
    [switch]$NoAiService
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$uvicorn = Join-Path $root "backend\.venv\Scripts\uvicorn.exe"
$frontendModules = Join-Path $root "frontend\node_modules"

if (-not (Test-Path $uvicorn)) {
    Write-Host "ERROR: Virtual environment backend belum ditemukan di $uvicorn" -ForegroundColor Red
    exit 1
}
if (-not (Test-Path $frontendModules)) {
    Write-Host "ERROR: node_modules frontend belum ditemukan. Jalankan 'npm install' di folder frontend." -ForegroundColor Red
    exit 1
}

function Start-ServiceWindow {
    param(
        [string]$Title,
        [string]$WorkDir,
        [string]$Command
    )
    $wrapped = "`$Host.UI.RawUI.WindowTitle = '$Title'; Set-Location '$WorkDir'; $Command"
    Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $wrapped
}

Write-Host "Menyalakan service Beeps AI..." -ForegroundColor Cyan

Start-ServiceWindow `
    -Title "Beeps AI - Backend (8000)" `
    -WorkDir (Join-Path $root "backend") `
    -Command ".\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"

if (-not $NoAiService) {
    Start-ServiceWindow `
        -Title "Beeps AI - AI Service (8001)" `
        -WorkDir (Join-Path $root "ai-service") `
        -Command "..\backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8001"
}

Start-ServiceWindow `
    -Title "Beeps AI - Frontend (3000)" `
    -WorkDir (Join-Path $root "frontend") `
    -Command "npm run dev"

Write-Host ""
Write-Host "Semua service sudah dijalankan di jendela terminal masing-masing:" -ForegroundColor Green
Write-Host "  Frontend (Demo)       : http://localhost:3000"
Write-Host "  Frontend (Patroli Web): http://localhost:3000/patroli-web"
Write-Host "  Backend API           : http://127.0.0.1:8000/health"
if (-not $NoAiService) {
    Write-Host "  AI Service (Swagger)  : http://127.0.0.1:8001/docs"
}
Write-Host ""
Write-Host "Tips: Gunakan '.\start-dev.ps1 -NoAiService' jika AI Service sudah di-deploy ke Cloud Run." -ForegroundColor DarkGray
