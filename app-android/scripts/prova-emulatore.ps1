# prova-emulatore.ps1 — prova l'app del telefono (TMS Scheda) sul telefono virtuale PRIMA di pubblicare.
# Lo lancia «PROVA_APK.bat» (doppio clic, nella cartella del progetto). 01/12/2026, Marco: «crei un bat che prova
# l'app android così che la possa osservare emulata prima di pubblicare».
#   1. crea l'APK di prova dalla pagina di adesso (app-android\web) in dist\prova\: non tocca quello da pubblicare;
#   2. accende l'emulatore TMS_Prova (Android 15, in D:\Android-build\avd), se non è già acceso, e aspetta che sia pronto;
#   3. installa l'APK (sopra quello di prima: i dati della prova restano) e apre l'app.
# Con -SenzaCrea salta il punto 1 e installa l'ultimo APK di prova già fatto.
param([switch]$SenzaCrea)
$ErrorActionPreference = 'Stop'
$QUI = Split-Path -Parent $PSScriptRoot          # cartella app-android
Set-Location $QUI
function Passo($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }
$APP = 'com.trainingmonitorsystem.scheda'

# l'SDK con l'emulatore (D:\AndroidSdk) e il telefono virtuale
$sdk = @($env:ANDROID_SDK_ROOT, $env:ANDROID_HOME, 'D:\AndroidSdk', 'D:\Android-SDK', (Join-Path $env:LOCALAPPDATA 'Android\Sdk')) |
  Where-Object { $_ -and (Test-Path (Join-Path $_ 'emulator\emulator.exe')) } | Select-Object -First 1
if (-not $sdk) { throw "Non trovo l'emulatore di Android (cercato in D:\AndroidSdk e AppData\Android\Sdk)" }
$emu = Join-Path $sdk 'emulator\emulator.exe'
$adb = Join-Path $sdk 'platform-tools\adb.exe'
if (-not (Test-Path $adb)) { throw "Non trovo adb.exe in $sdk\platform-tools" }
if (-not $env:ANDROID_AVD_HOME) { $env:ANDROID_AVD_HOME = 'D:\Android-build\avd' }
# l'emulatore cerca l'immagine del telefono nell'SDK: senza ANDROID_SDK_ROOT guardava D:\Android-SDK (quello della
# compilazione, senza immagini) e si chiudeva subito con «Cannot find AVD system path» (01/12/2026)
$env:ANDROID_SDK_ROOT = $sdk
if (-not (Test-Path (Join-Path $env:ANDROID_AVD_HOME 'TMS_Prova.ini'))) { throw "Non trovo il telefono virtuale TMS_Prova in $env:ANDROID_AVD_HOME" }

# 1. l'APK di prova
$versione = (Get-Content package.json -Raw | ConvertFrom-Json).version
$apk = Join-Path $QUI "dist\prova\TMS-Scheda-$versione-prova.apk"
if (-not $SenzaCrea) {
  Passo "Creo l'APK di prova $versione dalla pagina di adesso"
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'build-apk.ps1') -Prova
  if ($LASTEXITCODE -ne 0) { throw "creazione dell'APK di prova non riuscita" }
}
if (-not (Test-Path $apk)) { throw "Non trovo $apk (lancia senza -SenzaCrea)" }

# 2. l'emulatore
Passo "Telefono virtuale TMS_Prova"
# adb scrive avvisi normali sull'errore standard («daemon not running; starting now»): passa da cmd, così
# PowerShell non li scambia per errori
function Adb([string]$argomenti) { & cmd /c "`"$adb`" $argomenti 2>nul" }
Adb 'start-server' | Out-Null
$p = $null
$acceso = (Adb 'devices') -match '^emulator-\d+\s+device'
if (-not $acceso) {
  Write-Host "Lo accendo: la prima volta ci mette un paio di minuti."
  $log = Join-Path $env:TEMP 'tms-emulatore.txt'
  # anche ANDROID_HOME: l'emulatore guarda prima quello, e sul PC di Marco punta all'SDK della compilazione
  # (D:\Android-SDK, senza immagini). Si cambia solo qui, dopo la compilazione dell'APK.
  $env:ANDROID_HOME = $sdk
  $p = Start-Process -FilePath $emu -ArgumentList @('-avd', 'TMS_Prova', '-no-snapshot-save') -RedirectStandardOutput $log -PassThru
} else { Write-Host "già acceso" }
$fine = (Get-Date).AddMinutes(5)
do {
  Start-Sleep -Seconds 3
  if ($p -and $p.HasExited) {
    Get-Content $log -ErrorAction SilentlyContinue | Select-Object -Last 8 | ForEach-Object { Write-Host $_ }
    throw "L'emulatore si è chiuso subito: i suoi messaggi sono qui sopra"
  }
  $pronto = ((Adb 'shell getprop sys.boot_completed') -join '').Trim()
  if ((Get-Date) -gt $fine) { throw "Il telefono virtuale non finisce di accendersi: chiudilo e riprova" }
  Write-Host -NoNewline '.'
} while ($pronto -ne '1')
Write-Host " pronto"

# 3. installa e apri
Passo "Installo TMS Scheda $versione (prova) e la apro"
& $adb install -r -d $apk
if ($LASTEXITCODE -ne 0) { throw "installazione non riuscita (se c'è un'app firmata con un'altra chiave, disinstallala dal telefono virtuale)" }
& $adb shell am force-stop $APP | Out-Null
& $adb shell monkey -p $APP -c android.intent.category.LAUNCHER 1 | Out-Null

Write-Host "`nFATTO." -ForegroundColor Green
Write-Host "TMS Scheda $versione (prova) è aperta sul telefono virtuale: usala col mouse come un telefono."
Write-Host "Senza il collegamento col TMS sul PC c'è solo la schermata di benvenuto: da lì Impostazioni (Lingua, La mia palestra);"
Write-Host "per una scheda vera collega il telefono virtuale dal TMS (Impostazioni > Telefono collegato) col codice del cliente."
Write-Host "La pagina si ispeziona da Chrome sul PC: chrome://inspect. Il telefono virtuale lo chiudi dalla sua finestra."
