; SPDX-License-Identifier: AGPL-3.0-or-later
Unicode true
!include "MUI2.nsh"
Name "Open World"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Open World"
RequestExecutionLevel user
; 2.22.0: not /SOLID, which crashes makensis on the 2.3 GB build with uncompressed songs
SetCompressor lzma
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenWorld"
!define MUI_ICON "${SRC}/resources/app/icon.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}/LICENSE-OPEN-WORLD.txt"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\OpenWorld.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Open World.lnk" "$INSTDIR\OpenWorld.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortcut "$DESKTOP\Open World.lnk" "$INSTDIR\OpenWorld.exe" "" "$INSTDIR\resources\app\icon.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Open World"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Open World.lnk"
  Delete "$DESKTOP\Open World.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Open World"
  DeleteRegKey HKCU "${UKEY}"
SectionEnd
