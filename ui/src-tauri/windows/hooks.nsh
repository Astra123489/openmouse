; Kestrel bundles the resident driver as an app resource. Tauri's built-in
; CheckIfAppIsRunning only guards the main UI binary, so an old driver left
; running by a previous install can lock hy4flash-driver.exe during upgrade.
; Use the Restart Manager helper already included by Tauri's NSIS template
; so those processes are closed cleanly before files are copied.

!macro NSIS_HOOK_PREINSTALL
  !insertmacro CheckIfAppIsRunning "$INSTDIR\hy4flash-driver.exe" "${PRODUCTNAME}"
  !insertmacro CheckIfAppIsRunning "$INSTDIR\hy4flash-ui.exe" "${PRODUCTNAME}"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro CheckIfAppIsRunning "$INSTDIR\hy4flash-driver.exe" "${PRODUCTNAME}"
  !insertmacro CheckIfAppIsRunning "$INSTDIR\hy4flash-ui.exe" "${PRODUCTNAME}"
!macroend
