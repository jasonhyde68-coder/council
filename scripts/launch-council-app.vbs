' What the desktop shortcut runs. The window comes first, with Council's opening screen in it; the rest happens behind that.
Option Explicit
Const ADDRESS = "http://127.0.0.1:4173/"
Dim fso, shell, scripts, i, place, browser

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
scripts = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = fso.GetParentFolderName(scripts)

If Not Answers(12) Then
  If Not Started("node") Then
    If Not Started(shell.ExpandEnvironmentStrings("%ProgramFiles%\nodejs\node.exe")) Then
      MsgBox "Council runs on Node.js, and that is not on this computer. It is free at nodejs.org.", 48, "Council"
      WScript.Quit 1
    End If
  End If
  For i = 1 To 100
    If Answers(4) Then Exit For
  Next
End If

browser = ""
For Each place In Array("%ProgramFiles%\Google\Chrome\Application\chrome.exe", "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe", "%LocalAppData%\Google\Chrome\Application\chrome.exe", "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe", "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe")
  If browser = "" Then
    If fso.FileExists(shell.ExpandEnvironmentStrings(place)) Then browser = shell.ExpandEnvironmentStrings(place)
  End If
Next
If browser = "" Then
  shell.Run ADDRESS
Else
  ' A browser that is already running ignores --start-maximized, so the page is asked for the whole screen too
  shell.Run """" & browser & """ --app=" & ADDRESS & "?full --start-maximized", 3, False
End If

shell.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & fso.BuildPath(scripts, "fill-the-screen.ps1") & """", 0, False

' Windows needs two seconds to say that nobody is there, and a Council that runs answers at once. So this does not wait for a no.
Function Answers(tries)
  Dim ask, waited, code
  Answers = False
  On Error Resume Next
  Set ask = CreateObject("WinHttp.WinHttpRequest.5.1")
  ask.Open "GET", ADDRESS & "icon.svg", True
  ask.Send
  For waited = 1 To tries
    WScript.Sleep 20
    Err.Clear
    code = ask.Status
    If Err.Number = 0 Then
      Answers = (code = 200)
      Exit Function
    End If
  Next
End Function

Function Started(node)
  On Error Resume Next
  shell.Run """" & node & """ """ & fso.BuildPath(shell.CurrentDirectory, "src\cli.mjs") & """ ui --port 4173 --no-open", 0, False
  Started = (Err.Number = 0)
  Err.Clear
End Function
