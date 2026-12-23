@echo off
rem Restores the SkyrimPrefs.ini that ..\cap kept. The backup is deleted only once the restored ini
rem reads iVSyncPresentInterval=1; any failure keeps it, so a leftover backup means maybe still capped.
setlocal
set "INI=%USERPROFILE%\Documents\My Games\Skyrim Special Edition\SkyrimPrefs.ini"
set "BAK=C:\oracle\in\ini-backup\SkyrimPrefs.ini"
if not exist "%BAK%" exit /b 2
copy /y "%BAK%" "%INI%" > nul || (echo uncap FAILED: could not copy %BAK% back, the host is still capped 1>&2 & exit /b 3)
findstr /x /c:"iVSyncPresentInterval=1" "%INI%" || (echo uncap FAILED: the restored ini does not read iVSyncPresentInterval=1, backup kept at %BAK% 1>&2 & exit /b 4)
del "%BAK%"
