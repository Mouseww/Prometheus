; Runs before files are copied. The bundled node.exe (the agent backend) can still be running from the
; previous version and Windows will not let it be overwritten, which fails the install with
; "Error opening file for writing". Stop every process that runs from the install folder first.
!macro NSIS_HOOK_PREINSTALL
  ; The app used to be called Prometheus. The installer keys its folder, shortcuts and uninstall entry by product name, so
  ; without this the new version would install next to the old one. Remove the old copy first; settings and chats live in
  ; the user profile and are not touched.
  nsExec::Exec `powershell -NoProfile -NonInteractive -WindowStyle Hidden -Command "foreach ($$root in 'HKCU','HKLM') { $$k = $$root + ':\Software\Microsoft\Windows\CurrentVersion\Uninstall\Prometheus'; if (Test-Path $$k) { $$dir = ((Get-ItemProperty $$k).InstallLocation + '').Trim([char]34).TrimEnd('\'); if ($$dir -and $$dir -ne '$INSTDIR'.TrimEnd('\') -and (Test-Path ($$dir + '\uninstall.exe'))) { Get-CimInstance Win32_Process | Where-Object { $$_.ExecutablePath -and $$_.ExecutablePath.StartsWith($$dir + '\', [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 800; Start-Process -FilePath ($$dir + '\uninstall.exe') -ArgumentList @('/S', ('_?=' + $$dir)) -Wait; Remove-Item -LiteralPath $$dir -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $$k -Force -ErrorAction SilentlyContinue } } }"`
  Pop $0
  nsExec::Exec `powershell -NoProfile -NonInteractive -WindowStyle Hidden -Command "$$d='$INSTDIR'.TrimEnd('\'); Get-CimInstance Win32_Process | Where-Object { $$_.ExecutablePath -and $$_.ExecutablePath.StartsWith($$d + '\', [StringComparison]::OrdinalIgnoreCase) -and $$_.ProcessId -ne $$PID } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 800"`
  Pop $0
!macroend

; Runs after the files are copied. Moving from Prometheus to Bambao removes the old copy's shortcuts above, and an update
; installer does not always create the new ones, so the app could end up in neither the Start menu nor the desktop.
; Make sure both exist (an existing shortcut is left alone).
!macro NSIS_HOOK_POSTINSTALL
  ${IfNot} ${FileExists} "$SMPROGRAMS\${PRODUCTNAME}.lnk"
    CreateShortcut "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
  ${EndIf}
  ${IfNot} ${FileExists} "$DESKTOP\${PRODUCTNAME}.lnk"
    CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
  ${EndIf}
!macroend
