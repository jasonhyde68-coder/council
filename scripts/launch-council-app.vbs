' What the desktop shortcut runs: open-council.mjs, without a black window beside it.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
scripts = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = fso.GetParentFolderName(scripts)
opener = """" & fso.BuildPath(scripts, "open-council.mjs") & """"

On Error Resume Next
shell.Run "node " & opener, 0, False
If Err.Number <> 0 Then
  Err.Clear
  shell.Run """%ProgramFiles%\nodejs\node.exe"" " & opener, 0, False
End If
If Err.Number <> 0 Then MsgBox "Council runs on Node.js, and that is not on this computer. It is free at nodejs.org.", 48, "Council"
