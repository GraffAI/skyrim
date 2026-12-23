@echo off
rem Restores the SkyrimPrefs.ini that ..\cap kept.
setlocal
set "INI=%USERPROFILE%\Documents\My Games\Skyrim Special Edition\SkyrimPrefs.ini"
set "BAK=C:\oracle\in\ini-backup\SkyrimPrefs.ini"
if not exist "%BAK%" exit /b 2
copy /y "%BAK%" "%INI%" > nul
del "%BAK%"
findstr /b /c:"iVSyncPresentInterval=" "%INI%"
exit /b %errorlevel%
