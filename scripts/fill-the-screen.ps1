# Makes the Council window that just opened count as maximized. launch-council-app.vbs starts this beside the browser.
# The page has already given its window the whole screen. After this, the button in the corner brings back a smaller window,
# as it does everywhere else. The new window is the one in front that fills the screen without being maximized, so an older
# Council window is never touched.
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -Namespace Council -Name Win -UsingNamespace System.Text -MemberDefinition @'
public struct Edges { public int Left, Top, Right, Bottom; }
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int how);
[DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int what, ref int value, int size);
[DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
[DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Edges edges);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int max);
// Windows would slide the window to its place, and the name on the opening screen would be seen twice for a moment
public static void Maximize(IntPtr window) {
  int still = 1, moving = 0;
  DwmSetWindowAttribute(window, 3, ref still, 4);
  ShowWindow(window, 3);
  System.Threading.Thread.Sleep(400);
  DwmSetWindowAttribute(window, 3, ref moving, 4);
}
public static bool IsNew(IntPtr window, int wide, int high) {
  var kind = new StringBuilder(64);
  var title = new StringBuilder(256);
  GetClassName(window, kind, 64);
  GetWindowText(window, title, 256);
  Edges at;
  // Rounding on a screen that is scaled can take a few points off
  return kind.ToString() == "Chrome_WidgetWin_1" && title.ToString() == "Council" && !IsZoomed(window)
    && GetWindowRect(window, out at) && at.Right - at.Left >= wide - 6 && at.Bottom - at.Top >= high - 6;
}
'@
for ($i = 0; $i -lt 150; $i++) {
  $front = [Council.Win]::GetForegroundWindow()
  $room = [System.Windows.Forms.Screen]::FromHandle($front).WorkingArea
  if ([Council.Win]::IsNew($front, $room.Width, $room.Height)) { [Council.Win]::Maximize($front); break }
  Start-Sleep -Milliseconds 80
}
