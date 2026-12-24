$ErrorActionPreference = 'SilentlyContinue'
$port = 4173
$url = "http://127.0.0.1:$port"
$repoDir = Split-Path -Parent $PSScriptRoot
$cliPath = Join-Path $repoDir 'src\cli.mjs'

function Test-CouncilRunning {
  try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $iar = $tcp.BeginConnect('127.0.0.1', $port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(250, $false)
    if ($ok -and $tcp.Connected) { $tcp.EndConnect($iar); $tcp.Close(); return $true }
    $tcp.Close()
  } catch {}
  return $false
}

if (-not (Test-CouncilRunning)) {
  $nodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
  if (-not $nodeExe) { $nodeExe = 'C:\Program Files\nodejs\node.exe' }
  Start-Process -FilePath $nodeExe `
    -ArgumentList "`"$cliPath`" ui --port $port --no-open" `
    -WorkingDirectory $repoDir `
    -WindowStyle Hidden

  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 200
    if (Test-CouncilRunning) { break }
  }
}

$chromePaths = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
)
$edgePaths = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)

$appBrowser = ($chromePaths + $edgePaths) | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($appBrowser) {
  Start-Process -FilePath $appBrowser -ArgumentList "--app=$url"
} else {
  Start-Process $url
}
