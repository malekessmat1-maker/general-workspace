<#
  Era AI on Windows: one-shot setup.

  Installs what's missing (Git, Node.js), downloads Era (production code), installs it, sets up a private local
  database, turns every Rushes feature on, makes Era start by itself at every login, and opens it at
  http://localhost:3100. Safe to run again: it updates Era to the newest production code and keeps your accounts.

  Run it from a normal (not Administrator) PowerShell window:
      powershell -ExecutionPolicy Bypass -File .\setup-era-windows.ps1

  Nothing is pushed anywhere and live Era isn't touched: this copy has its own database on this PC.
  Generated from scripts/local/setup-era-windows.template.ps1 + era-local.mjs (node scripts/local/build-windows-setup.mjs).
#>
param(
  [string]$Folder = (Join-Path $HOME 'era-local'),
  [string]$Branch = 'claude/vibrant-pascal-ikc1qk'
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Repo = 'https://github.com/malekessmat1-maker/general-workspace.git'
$Port = 3100
$TaskName = 'Era AI (local)'

function Step([string]$m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Note([string]$m) { Write-Host "    $m" }
function Fail([string]$m) {
  Write-Host "`nSetup stopped: $m" -ForegroundColor Red
  Read-Host 'Press Enter to close'
  exit 1
}
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Have([string]$c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Run([string]$exe, [string[]]$argv) {
  & $exe @argv
  if ($LASTEXITCODE -ne 0) { Fail "'$exe $($argv -join ' ')' failed (exit code $LASTEXITCODE)." }
}
function Winget-Install([string]$id, [string]$name, [string]$url) {
  if (-not (Have 'winget')) { Fail "$name is missing and winget isn't available. Install $name from $url, then run this again." }
  Note "Installing $name with winget..."
  & winget install --id $id -e --source winget --accept-package-agreements --accept-source-agreements --silent
  Refresh-Path
}

# -- 1. Git and Node.js -----------------------------------------------------------------------------------------------
Step 'Checking Git and Node.js'
if (-not (Have 'git')) { Winget-Install 'Git.Git' 'Git' 'https://git-scm.com/download/win' }
if (-not (Have 'git')) { Fail 'Git still is not available. Close this window, open a new PowerShell and run the script again.' }

function Node-Ok {
  if (-not (Have 'node')) { return $false }
  try { return ([version]((& node --version).Trim().TrimStart('v')) -ge [version]'20.9.0') } catch { return $false }
}
if (-not (Node-Ok)) { Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js LTS' 'https://nodejs.org' }
if (-not (Node-Ok)) { Fail 'Node.js 20.9 or newer is needed. Close this window, open a new PowerShell and run the script again (or install it from https://nodejs.org).' }
$Node = (Get-Command node).Source
$Npm = Join-Path (Split-Path $Node) 'npm.cmd'
if (-not (Test-Path $Npm)) { $Npm = 'npm.cmd' }
Note "Git $((& git --version) -replace 'git version ','') and Node $(& node --version)"

# -- 2. Stop an Era that is already running ---------------------------------------------------------------------------
New-Item -ItemType Directory -Force -Path $Folder | Out-Null
$Helper = Join-Path $Folder 'era-local.mjs'
if (Test-Path $Helper) {
  Step 'Stopping the running Era (it restarts at the end)'
  & $Node $Helper stop | Out-Null
  Start-Sleep -Seconds 3
}

# Earlier tests may have forwarded localhost:3100/3210/3211 to another computer. That blocks Era on this PC.
$proxies = (& netsh interface portproxy show all) | Out-String
if ($proxies -match '\b(3100|3210|3211)\b') {
  Step 'Removing the old forwarding of localhost to another computer (Windows asks for your OK)'
  $cmds = foreach ($p in 3100, 3210, 3211) {
    "netsh interface portproxy delete v4tov4 listenaddress=127.0.0.1 listenport=$p"
    "netsh interface portproxy delete v6tov4 listenaddress=::1 listenport=$p"
  }
  try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile', '-Command', ($cmds -join '; ') }
  catch { Fail "Couldn't remove it. In an Administrator PowerShell run: netsh interface portproxy reset   Then run this script again." }
}

# -- 3. Download or update Era ----------------------------------------------------------------------------------------
$Src = Join-Path $Folder 'general-workspace'
$App = Join-Path $Src 'era-ai'
& git config --global core.longpaths true
if (Test-Path (Join-Path $Src '.git')) {
  Step 'Updating Era to the newest production code'
  Run git @('-C', $Src, 'fetch', '--depth', '1', 'origin', $Branch)
  Run git @('-C', $Src, 'checkout', '-f', '-B', 'local/era-all', 'FETCH_HEAD')
} else {
  Step 'Downloading Era (production code)'
  Run git @('clone', '--depth', '1', '--filter=blob:none', '--sparse', '--single-branch', '--branch', $Branch, $Repo, $Src)
  Run git @('-C', $Src, 'sparse-checkout', 'set', 'era-ai')
  Run git @('-C', $Src, 'checkout', '-B', 'local/era-all')
}
# This copy must never push (pushing production would deploy live Era).
& git -C $Src config remote.origin.pushurl 'no-push://this-copy-never-pushes'
Note "Code: $((& git -C $Src log -1 --format='%h %s'))"

# -- 4. Install the app -----------------------------------------------------------------------------------------------
$lock = Join-Path $App 'package-lock.json'
$stamp = Join-Path $App 'node_modules\.era-lock-hash'
$hash = (Get-FileHash $lock -Algorithm SHA256).Hash
if (-not (Test-Path $stamp) -or (Get-Content $stamp -Raw).Trim() -ne $hash) {
  Step 'Installing the app (takes a few minutes the first time)'
  Push-Location $App
  & $Npm ci --no-audit --no-fund
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0) { Fail 'npm ci failed. Scroll up for the reason (often the internet connection), then run this again.' }
  Set-Content -Path $stamp -Value $hash
} else {
  Step 'App already installed and up to date'
}

# -- 5a. The local database program ------------------------------------------------------------------------------------
# Convex's own downloader can stall on slow connections with no error, so fetch the backend here with curl (retries,
# resumes, and gives up on a stalled transfer) into the folder era-local.mjs points Convex at.
$cxVersion = $null
try { $cxVersion = (Invoke-RestMethod 'https://version.convex.dev/v1/local_backend_version' -TimeoutSec 30).version } catch { }
if ($cxVersion) {
  $cxDir = Join-Path $Folder "convex-home\convex\binaries\$cxVersion"   # era-local.mjs points Convex here
  $cxExe = Join-Path $cxDir 'convex-local-backend.exe'
  if (-not (Test-Path $cxExe)) {
    Step "Downloading the local database program ($cxVersion, about 100 MB)"
    $zip = Join-Path $env:TEMP "convex-local-backend-$cxVersion.zip"
    $url = "https://github.com/convex/convex-backend/releases/download/$cxVersion/convex-local-backend-x86_64-pc-windows-msvc.zip"
    $ok = $false
    # A copy brought in by hand (for a very slow connection): era-local\convex-dl\convex-local-backend-<version>.zip[.000, .001, ...]
    $parts = @(Get-ChildItem (Join-Path $Folder 'convex-dl') -Filter "convex-local-backend-$cxVersion.zip*" -ErrorAction SilentlyContinue | Sort-Object Name)
    if ($parts.Count -gt 0) {
      Note "Using the copy in $(Join-Path $Folder 'convex-dl')"
      $out = [IO.File]::Create($zip)
      try { foreach ($p in $parts) { $in = [IO.File]::OpenRead($p.FullName); try { $in.CopyTo($out) } finally { $in.Dispose() } } } finally { $out.Dispose() }
      $ok = $true
    }
    for ($i = 1; $i -le 5 -and -not $ok; $i++) {
      & curl.exe -L --fail --retry 3 --speed-time 60 --speed-limit 2000 -C - -o $zip $url
      $ok = ($LASTEXITCODE -eq 0)
      if (-not $ok) { Note "Download interrupted, retrying ($i of 5)..."; Start-Sleep -Seconds 5 }
    }
    if (-not $ok) { Fail 'Could not download the local database program. Check the internet connection and run this again.' }
    $tmp = Join-Path $env:TEMP "convex-local-backend-$cxVersion"
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Expand-Archive -Path $zip -DestinationPath $tmp -Force
    New-Item -ItemType Directory -Force -Path $cxDir | Out-Null
    Copy-Item (Join-Path $tmp 'convex-local-backend.exe') $cxExe -Force
    Remove-Item $tmp, $zip -Recurse -Force -ErrorAction SilentlyContinue
  } else {
    Step "Local database program already downloaded ($cxVersion)"
  }
  # Convex also wants its dashboard (about 6 MB) before it starts a local deployment: same treatment.
  $dashDir = Join-Path $Folder 'convex-home\convex\dashboard'
  $dashCfg = Join-Path $dashDir 'config.json'
  $dashOk = $false
  try { $dashOk = ((Get-Content $dashCfg -Raw | ConvertFrom-Json).version -eq $cxVersion) -and (Test-Path (Join-Path $dashDir 'out')) } catch { }
  if (-not $dashOk) {
    Step 'Downloading the local database dashboard'
    $dzip = Join-Path $env:TEMP "convex-dashboard-$cxVersion.zip"
    $local = Join-Path $Folder "convex-dl\dashboard-$cxVersion.zip"
    if (Test-Path $local) { Copy-Item $local $dzip -Force; $got = $true } else {
      $got = $false
      for ($i = 1; $i -le 5 -and -not $got; $i++) {
        & curl.exe -L --fail --retry 3 --speed-time 60 --speed-limit 1000 -C - -o $dzip "https://github.com/convex/convex-backend/releases/download/$cxVersion/dashboard.zip"
        $got = ($LASTEXITCODE -eq 0)
      }
    }
    if ($got) {
      Remove-Item (Join-Path $dashDir 'out') -Recurse -Force -ErrorAction SilentlyContinue
      New-Item -ItemType Directory -Force -Path $dashDir | Out-Null
      Expand-Archive -Path $dzip -DestinationPath (Join-Path $dashDir 'out') -Force
      [IO.File]::WriteAllText($dashCfg, "{`"version`":`"$cxVersion`"}", (New-Object Text.UTF8Encoding $false))
      Remove-Item $dzip -Force -ErrorAction SilentlyContinue
    } else { Note "Couldn't download the dashboard; Convex will try itself." }
  }
} else {
  Note "Couldn't ask Convex for its latest version; letting Convex download it itself."
}

# -- 5b. The runner, and the local database ---------------------------------------------------------------------------
Step 'Setting up the private local database and turning every feature on'
$HelperSource = @'
__ERA_LOCAL_MJS__
'@
[IO.File]::WriteAllText($Helper, $HelperSource, (New-Object Text.UTF8Encoding $false))
& $Node $Helper setup
if ($LASTEXITCODE -ne 0) { Fail "The local database didn't start. See $(Join-Path $Folder 'logs\convex.log')." }

# A short command for everyday use:  %USERPROFILE%\era-local\era codes
Set-Content -Path (Join-Path $Folder 'era.cmd') -Encoding ASCII -Value "@`"$Node`" `"$Helper`" %*"

# -- 6. Start at every login ------------------------------------------------------------------------------------------
Step 'Making Era start by itself at every login'
$Vbs = Join-Path $Folder 'start-era.vbs'
$vbsText = @"
' Starts Era AI hidden (no window). Made by setup-era-windows.ps1.
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "$Folder"
sh.Run """$Node"" ""$Helper"" run", 0, False
"@
Set-Content -Path $Vbs -Value $vbsText -Encoding ASCII
$startupLink = Join-Path ([Environment]::GetFolderPath('Startup')) 'Era AI (local).vbs'
$how = $null
try {
  $me = "$env:USERDOMAIN\$env:USERNAME"
  $action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$Vbs`"" -WorkingDirectory $Folder
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User $me
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero)
  $principal = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
  Remove-Item $startupLink -ErrorAction SilentlyContinue
  $how = "the scheduled task '$TaskName'"
} catch {
  # Some PCs don't let a normal user add login tasks: the Startup folder does the same job.
  Copy-Item $Vbs $startupLink -Force
  $how = 'your Startup folder'
}
Note "Era starts at login through $how."

# -- 7. Start now and open it -----------------------------------------------------------------------------------------
Step "Starting Era (the first start compiles the app: allow a few minutes)"
Start-Process wscript.exe -ArgumentList "`"$Vbs`""
$deadline = (Get-Date).AddMinutes(15)
$up = $false
while (-not $up -and (Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 5
  try { Invoke-WebRequest "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 180 | Out-Null; $up = $true }
  catch { if ($_.Exception.Response) { $up = $true } }
}
if (-not $up) { Fail "Era didn't answer on http://localhost:$Port yet. Look at $(Join-Path $Folder 'logs') (next.log, convex.log)." }
Start-Process "http://localhost:$Port/signup"

# -- 8. For the merge: the face detector file from Rushes, if this PC has it ------------------------------------------
$face = Join-Path $HOME 'rushes-7.3.0\rushes\src\vision\facefinder.bin'
$faceNote = $null
if (Test-Path $face) {
  $desk = [Environment]::GetFolderPath('Desktop')
  Copy-Item $face (Join-Path $desk 'facefinder.bin') -Force
  $faceNote = "Copied Rushes' facefinder.bin to your Desktop. Please send it to Malek (the Era merge needs it)."
}

Write-Host ''
Write-Host 'Era AI is running at http://localhost:3100' -ForegroundColor Green
Write-Host "  Sign up there. The confirmation code isn't emailed: get it with   $Folder\era codes"
Write-Host "  Give your account credits:   $Folder\era credits you@example.com 1000"
Write-Host "  Unlock every plan feature:   $Folder\era unlock you@example.com"
Write-Host "  Stop it until next login:    $Folder\era stop"
Write-Host "  Logs: $Folder\logs"
if ($faceNote) { Write-Host "  $faceNote" -ForegroundColor Yellow }
Write-Host ''
Read-Host 'Press Enter to close this window (Era keeps running)'
