@echo off
rem Caps the game at 30 fps for the next run: iVSyncPresentInterval=2 on the 60 Hz display, so half
rem the refresh. The original SkyrimPrefs.ini is kept once in C:\oracle\in\ini-backup; run ..\uncap after.
setlocal
set "INI=%USERPROFILE%\Documents\My Games\Skyrim Special Edition\SkyrimPrefs.ini"
set "BAK=C:\oracle\in\ini-backup\SkyrimPrefs.ini"
if not exist "C:\oracle\in\ini-backup" mkdir "C:\oracle\in\ini-backup"
if not exist "%BAK%" copy /y "%INI%" "%BAK%" > nul
if not exist "%BAK%" exit /b 2
powershell -NoProfile -Command "(Get-Content -LiteralPath $env:INI) -replace '^iVSyncPresentInterval=.*$','iVSyncPresentInterval=2' | Set-Content -LiteralPath $env:INI -Encoding ascii"
findstr /b /c:"iVSyncPresentInterval=2" "%INI%"
exit /b %errorlevel%
