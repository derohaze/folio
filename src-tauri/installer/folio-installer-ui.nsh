; Folio's installer and uninstaller pages: a dark page in Folio's palette with the
; app logo, drawn with nsDialogs + GDI instead of the classic wizard.
; Installer: install or update, progress, finish.
; Uninstaller: confirm, progress, done.
; ASCII only: NSIS reads this file with the script's code page.
; The techniques (custom pages, GDI+ rounded button bitmap, DWM title bar) are
; standard NSIS/Windows calls; the page flow follows Tauri's NSIS template.
!include nsDialogs.nsh
!include WinMessages.nsh

; ---- Strings (English; add another language above each group to translate) ---
LangString FolioTagline ${LANG_ENGLISH} "A calm, local workspace for your documents."
LangString FolioVersion ${LANG_ENGLISH} "Version ${VERSION}"
LangString FolioUpdateNote ${LANG_ENGLISH} "Version ${VERSION} - updates the copy already on this PC"
LangString FolioInstall ${LANG_ENGLISH} "Install"
LangString FolioUpdate ${LANG_ENGLISH} "Update"
LangString FolioInstalling ${LANG_ENGLISH} "Installing ${PRODUCTNAME}"
LangString FolioUpdating ${LANG_ENGLISH} "Updating ${PRODUCTNAME}"
LangString FolioReady ${LANG_ENGLISH} "${PRODUCTNAME} is ready"
LangString FolioReadyText ${LANG_ENGLISH} "Write straight away. Everything you make stays on this device."
LangString FolioDesktopShortcut ${LANG_ENGLISH} "Create a desktop shortcut"
LangString FolioOpen ${LANG_ENGLISH} "Open ${PRODUCTNAME}"
LangString FolioClose ${LANG_ENGLISH} "Close"
LangString FolioChange ${LANG_ENGLISH} "Change"
LangString FolioChooseFolder ${LANG_ENGLISH} "Choose where to install ${PRODUCTNAME}"
LangString FolioUninstallTitle ${LANG_ENGLISH} "Remove ${PRODUCTNAME}?"
LangString FolioUninstallText ${LANG_ENGLISH} "The app is removed from this PC. Your documents stay unless you tick the box below."
LangString FolioDeleteData ${LANG_ENGLISH} "Also delete my documents and settings"
LangString FolioUninstall ${LANG_ENGLISH} "Uninstall"
LangString FolioCancel ${LANG_ENGLISH} "Cancel"
LangString FolioUninstalling ${LANG_ENGLISH} "Removing ${PRODUCTNAME}"
LangString FolioRemoved ${LANG_ENGLISH} "${PRODUCTNAME} was removed"
LangString FolioRemovedText ${LANG_ENGLISH} "Your documents are still on this device."

; ---- Styles (combined here because System::Call cannot OR them) -------------
!define FOLIO_CENTER 0x50000181 ; WS_CHILD | WS_VISIBLE | SS_CENTER | SS_NOTIFY | SS_NOPREFIX
!define FOLIO_LABEL 0x50000180  ; WS_CHILD | WS_VISIBLE | SS_NOTIFY | SS_NOPREFIX
!define FOLIO_PATH 0x50008180   ; ... | SS_PATHELLIPSIS
!define FOLIO_BUTTON 0x50018080 ; WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_BITMAP | BS_FLAT
!define FOLIO_ICON 0x50000043   ; WS_CHILD | WS_VISIBLE | SS_ICON | SS_REALSIZECONTROL
!define FOLIO_CHECK 0x50010003  ; WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_AUTOCHECKBOX
!define /ifndef SS_CENTER 0x1
!define /ifndef SS_PATHELLIPSIS 0x8000
!define /ifndef STM_SETICON 0x170
!define /ifndef STM_SETIMAGE 0x172
!define /ifndef PBM_SETBARCOLOR 0x409
!define /ifndef PBM_SETBKCOLOR 0x2001
!define /ifndef PBS_SMOOTH 0x1
!define /ifndef GWL_STYLE -16
!define /ifndef GWL_EXSTYLE -20

; ---- Palette (Folio's dark theme) ---------------------------------------------
; SetCtlColors takes RGB hex; GDI drawing needs COLORREF, converted below.
!define FOLIO_BG 15141C
!define FOLIO_INK F2F2F6
!define FOLIO_INK2 B4B4C0
!define FOLIO_INK3 7E7E8C
!define FOLIO_ACCENT 9989F2
!define FOLIO_ON_ACCENT 15141C
!define FOLIO_TRACK 2A2A32

!macro FolioPaint HWND ROLE
  !insertmacro FolioPaint_${ROLE} ${HWND}
!macroend
!macro FolioPaint_page HWND
  SetCtlColors ${HWND} "${FOLIO_INK}" "${FOLIO_BG}"
!macroend
!macro FolioPaint_ink HWND
  SetCtlColors ${HWND} "${FOLIO_INK}" "${FOLIO_BG}"
!macroend
!macro FolioPaint_ink2 HWND
  SetCtlColors ${HWND} "${FOLIO_INK2}" "${FOLIO_BG}"
!macroend
!macro FolioPaint_ink3 HWND
  SetCtlColors ${HWND} "${FOLIO_INK3}" "${FOLIO_BG}"
!macroend
!macro FolioPaint_link HWND
  SetCtlColors ${HWND} "${FOLIO_ACCENT}" "${FOLIO_BG}"
!macroend

Var FolioDpi
Var FolioWidth ; page size at 96 DPI
Var FolioHeight
Var FolioInner ; page width less side margins
Var FolioClientWidth
Var FolioClientHeight
Var FolioBgRef ; palette as COLORREF (0x00BBGGRR) for GDI
Var FolioAccentRef
Var FolioOnAccentRef
Var FolioTrackRef
Var FolioInk3Ref
Var FolioHoverRef
Var FolioPressedRef
Var FolioFontHero
Var FolioFontTitle
Var FolioFontBody
Var FolioFontSmall
Var FolioFontButton
Var FolioCheckBox
Var FolioButtonBitmap
Var FolioMainButton
Var FolioButtonState
Var FolioUpdating ; 1 when a copy is already installed
Var FolioLaunchApp
Var FolioLocationText

!macro FolioScale VAR VALUE
  IntOp ${VAR} ${VALUE} * $FolioDpi
  IntOp ${VAR} ${VAR} / 96
!macroend

; RRGGBB to a COLORREF (0x00BBGGRR).
!macro FolioColorRef VAR HEX
  IntOp $R8 0x${HEX} + 0
  IntOp $R9 $R8 & 0xFF
  IntOp $R9 $R9 << 16
  IntOp ${VAR} $R8 & 0xFF00
  IntOp ${VAR} ${VAR} | $R9
  IntOp $R8 $R8 >> 16
  IntOp ${VAR} ${VAR} | $R8
!macroend

; A font PX pixels high (at 96 DPI) in the app's typeface.
!macro FolioFont VAR PX WEIGHT
  !insertmacro FolioScale $R0 ${PX}
  IntOp $R0 0 - $R0
  System::Call 'gdi32::CreateFontW(i R0, i 0, i 0, i 0, i ${WEIGHT}, i 0, i 0, i 0, i 1, i 0, i 0, i 5, i 0, w "IBM Plex Sans Arabic") p .s'
  Pop ${VAR}
!macroend

; ---- Controls -----------------------------------------------------------------
; OUT = a control at X, Y, W x H (pixels at 96 DPI). PARENT "dialog" puts it on
; the current nsDialogs page; a window handle puts it on that window.
!macro FolioControl OUT PARENT CLASS STYLE EXSTYLE X Y W H TEXT FONT
  !insertmacro FolioScale $R1 ${X}
  !insertmacro FolioScale $R2 ${Y}
  !insertmacro FolioScale $R3 ${W}
  !insertmacro FolioScale $R4 ${H}
  !if "${PARENT}" == "dialog"
    nsDialogs::CreateControl ${CLASS} ${STYLE} ${EXSTYLE} $R1 $R2 $R3 $R4 "${TEXT}"
  !else
    System::Call 'user32::CreateWindowExW(i ${EXSTYLE}, w "${CLASS}", w "${TEXT}", i ${STYLE}, i R1, i R2, i R3, i R4, p ${PARENT}, p 0, p 0, p 0) p .s'
  !endif
  Pop ${OUT}
  !if "${FONT}" != "0"
    SendMessage ${OUT} ${WM_SETFONT} ${FONT} 1
  !endif
!macroend

; OUT = the width of TEXT in FONT, in pixels at 96 DPI.
!macro FolioTextWidth OUT TEXT FONT
  System::Call 'user32::GetDC(p 0) p .R7'
  System::Call 'gdi32::SelectObject(p R7, p ${FONT}) p .R8'
  StrLen $R9 "${TEXT}"
  System::Call '*(i, i) p .R6'
  System::Call 'gdi32::GetTextExtentPoint32W(p R7, w "${TEXT}", i R9, p R6)'
  System::Call '*$R6(i .R9)'
  System::Free $R6
  System::Call 'gdi32::SelectObject(p R7, p R8)'
  System::Call 'user32::ReleaseDC(p 0, p R7)'
  IntOp ${OUT} $R9 * 96
  IntOp ${OUT} ${OUT} / $FolioDpi
!macroend

; A line of text centered on the page.
!macro FolioText OUT PARENT Y H TEXT FONT ROLE
  !insertmacro FolioControl ${OUT} ${PARENT} STATIC ${FOLIO_CENTER} 0 24 ${Y} $FolioInner ${H} "${TEXT}" ${FONT}
  !insertmacro FolioPaint ${OUT} ${ROLE}
!macroend

; A link-colored line of text centered at Y.
!macro FolioLink OUT Y TEXT
  !insertmacro FolioTextWidth $R5 "${TEXT}" $FolioFontBody
  IntOp $R5 $R5 + 2
  IntOp $R0 $FolioWidth - $R5
  IntOp $R0 $R0 / 2
  !insertmacro FolioControl ${OUT} dialog LINK ${__NSD_Link_STYLE} 0 $R0 ${Y} $R5 22 "${TEXT}" $FolioFontBody
  !insertmacro FolioPaint ${OUT} link
!macroend

; The main accent button: a native button whose face is a GDI+ rounded bitmap,
; so it keeps keyboard focus, hover and pressed feedback.
!macro FolioButton UN OUT Y W TEXT ENABLED
  IntOp $R0 $FolioWidth - ${W}
  IntOp $R0 $R0 / 2
  !insertmacro FolioControl ${OUT} dialog BUTTON ${FOLIO_BUTTON} 0 $R0 ${Y} ${W} 40 "${TEXT}" $FolioFontButton
  EnableWindow ${OUT} ${ENABLED}
  StrCpy $FolioMainButton ${OUT}
  StrCpy $FolioButtonState -1
  Push ${OUT}
  Push "${TEXT}"
  Push ${ENABLED}
  Call ${UN}FolioDrawButton
  ${NSD_CreateTimer} ${UN}FolioButtonFeedback 50
!macroend

; A check box with its label, centered together at Y; OUT is the box.
!macro FolioCheck UN OUT Y TEXT CHECKED
  !insertmacro FolioTextWidth $R5 "${TEXT}" $FolioFontBody
  IntOp $R0 $R5 + 24
  IntOp $R5 $R5 + 8
  IntOp $R0 $FolioWidth - $R0
  IntOp $R0 $R0 / 2
  IntOp $R6 ${Y} + 2
  !insertmacro FolioControl ${OUT} dialog BUTTON ${FOLIO_CHECK} 0 $R0 $R6 16 18 "" 0
  !insertmacro FolioPaint ${OUT} page
  System::Call 'uxtheme::SetWindowTheme(p ${OUT}, w "DarkMode_Explorer", p 0)'
  ${If} ${CHECKED} = 1
    SendMessage ${OUT} ${BM_SETCHECK} ${BST_CHECKED} 0
  ${EndIf}
  StrCpy $FolioCheckBox ${OUT}
  IntOp $R0 $R0 + 24
  !insertmacro FolioControl $R6 dialog STATIC ${FOLIO_LABEL} 0 $R0 ${Y} $R5 22 "${TEXT}" $FolioFontBody
  !insertmacro FolioPaint $R6 ink2
  ${NSD_OnClick} $R6 ${UN}FolioToggleCheck
!macroend

; The app icon, SIZE pixels square (at 96 DPI), centered at Y.
!macro FolioLogo OUT PARENT Y SIZE
  IntOp $R0 $FolioWidth - ${SIZE}
  IntOp $R0 $R0 / 2
  !insertmacro FolioControl ${OUT} ${PARENT} STATIC ${FOLIO_ICON} 0 $R0 ${Y} ${SIZE} ${SIZE} "" 0
  !insertmacro FolioPaint ${OUT} page
  !insertmacro FolioScale $R6 ${SIZE}
  System::Call 'kernel32::GetModuleHandleW(p 0) p .R5'
  ; Resource 103 is the (un)installer icon, built from the app's icon.ico.
  System::Call 'user32::LoadImageW(p R5, i 103, i 1, i R6, i R6, i 0) p .R5'
  SendMessage ${OUT} ${STM_SETICON} $R5 0
!macroend

; Installs the app's fonts privately for this process, so the pages use them.
!macro FolioExtractFonts
  InitPluginsDir
  File "/oname=$PLUGINSDIR\folio-regular.ttf" "${TAURIDIR}\fonts\IBMPlexSansArabic-Regular.ttf"
  File "/oname=$PLUGINSDIR\folio-bold.ttf" "${TAURIDIR}\fonts\IBMPlexSansArabic-Bold.ttf"
  System::Call 'gdi32::AddFontResourceExW(w "$PLUGINSDIR\folio-regular.ttf", i 0x10, p 0)'
  System::Call 'gdi32::AddFontResourceExW(w "$PLUGINSDIR\folio-bold.ttf", i 0x10, p 0)'
!macroend

; Remembers whether an earlier copy is installed (in-place upgrade).
!macro FolioDetectState
  ReadRegStr $R0 SHCTX "${UNINSTKEY}" "DisplayVersion"
  ${If} $R0 != ""
    StrCpy $FolioUpdating 1
  ${Else}
    StrCpy $FolioUpdating 0
  ${EndIf}
!macroend

; ---- Shared functions (built once for the installer, once for the uninstaller) --

!macro FolioSharedFunctions UN

Function ${UN}FolioLoadTheme
  System::Call 'user32::GetDpiForWindow(p $HWNDPARENT) i .s'
  Pop $FolioDpi
  ${If} $FolioDpi < 96
    StrCpy $FolioDpi 96
  ${EndIf}

  !insertmacro FolioColorRef $FolioBgRef ${FOLIO_BG}
  !insertmacro FolioColorRef $FolioAccentRef ${FOLIO_ACCENT}
  !insertmacro FolioColorRef $FolioOnAccentRef ${FOLIO_ON_ACCENT}
  !insertmacro FolioColorRef $FolioTrackRef ${FOLIO_TRACK}
  !insertmacro FolioColorRef $FolioInk3Ref ${FOLIO_INK3}
  !insertmacro FolioColorRef $FolioHoverRef B1A4FF
  !insertmacro FolioColorRef $FolioPressedRef 6550D9

  ; GDI+ draws the button faces (smooth corners).
  System::Call '*(i 1, p 0, i 0, i 0) p .r1'
  System::Call 'gdiplus::GdiplusStartup(*p .r0, p r1, p 0)'
  System::Free $1

  !insertmacro FolioFont $FolioFontHero 32 600
  !insertmacro FolioFont $FolioFontTitle 24 600
  !insertmacro FolioFont $FolioFontBody 14 400
  !insertmacro FolioFont $FolioFontSmall 12 400
  !insertmacro FolioFont $FolioFontButton 14 600
FunctionEnd

; Runs once the main window exists: hides the wizard chrome and the nav
; buttons, paints the title bar and gives the page the whole window.
Function ${UN}FolioGuiInit
  Call ${UN}FolioLoadTheme
  !insertmacro FolioPaint $HWNDPARENT page

  ; Windows 11: dark title bar in the page color.
  StrCpy $0 1
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 20, *i $0, i 4)'
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 35, *i $FolioBgRef, i 4)'

  ; Branding, header and separators (1028, 1034-1039), plus the 1256 footer.
  ${ForEach} $1 1028 1039 + 1
    GetDlgItem $0 $HWNDPARENT $1
    ${If} $0 <> 0
      ShowWindow $0 ${SW_HIDE}
    ${EndIf}
  ${Next}
  GetDlgItem $0 $HWNDPARENT 1256
  ShowWindow $0 ${SW_HIDE}
  Call ${UN}FolioHideButtons

  ; One window size for every language, kept centered where NSIS put it.
  System::Call '*(i, i, i, i) p .r1'
  System::Call 'user32::GetWindowRect(p $HWNDPARENT, p r1)'
  System::Call '*$1(i .r4, i .r5, i .r6, i .r7)'
  System::Call 'user32::GetClientRect(p $HWNDPARENT, p r1)'
  System::Call '*$1(i, i, i .r2, i .r3)'
  System::Free $1
  IntOp $6 $6 - $4
  IntOp $7 $7 - $5
  !insertmacro FolioScale $8 500
  !insertmacro FolioScale $9 360
  IntOp $0 $6 - $2
  IntOp $0 $0 + $8
  IntOp $1 $7 - $3
  IntOp $1 $1 + $9
  IntOp $2 $6 - $0
  IntOp $2 $2 / 2
  IntOp $4 $4 + $2
  IntOp $3 $7 - $1
  IntOp $3 $3 / 2
  IntOp $5 $5 + $3
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i r4, i r5, i r0, i r1, i 0x14)'
  System::Call '*(i, i, i, i) p .r1'
  System::Call 'user32::GetClientRect(p $HWNDPARENT, p r1)'
  System::Call '*$1(i, i, i .r2, i .r3)'
  System::Free $1
  GetDlgItem $0 $HWNDPARENT 1018
  System::Call 'user32::SetWindowPos(p r0, p 0, i 0, i 0, i r2, i r3, i 0x14)'
  StrCpy $FolioClientWidth $2
  StrCpy $FolioClientHeight $3
  IntOp $FolioWidth $2 * 96
  IntOp $FolioWidth $FolioWidth / $FolioDpi
  IntOp $FolioHeight $3 * 96
  IntOp $FolioHeight $FolioHeight / $FolioDpi
  IntOp $FolioInner $FolioWidth - 48
FunctionEnd

; The Back, Next and Cancel buttons (3, 1, 2); NSIS shows them again on every page.
Function ${UN}FolioHideButtons
  ${ForEach} $1 1 3 + 1
    GetDlgItem $0 $HWNDPARENT $1
    ShowWindow $0 ${SW_HIDE}
  ${Next}
FunctionEnd

; Native buttons handle input; poll only their visual state.
Function ${UN}FolioButtonFeedback
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  System::Call 'user32::IsWindowEnabled(p $FolioMainButton) i .r0'
  ${If} $0 <> 0
    StrCpy $0 1
    SendMessage $FolioMainButton ${BM_GETSTATE} 0 0 $1
    IntOp $2 $1 & 8 ; BST_FOCUS
    ${If} $2 <> 0
      IntOp $0 $0 | 2
    ${EndIf}
    IntOp $2 $1 & 4 ; BST_PUSHED
    ${If} $2 <> 0
      IntOp $0 $0 | 8
    ${EndIf}
    System::Call '*(i, i) p .r1'
    System::Call 'user32::GetCursorPos(p r1)'
    System::Call '*$1(l .r2)'
    System::Call 'user32::WindowFromPoint(l r2) p .r3'
    System::Free $1
    ${If} $3 = $FolioMainButton
      IntOp $0 $0 | 4
    ${EndIf}
  ${EndIf}
  ${If} $0 <> $FolioButtonState
    StrCpy $FolioButtonState $0
    System::Call 'user32::GetWindowTextW(p $FolioMainButton, w .r1, i ${NSIS_MAX_STRLEN})'
    Push $FolioMainButton
    Push $1
    Push $0
    Call ${UN}FolioDrawButton
  ${EndIf}
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function ${UN}FolioReleaseButton
  ${NSD_KillTimer} ${UN}FolioButtonFeedback
  System::Call 'gdi32::DeleteObject(p $FolioButtonBitmap)'
  StrCpy $FolioButtonBitmap 0
  StrCpy $FolioMainButton 0
FunctionEnd

; Draws the button bitmap for the native control on the stack.
Function ${UN}FolioDrawButton
  Pop $R9 ; visual state: enabled, focused, hovered, pressed
  Pop $R8 ; text
  Pop $R7 ; control
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  Push $7
  Push $8
  Push $9
  IntOp $0 $R9 & 1
  ${If} $0 <> 0
    StrCpy $8 $FolioAccentRef
    StrCpy $9 $FolioOnAccentRef
    IntOp $0 $R9 & 4
    ${If} $0 <> 0
      StrCpy $8 $FolioHoverRef
    ${EndIf}
    IntOp $0 $R9 & 8
    ${If} $0 <> 0
      StrCpy $8 $FolioPressedRef
    ${EndIf}
  ${Else}
    StrCpy $8 $FolioTrackRef
    StrCpy $9 $FolioInk3Ref
  ${EndIf}

  System::Call '*(i, i, i, i) p .r6'
  System::Call 'user32::GetClientRect(p R7, p r6)'
  System::Call '*$6(i, i, i .r4, i .r5)'
  System::Call 'user32::GetDC(p 0) p .r0'
  System::Call 'gdi32::CreateCompatibleDC(p r0) p .r1'
  System::Call 'user32::ReleaseDC(p 0, p r0)'
  ; A top-down 24-bit bitmap: GDI text leaves alpha alone in a 32-bit one.
  IntOp $7 0 - $5
  System::Call '*(i 40, i r4, i r7, &i2 1, &i2 24, i 0, i 0, i 0, i 0, i 0, i 0, i 0) p .r0'
  System::Call 'gdi32::CreateDIBSection(p r1, p r0, i 0, *p .r7, p 0, i 0) p .r2'
  System::Free $0
  System::Call 'gdi32::SelectObject(p r1, p r2) p .r3'

  ; The page color around the corners.
  System::Call 'gdi32::CreateSolidBrush(i $FolioBgRef) p .r0'
  System::Call 'user32::FillRect(p r1, p r6, p r0)'
  System::Call 'gdi32::DeleteObject(p r0)'

  ; The rounded rectangle in GDI+ ARGB: two rectangles and four circles.
  IntOp $0 $8 & 0xFF
  IntOp $0 $0 << 16
  IntOp $7 $8 & 0xFF00
  IntOp $0 $0 | $7
  IntOp $7 $8 >> 16
  IntOp $7 $7 & 0xFF
  IntOp $0 $0 | $7
  IntOp $8 $0 | 0xFF000000
  System::Call 'gdiplus::GdipCreateFromHDC(p r1, *p .r0)'
  System::Call 'gdiplus::GdipSetSmoothingMode(p r0, i 4)'
  System::Call 'gdiplus::GdipCreateSolidFill(i r8, *p .r8)'
  !insertmacro FolioScale $R6 9 ; corner radius
  IntOp $R3 $R6 * 2
  IntOp $R4 $4 - $R3
  IntOp $R5 $5 - $R3
  System::Call 'gdiplus::GdipFillRectangleI(p r0, p r8, i R6, i 0, i R4, i r5)'
  System::Call 'gdiplus::GdipFillRectangleI(p r0, p r8, i 0, i R6, i r4, i R5)'
  System::Call 'gdiplus::GdipFillEllipseI(p r0, p r8, i 0, i 0, i R3, i R3)'
  System::Call 'gdiplus::GdipFillEllipseI(p r0, p r8, i R4, i 0, i R3, i R3)'
  System::Call 'gdiplus::GdipFillEllipseI(p r0, p r8, i 0, i R5, i R3, i R3)'
  System::Call 'gdiplus::GdipFillEllipseI(p r0, p r8, i R4, i R5, i R3, i R3)'
  System::Call 'gdiplus::GdipDeleteBrush(p r8)'
  System::Call 'gdiplus::GdipDeleteGraphics(p r0)'

  ; The label.
  System::Call 'gdi32::SelectObject(p r1, p $FolioFontButton)'
  System::Call 'gdi32::SetBkMode(p r1, i 1)'
  System::Call 'gdi32::SetTextColor(p r1, i r9)'
  System::Call 'user32::DrawTextW(p r1, w R8, i -1, p r6, i 0x25)' ; DT_CENTER | DT_VCENTER | DT_SINGLELINE

  IntOp $0 $R9 & 2
  ${If} $0 <> 0
    !insertmacro FolioScale $0 4
    IntOp $4 $4 - $0
    IntOp $5 $5 - $0
    System::Call '*$6(i r0, i r0, i r4, i r5)'
    System::Call 'user32::DrawFocusRect(p r1, p r6)'
  ${EndIf}

  System::Call 'gdi32::SelectObject(p r1, p r3)'
  System::Call 'gdi32::DeleteDC(p r1)'
  System::Free $6
  SendMessage $R7 ${BM_SETIMAGE} 0 $2 $0
  StrCpy $FolioButtonBitmap $2
  ${If} $0 <> 0
    System::Call 'gdi32::DeleteObject(p r0)'
  ${EndIf}
  Pop $9
  Pop $8
  Pop $7
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; Next page (past the last page, the window closes).
Function ${UN}FolioNext
  Pop $0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd

Function ${UN}FolioToggleCheck
  Pop $0
  SendMessage $FolioCheckBox ${BM_GETCHECK} 0 0 $0
  ${If} $0 = ${BST_CHECKED}
    SendMessage $FolioCheckBox ${BM_SETCHECK} ${BST_UNCHECKED} 0
  ${Else}
    SendMessage $FolioCheckBox ${BM_SETCHECK} ${BST_CHECKED} 0
  ${EndIf}
FunctionEnd

; Restyles the built-in progress page, with the title on the stack.
Function ${UN}FolioStyleProgress
  Pop $6
  Call ${UN}FolioHideButtons
  FindWindow $5 "#32770" "" $HWNDPARENT
  !insertmacro FolioPaint $5 page
  System::Call 'user32::SetWindowPos(p r5, p 0, i 0, i 0, i $FolioClientWidth, i $FolioClientHeight, i 0x16)'
  ; The details list and its button stay out of sight.
  GetDlgItem $0 $5 1016
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $5 1027
  ShowWindow $0 ${SW_HIDE}

  !insertmacro FolioLogo $1 $5 66 64
  !insertmacro FolioText $1 $5 142 36 "$6" $FolioFontTitle ink

  ; A thin, flat bar in the accent color.
  GetDlgItem $0 $5 1004
  System::Call 'uxtheme::SetWindowTheme(p r0, w "", w "")'
  System::Call 'user32::GetWindowLongW(p r0, i ${GWL_STYLE}) i .r1'
  IntOp $1 $1 | ${PBS_SMOOTH}
  System::Call 'user32::SetWindowLongW(p r0, i ${GWL_STYLE}, i r1)'
  System::Call 'user32::SetWindowLongW(p r0, i ${GWL_EXSTYLE}, i 0)'
  SendMessage $0 ${PBM_SETBARCOLOR} 0 $FolioAccentRef
  SendMessage $0 ${PBM_SETBKCOLOR} 0 $FolioTrackRef
  IntOp $1 $FolioWidth * 15
  IntOp $1 $1 / 100
  IntOp $2 $FolioWidth * 70
  IntOp $2 $2 / 100
  !insertmacro FolioScale $1 $1
  !insertmacro FolioScale $2 $2
  !insertmacro FolioScale $3 196
  !insertmacro FolioScale $4 4
  System::Call 'user32::SetWindowPos(p r0, p 0, i r1, i r3, i r2, i r4, i 0x34)'
  ; What it is doing, under the bar.
  GetDlgItem $0 $5 1006
  SendMessage $0 ${WM_SETFONT} $FolioFontSmall 1
  !insertmacro FolioPaint $0 ink3
  System::Call 'user32::GetWindowLongW(p r0, i ${GWL_STYLE}) i .r1'
  ; The low five bits are the static's type; keep them, then center and ellipsize.
  IntOp $1 $1 & 0xFFFFFFE0
  IntOp $1 $1 | ${SS_CENTER}
  IntOp $1 $1 | ${SS_PATHELLIPSIS}
  System::Call 'user32::SetWindowLongW(p r0, i ${GWL_STYLE}, i r1)'
  !insertmacro FolioScale $1 24
  !insertmacro FolioScale $2 $FolioInner
  !insertmacro FolioScale $3 212
  !insertmacro FolioScale $4 20
  System::Call 'user32::SetWindowPos(p r0, p 0, i r1, i r3, i r2, i r4, i 0x34)'
FunctionEnd
!macroend
!insertmacro FolioSharedFunctions ""
!insertmacro FolioSharedFunctions "un."

; ---- Installer: install or update ----------------------------------------------

Function FolioPageMain
  ${IfThen} $PassiveMode = 1 ${|} Abort ${|}
  !insertmacro FolioDetectState
  nsDialogs::Create 1018
  Pop $0
  !insertmacro FolioPaint $0 page

  !insertmacro FolioLogo $1 dialog 34 64
  !insertmacro FolioText $1 dialog 108 44 "${PRODUCTNAME}" $FolioFontHero ink
  !insertmacro FolioText $1 dialog 152 24 "$(FolioTagline)" $FolioFontBody ink2
  ${If} $FolioUpdating = 1
    StrCpy $6 "$(FolioUpdate)"
    StrCpy $7 "$(FolioUpdateNote)"
  ${Else}
    StrCpy $6 "$(FolioInstall)"
    StrCpy $7 "$(FolioVersion)"
  ${EndIf}
  !insertmacro FolioText $1 dialog 194 20 "$7" $FolioFontSmall ink3
  !insertmacro FolioButton "" $1 240 176 "$6" 1
  ${NSD_OnClick} $1 FolioNext

  ; Bottom line: where it goes and, for a new install, a way to change it.
  IntOp $2 $FolioHeight - 40
  IntOp $3 $FolioWidth - 116
  !insertmacro FolioControl $FolioLocationText dialog STATIC ${FOLIO_PATH} 0 24 $2 $3 20 "$INSTDIR" $FolioFontSmall
  !insertmacro FolioPaint $FolioLocationText ink3
  ${If} $FolioUpdating = 0
    IntOp $3 $FolioWidth - 84
    !insertmacro FolioControl $1 dialog LINK ${__NSD_Link_STYLE} 0 $3 $2 60 20 "$(FolioChange)" $FolioFontSmall
    !insertmacro FolioPaint $1 link
    ${NSD_OnClick} $1 FolioChangeLocation
  ${EndIf}

  Call FolioHideButtons
  nsDialogs::Show
  Call FolioReleaseButton
FunctionEnd

Function FolioPageMainLeave
  ; Nothing to check; the page only starts the install.
FunctionEnd

Function FolioChangeLocation
  Pop $0
  nsDialogs::SelectFolderDialog "$(FolioChooseFolder)" $INSTDIR
  Pop $0
  ${If} $0 != error
  ${AndIf} $0 != ""
    ; Like the directory page: a chosen parent folder gets a folder of its own.
    StrCpy $1 $0 1 -1
    ${If} $1 == "\"
      StrCpy $0 $0 -1
    ${EndIf}
    StrLen $1 "${PRODUCTNAME}"
    IntOp $1 0 - $1
    StrCpy $2 $0 "" $1
    ${If} $2 != "${PRODUCTNAME}"
      StrCpy $0 "$0\${PRODUCTNAME}"
    ${EndIf}
    StrCpy $INSTDIR $0
    SendMessage $FolioLocationText ${WM_SETTEXT} 0 "STR:$INSTDIR"
  ${EndIf}
FunctionEnd

Function FolioPageProgress
  ${If} $FolioUpdating = 1
    Push "$(FolioUpdating)"
  ${Else}
    Push "$(FolioInstalling)"
  ${EndIf}
  Call FolioStyleProgress
FunctionEnd

; ---- Installer: finish ---------------------------------------------------------

Function FolioPageFinish
  ${IfThen} $PassiveMode = 1 ${|} Abort ${|}
  nsDialogs::Create 1018
  Pop $0
  !insertmacro FolioPaint $0 page
  StrCpy $FolioLaunchApp 1

  !insertmacro FolioLogo $1 dialog 34 64
  !insertmacro FolioText $1 dialog 110 36 "$(FolioReady)" $FolioFontTitle ink
  !insertmacro FolioText $1 dialog 150 22 "$(FolioReadyText)" $FolioFontBody ink2
  ${If} $UpdateMode = 1
    StrCpy $2 0
  ${Else}
    StrCpy $2 1
  ${EndIf}
  !insertmacro FolioCheck "" $1 178 "$(FolioDesktopShortcut)" $2
  !insertmacro FolioButton "" $1 224 176 "$(FolioOpen)" 1
  ${NSD_OnClick} $1 FolioNext
  !insertmacro FolioLink $1 276 "$(FolioClose)"
  ${NSD_OnClick} $1 FolioCloseOnly

  Call FolioHideButtons
  nsDialogs::Show
  Call FolioReleaseButton
FunctionEnd

Function FolioCloseOnly
  Pop $0
  StrCpy $FolioLaunchApp 0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd

Function FolioPageFinishLeave
  SendMessage $FolioCheckBox ${BM_GETCHECK} 0 0 $0
  ${If} $0 = ${BST_CHECKED}
    Call CreateOrUpdateDesktopShortcut
  ${EndIf}
  ${If} $FolioLaunchApp = 1
    Call RunMainBinary
  ${EndIf}
FunctionEnd

; ---- Uninstaller -----------------------------------------------------------------

Function un.FolioPageConfirm
  ${IfThen} $PassiveMode = 1 ${|} Abort ${|}
  nsDialogs::Create 1018
  Pop $0
  !insertmacro FolioPaint $0 page

  !insertmacro FolioLogo $1 dialog 34 64
  !insertmacro FolioText $1 dialog 110 36 "$(FolioUninstallTitle)" $FolioFontTitle ink
  !insertmacro FolioText $1 dialog 150 42 "$(FolioUninstallText)" $FolioFontBody ink2
  !insertmacro FolioCheck un. $1 196 "$(FolioDeleteData)" 0
  !insertmacro FolioButton un. $1 236 176 "$(FolioUninstall)" 1
  ${NSD_OnClick} $1 un.FolioNext
  !insertmacro FolioLink $1 284 "$(FolioCancel)"
  ${NSD_OnClick} $1 un.FolioQuit

  Call un.FolioHideButtons
  nsDialogs::Show
  Call un.FolioReleaseButton
FunctionEnd

Function un.FolioPageConfirmLeave
  ; Read by the Uninstall section.
  SendMessage $FolioCheckBox ${BM_GETCHECK} 0 0 $DeleteAppDataCheckboxState
  ; Go straight to the done page once the files are gone.
  SetAutoClose true
FunctionEnd

Function un.FolioQuit
  Pop $0
  Quit
FunctionEnd

Function un.FolioPageProgress
  Push "$(FolioUninstalling)"
  Call un.FolioStyleProgress
FunctionEnd

Function un.FolioPageDone
  ${If} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    Abort
  ${EndIf}

  nsDialogs::Create 1018
  Pop $0
  !insertmacro FolioPaint $0 page

  !insertmacro FolioLogo $1 dialog 34 64
  !insertmacro FolioText $1 dialog 110 36 "$(FolioRemoved)" $FolioFontTitle ink
  !insertmacro FolioText $1 dialog 150 22 "$(FolioRemovedText)" $FolioFontBody ink2
  !insertmacro FolioButton un. $1 224 176 "$(FolioClose)" 1
  ${NSD_OnClick} $1 un.FolioNext

  Call un.FolioHideButtons
  nsDialogs::Show
  Call un.FolioReleaseButton
FunctionEnd
