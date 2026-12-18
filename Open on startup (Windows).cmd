@echo off
rem Opens the Parallel Bible each time you sign in to Windows.
rem Double-click to turn it on; double-click again to turn it off.
set "LNK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Parallel Bible.lnk"
if exist "%LNK%" (
  del "%LNK%"
  echo Parallel Bible will no longer open when you sign in.
  pause
  exit /b
)
set "TARGET=%~dp0Start Parallel Bible.cmd"
set "DIR=%~dp0"
powershell -NoProfile -Command "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:LNK); $s.TargetPath = $env:TARGET; $s.WorkingDirectory = $env:DIR; $s.WindowStyle = 7; $s.Save()"
echo Parallel Bible will open each time you sign in.
echo Double-click this file again to turn that off.
pause
