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
  # Council fills the screen. A browser that is already running ignores --start-maximized and reopens
  # the window at its last size, so the new window is enlarged here. Windows that were open stay as they are.
  # Until the page has loaded, the browser calls the window 127.0.0.1_/ instead of Council.
  Add-Type -Namespace Council -Name Win -UsingNamespace System.Text, System.Collections.Generic -MemberDefinition @'
delegate bool EachWindow(IntPtr window, IntPtr extra);
[DllImport("user32.dll")] static extern bool EnumWindows(EachWindow each, IntPtr extra);
[DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int max);
[DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr window, int how);
public static List<IntPtr> Open() {
  var found = new List<IntPtr>();
  EnumWindows((window, extra) => {
    var kind = new StringBuilder(64);
    var title = new StringBuilder(256);
    GetClassName(window, kind, 64);
    GetWindowText(window, title, 256);
    var name = title.ToString();
    if (IsWindowVisible(window) && kind.ToString() == "Chrome_WidgetWin_1" && (name == "Council" || name.StartsWith("127.0.0.1_"))) found.Add(window);
    return true;
  }, IntPtr.Zero);
  return found;
}
'@
  $before = [Council.Win]::Open()
  Start-Process -FilePath $appBrowser -ArgumentList "--app=$url", '--start-maximized'
  for ($i = 0; $i -lt 200; $i++) {
    $new = [Council.Win]::Open() | Where-Object { $before -notcontains $_ } | Select-Object -First 1
    if ($new) { [void][Council.Win]::ShowWindowAsync($new, 3); break }
    Start-Sleep -Milliseconds 50
  }
} else {
  Start-Process $url
}
