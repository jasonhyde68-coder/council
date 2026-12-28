/**
 * Opens the normal Windows folder window and says which folder the person picked.
 *
 * This is how a person lets Council read a folder without a terminal. The address can only come out of that window:
 * a caller can say where it opens, but only a press in it approves a folder, so no page, program or AI can do that by itself.
 */
import { execFile } from 'node:child_process';
import path from 'node:path';

const GIVE_UP_MS = 10 * 60 * 1000;

/** Only Windows has this window. Elsewhere the folder's address is typed in, as before. */
export const canPickFolder = () => process.platform === 'win32';

// IFileOpenDialog is the window every Windows program shows. .NET itself only offers an old, cramped tree of folders.
const WINDOW = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class CouncilFolder {
  [ComImport, Guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7")] class OpenDialog { }
  [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItem {
    void BindToHandler(IntPtr context, ref Guid handler, ref Guid type, out IntPtr result);
    void GetParent(out IShellItem parent);
    void GetDisplayName(uint form, [MarshalAs(UnmanagedType.LPWStr)] out string name);
  }
  [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFileDialog {
    [PreserveSig] int Show(IntPtr owner);
    void SetFileTypes(uint count, IntPtr types);
    void SetFileTypeIndex(uint index);
    void GetFileTypeIndex(out uint index);
    void Advise(IntPtr events, out uint cookie);
    void Unadvise(uint cookie);
    void SetOptions(uint options);
    void GetOptions(out uint options);
    void SetDefaultFolder(IShellItem folder);
    void SetFolder(IShellItem folder);
    void GetFolder(out IShellItem folder);
    void GetCurrentSelection(out IShellItem item);
    void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string name);
    void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string name);
    void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
    void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string label);
    void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string label);
    void GetResult(out IShellItem item);
  }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  static extern void SHCreateItemFromParsingName(string path, IntPtr context, ref Guid type, out IShellItem item);
  static void Start(IFileDialog dialog, string at) {
    if (string.IsNullOrEmpty(at)) return;
    try {
      var type = typeof(IShellItem).GUID;
      IShellItem folder;
      SHCreateItemFromParsingName(at, IntPtr.Zero, ref type, out folder);
      dialog.SetFolder(folder); // inside it, so one press takes it. With only its name filled in, the first press goes into it
    } catch { }
  }
  public static string Pick(IntPtr owner, string at) {
    var dialog = (IFileDialog)new OpenDialog();
    uint options;
    dialog.GetOptions(out options);
    dialog.SetOptions(options | 0x20 | 0x40 | 0x800 | 0x8); // folders, real ones, that exist; leave the current folder alone
    dialog.SetTitle("Choose a folder Council may read");
    dialog.SetOkButtonLabel("Use this folder");
    Start(dialog, at);
    int answer = dialog.Show(owner);
    if (answer == unchecked((int)0x800704C7)) return ""; // closed or cancelled
    Marshal.ThrowExceptionForHR(answer);
    IShellItem item;
    string name;
    dialog.GetResult(out item);
    item.GetDisplayName(0x80058000, out name);
    return name;
  }
}
'@
# Council works in the background, and Windows opens such windows behind the browser. An owner that stays on top prevents that.
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.ShowInTaskbar = $false
$owner.FormBorderStyle = 'None'
$owner.Opacity = 0
$owner.StartPosition = 'Manual'
$screen = [System.Windows.Forms.Screen]::FromPoint([System.Windows.Forms.Cursor]::Position).WorkingArea
$owner.Size = New-Object System.Drawing.Size(1, 1)
$owner.Location = New-Object System.Drawing.Point(($screen.Left + [int]($screen.Width / 4)), ($screen.Top + [int]($screen.Height / 6)))
$owner.Show()
$owner.Activate()
$picked = [CouncilFolder]::Pick($owner.Handle, $env:COUNCIL_FOLDER_AT)
$owner.Close()
[Console]::Out.Write('PICKED:' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($picked)))
`;

let waiting = null;

/** The folder the person picked, or '' when they closed the window. Pressing Browse twice waits for the same window. `at` is where it opens. */
export function pickFolder(at = '') {
  waiting ??= new Promise((resolve, reject) => {
    const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const child = execFile(powershell, ['-NoProfile', '-STA', '-Command', WINDOW], { windowsHide: true, timeout: GIVE_UP_MS, env: { ...process.env, COUNCIL_FOLDER_AT: at } }, (err, out) => {
      process.off('exit', close);
      const answer = String(out || '').match(/PICKED:([A-Za-z0-9+/=]*)/);
      if (answer) resolve(Buffer.from(answer[1], 'base64').toString('utf8'));
      else if (err?.killed) resolve('');
      else reject(new Error("Windows couldn't open its folder window."));
    });
    const close = () => child.kill();
    process.once('exit', close);
  }).finally(() => { waiting = null; });
  return waiting;
}
