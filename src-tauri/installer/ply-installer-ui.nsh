; Ply's installer and uninstaller pages: a dark page in Ply's palette with the
; app logo, drawn with nsDialogs + GDI instead of the classic wizard.
; Installer: install or update, progress, finish.
; Uninstaller: confirm, progress, done.
; ASCII only: NSIS reads this file with the script's code page.
; The techniques (custom pages, GDI+ rounded button bitmap, DWM title bar) are
; standard NSIS/Windows calls; the page flow follows Tauri's NSIS template.
!include nsDialogs.nsh
!include WinMessages.nsh

; ---- Strings (English; add another language above each group to translate) ---
LangString PlyTagline ${LANG_ENGLISH} "A calm, local workspace for your documents."
LangString PlyVersion ${LANG_ENGLISH} "Version ${VERSION}"
LangString PlyUpdateNote ${LANG_ENGLISH} "Version ${VERSION} - updates the copy already on this PC"
LangString PlyInstall ${LANG_ENGLISH} "Install"
LangString PlyUpdate ${LANG_ENGLISH} "Update"
LangString PlyInstalling ${LANG_ENGLISH} "Installing ${PRODUCTNAME}"
LangString PlyUpdating ${LANG_ENGLISH} "Updating ${PRODUCTNAME}"
LangString PlyReady ${LANG_ENGLISH} "${PRODUCTNAME} is ready"
LangString PlyReadyText ${LANG_ENGLISH} "Write straight away. Everything you make stays on this device."
LangString PlyDesktopShortcut ${LANG_ENGLISH} "Create a desktop shortcut"
LangString PlyOpen ${LANG_ENGLISH} "Open ${PRODUCTNAME}"
LangString PlyClose ${LANG_ENGLISH} "Close"
LangString PlyChange ${LANG_ENGLISH} "Change"
LangString PlyChooseFolder ${LANG_ENGLISH} "Choose where to install ${PRODUCTNAME}"
LangString PlyUninstallTitle ${LANG_ENGLISH} "Remove ${PRODUCTNAME}?"
LangString PlyUninstallText ${LANG_ENGLISH} "The app is removed from this PC. Your documents stay unless you tick the box below."
LangString PlyDeleteData ${LANG_ENGLISH} "Also delete my documents and settings"
LangString PlyUninstall ${LANG_ENGLISH} "Uninstall"
LangString PlyCancel ${LANG_ENGLISH} "Cancel"
LangString PlyUninstalling ${LANG_ENGLISH} "Removing ${PRODUCTNAME}"
LangString PlyRemoved ${LANG_ENGLISH} "${PRODUCTNAME} was removed"
LangString PlyRemovedText ${LANG_ENGLISH} "Your documents are still on this device."

; ---- Styles (combined here because System::Call cannot OR them) -------------
!define PLY_CENTER 0x50000181 ; WS_CHILD | WS_VISIBLE | SS_CENTER | SS_NOTIFY | SS_NOPREFIX
!define PLY_LABEL 0x50000180  ; WS_CHILD | WS_VISIBLE | SS_NOTIFY | SS_NOPREFIX
!define PLY_PATH 0x50008180   ; ... | SS_PATHELLIPSIS
!define PLY_BUTTON 0x50018080 ; WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_BITMAP | BS_FLAT
!define PLY_ICON 0x50000043   ; WS_CHILD | WS_VISIBLE | SS_ICON | SS_REALSIZECONTROL
!define PLY_CHECK 0x50010003  ; WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_AUTOCHECKBOX
!define /ifndef SS_CENTER 0x1
!define /ifndef SS_PATHELLIPSIS 0x8000
!define /ifndef STM_SETICON 0x170
!define /ifndef STM_SETIMAGE 0x172
!define /ifndef PBM_SETBARCOLOR 0x409
!define /ifndef PBM_SETBKCOLOR 0x2001
!define /ifndef PBS_SMOOTH 0x1
!define /ifndef GWL_STYLE -16
!define /ifndef GWL_EXSTYLE -20

; ---- Palette (Ply's dark theme) ---------------------------------------------
; SetCtlColors takes RGB hex; GDI drawing needs COLORREF, converted below.
!define PLY_BG 141414
!define PLY_INK F2F2F6
!define PLY_INK2 B4B4C0
!define PLY_INK3 7E7E8C
!define PLY_ACCENT A77AFF
!define PLY_ON_ACCENT 1A1026
!define PLY_TRACK 2A2A32

!macro PlyPaint HWND ROLE
  !insertmacro PlyPaint_${ROLE} ${HWND}
!macroend
!macro PlyPaint_page HWND
  SetCtlColors ${HWND} PLY_INK PLY_BG
!macroend
!macro PlyPaint_ink HWND
  SetCtlColors ${HWND} PLY_INK PLY_BG
!macroend
!macro PlyPaint_ink2 HWND
  SetCtlColors ${HWND} PLY_INK2 PLY_BG
!macroend
!macro PlyPaint_ink3 HWND
  SetCtlColors ${HWND} PLY_INK3 PLY_BG
!macroend
!macro PlyPaint_link HWND
  SetCtlColors ${HWND} PLY_ACCENT PLY_BG
!macroend

Var PlyDpi
Var PlyWidth ; page size at 96 DPI
Var PlyHeight
Var PlyInner ; page width less side margins
Var PlyClientWidth
Var PlyClientHeight
Var PlyBgRef ; palette as COLORREF (0x00BBGGRR) for GDI
Var PlyAccentRef
Var PlyOnAccentRef
Var PlyTrackRef
Var PlyInk3Ref
Var PlyHoverRef
Var PlyPressedRef
Var PlyFontHero
Var PlyFontTitle
Var PlyFontBody
Var PlyFontSmall
Var PlyFontButton
Var PlyCheckBox
Var PlyButtonBitmap
Var PlyMainButton
Var PlyButtonState
Var PlyUpdating ; 1 when a copy is already installed
Var PlyLaunchApp
Var PlyLocationText

!macro PlyScale VAR VALUE
  IntOp ${VAR} ${VALUE} * $PlyDpi
  IntOp ${VAR} ${VAR} / 96
!macroend

; RRGGBB to a COLORREF (0x00BBGGRR).
!macro PlyColorRef VAR HEX
  IntOp $R8 0x${HEX} + 0
  IntOp $R9 $R8 & 0xFF
  IntOp $R9 $R9 << 16
  IntOp ${VAR} $R8 & 0xFF00
  IntOp ${VAR} ${VAR} | $R9
  IntOp $R8 $R8 >> 16
  IntOp ${VAR} ${VAR} | $R8
!macroend

; A font PX pixels high (at 96 DPI) in the app's typeface.
!macro PlyFont VAR PX WEIGHT
  !insertmacro PlyScale $R0 ${PX}
  IntOp $R0 0 - $R0
  System::Call 'gdi32::CreateFontW(i R0, i 0, i 0, i 0, i ${WEIGHT}, i 0, i 0, i 0, i 1, i 0, i 0, i 5, i 0, w "IBM Plex Sans Arabic") p .s'
  Pop ${VAR}
!macroend

; Calls one of the shared functions in the installer's or uninstaller's copy.
!macro PlyCall NAME
  !ifdef __UNINSTALL__
    Call un.${NAME}
  !else
    Call ${NAME}
  !endif
!macroend

; ---- Controls -----------------------------------------------------------------
; OUT = a control at X, Y, W x H (pixels at 96 DPI). PARENT "dialog" puts it on
; the current nsDialogs page; a window handle puts it on that window.
!macro PlyControl OUT PARENT CLASS STYLE EXSTYLE X Y W H TEXT FONT
  !insertmacro PlyScale $R1 ${X}
  !insertmacro PlyScale $R2 ${Y}
  !insertmacro PlyScale $R3 ${W}
  !insertmacro PlyScale $R4 ${H}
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
!macro PlyTextWidth OUT TEXT FONT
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
  IntOp ${OUT} ${OUT} / $PlyDpi
!macroend

; A line of text centered on the page.
!macro PlyText OUT PARENT Y H TEXT FONT ROLE
  !insertmacro PlyControl ${OUT} ${PARENT} STATIC ${PLY_CENTER} 0 24 ${Y} $PlyInner ${H} "${TEXT}" ${FONT}
  !insertmacro PlyPaint ${OUT} ${ROLE}
!macroend

; A link-colored line of text centered at Y.
!macro PlyLink OUT Y TEXT
  !insertmacro PlyTextWidth $R5 "${TEXT}" $PlyFontBody
  IntOp $R5 $R5 + 2
  IntOp $R0 $PlyWidth - $R5
  IntOp $R0 $R0 / 2
  !insertmacro PlyControl ${OUT} dialog LINK ${__NSD_Link_STYLE} 0 $R0 ${Y} $R5 22 "${TEXT}" $PlyFontBody
  !insertmacro PlyPaint ${OUT} link
!macroend

; The main accent button: a native button whose face is a GDI+ rounded bitmap,
; so it keeps keyboard focus, hover and pressed feedback.
!macro PlyButton OUT Y W TEXT ENABLED
  IntOp $R0 $PlyWidth - ${W}
  IntOp $R0 $R0 / 2
  !insertmacro PlyControl ${OUT} dialog BUTTON ${PLY_BUTTON} 0 $R0 ${Y} ${W} 40 "${TEXT}" $PlyFontButton
  EnableWindow ${OUT} ${ENABLED}
  StrCpy $PlyMainButton ${OUT}
  StrCpy $PlyButtonState -1
  Push ${OUT}
  Push "${TEXT}"
  Push ${ENABLED}
  !insertmacro PlyCall PlyDrawButton
  !ifdef __UNINSTALL__
    ${NSD_CreateTimer} un.PlyButtonFeedback 50
  !else
    ${NSD_CreateTimer} PlyButtonFeedback 50
  !endif
!macroend

; A check box with its label, centered together at Y; OUT is the box.
!macro PlyCheck OUT Y TEXT CHECKED
  !insertmacro PlyTextWidth $R5 "${TEXT}" $PlyFontBody
  IntOp $R0 $R5 + 24
  IntOp $R5 $R5 + 8
  IntOp $R0 $PlyWidth - $R0
  IntOp $R0 $R0 / 2
  IntOp $R6 ${Y} + 2
  !insertmacro PlyControl ${OUT} dialog BUTTON ${PLY_CHECK} 0 $R0 $R6 16 18 "" 0
  !insertmacro PlyPaint ${OUT} page
  System::Call 'uxtheme::SetWindowTheme(p ${OUT}, w "DarkMode_Explorer", p 0)'
  ${If} ${CHECKED} = 1
    SendMessage ${OUT} ${BM_SETCHECK} ${BST_CHECKED} 0
  ${EndIf}
  StrCpy $PlyCheckBox ${OUT}
  IntOp $R0 $R0 + 24
  !insertmacro PlyControl $R6 dialog STATIC ${PLY_LABEL} 0 $R0 ${Y} $R5 22 "${TEXT}" $PlyFontBody
  !insertmacro PlyPaint $R6 ink2
  ${NSD_OnClick} $R6 PlyToggleCheck
!macroend

; The app icon, SIZE pixels square (at 96 DPI), centered at Y.
!macro PlyLogo OUT PARENT Y SIZE
  IntOp $R0 $PlyWidth - ${SIZE}
  IntOp $R0 $R0 / 2
  !insertmacro PlyControl ${OUT} ${PARENT} STATIC ${PLY_ICON} 0 $R0 ${Y} ${SIZE} ${SIZE} "" 0
  !insertmacro PlyPaint ${OUT} page
  !insertmacro PlyScale $R6 ${SIZE}
  System::Call 'kernel32::GetModuleHandleW(p 0) p .R5'
  ; Resource 103 is the (un)installer icon, built from the app's icon.ico.
  System::Call 'user32::LoadImageW(p R5, i 103, i 1, i R6, i R6, i 0) p .R5'
  SendMessage ${OUT} ${STM_SETICON} $R5 0
!macroend

; Installs the app's fonts privately for this process, so the pages use them.
!macro PlyExtractFonts
  InitPluginsDir
  File "/oname=$PLUGINSDIR\ply-regular.ttf" "${TAURIDIR}\fonts\IBMPlexSansArabic-Regular.ttf"
  File "/oname=$PLUGINSDIR\ply-bold.ttf" "${TAURIDIR}\fonts\IBMPlexSansArabic-Bold.ttf"
  System::Call 'gdi32::AddFontResourceExW(w "$PLUGINSDIR\ply-regular.ttf", i 0x10, p 0)'
  System::Call 'gdi32::AddFontResourceExW(w "$PLUGINSDIR\ply-bold.ttf", i 0x10, p 0)'
!macroend

; Remembers whether an earlier copy is installed (in-place upgrade).
!macro PlyDetectState
  ReadRegStr $R0 SHCTX "${UNINSTKEY}" "DisplayVersion"
  ${If} $R0 != ""
    StrCpy $PlyUpdating 1
  ${Else}
    StrCpy $PlyUpdating 0
  ${EndIf}
!macroend

; ---- Shared functions (built once for the installer, once for the uninstaller) --

!macro PlySharedFunctions UN

Function ${UN}PlyLoadTheme
  System::Call 'user32::GetDpiForWindow(p $HWNDPARENT) i .s'
  Pop $PlyDpi
  ${If} $PlyDpi < 96
    StrCpy $PlyDpi 96
  ${EndIf}

  !insertmacro PlyColorRef $PlyBgRef ${PLY_BG}
  !insertmacro PlyColorRef $PlyAccentRef ${PLY_ACCENT}
  !insertmacro PlyColorRef $PlyOnAccentRef ${PLY_ON_ACCENT}
  !insertmacro PlyColorRef $PlyTrackRef ${PLY_TRACK}
  !insertmacro PlyColorRef $PlyInk3Ref ${PLY_INK3}
  !insertmacro PlyColorRef $PlyHoverRef B78FFF
  !insertmacro PlyColorRef $PlyPressedRef 9364E8

  ; GDI+ draws the button faces (smooth corners).
  System::Call '*(i 1, p 0, i 0, i 0) p .r1'
  System::Call 'gdiplus::GdiplusStartup(*p .r0, p r1, p 0)'
  System::Free $1

  !insertmacro PlyFont $PlyFontHero 32 600
  !insertmacro PlyFont $PlyFontTitle 24 600
  !insertmacro PlyFont $PlyFontBody 14 400
  !insertmacro PlyFont $PlyFontSmall 12 400
  !insertmacro PlyFont $PlyFontButton 14 600
FunctionEnd

; Runs once the main window exists: hides the wizard chrome and the nav
; buttons, paints the title bar and gives the page the whole window.
Function ${UN}PlyGuiInit
  Call ${UN}PlyLoadTheme
  !insertmacro PlyPaint $HWNDPARENT page

  ; Windows 11: dark title bar in the page color.
  StrCpy $0 1
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 20, *i $0, i 4)'
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 35, *i $PlyBgRef, i 4)'

  ; Branding, header and separators (1028, 1034-1039), plus the 1256 footer.
  ${ForEach} $1 1028 1039 + 1
    GetDlgItem $0 $HWNDPARENT $1
    ${If} $0 <> 0
      ShowWindow $0 ${SW_HIDE}
    ${EndIf}
  ${Next}
  GetDlgItem $0 $HWNDPARENT 1256
  ShowWindow $0 ${SW_HIDE}
  Call ${UN}PlyHideButtons

  ; One window size for every language, kept centered where NSIS put it.
  System::Call '*(i, i, i, i) p .r1'
  System::Call 'user32::GetWindowRect(p $HWNDPARENT, p r1)'
  System::Call '*$1(i .r4, i .r5, i .r6, i .r7)'
  System::Call 'user32::GetClientRect(p $HWNDPARENT, p r1)'
  System::Call '*$1(i, i, i .r2, i .r3)'
  System::Free $1
  IntOp $6 $6 - $4
  IntOp $7 $7 - $5
  !insertmacro PlyScale $8 500
  !insertmacro PlyScale $9 360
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
  StrCpy $PlyClientWidth $2
  StrCpy $PlyClientHeight $3
  IntOp $PlyWidth $2 * 96
  IntOp $PlyWidth $PlyWidth / $PlyDpi
  IntOp $PlyHeight $3 * 96
  IntOp $PlyHeight $PlyHeight / $PlyDpi
  IntOp $PlyInner $PlyWidth - 48
FunctionEnd

; The Back, Next and Cancel buttons (3, 1, 2); NSIS shows them again on every page.
Function ${UN}PlyHideButtons
  ${ForEach} $1 1 3 + 1
    GetDlgItem $0 $HWNDPARENT $1
    ShowWindow $0 ${SW_HIDE}
  ${Next}
FunctionEnd

; Native buttons handle input; poll only their visual state.
Function ${UN}PlyButtonFeedback
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  System::Call 'user32::IsWindowEnabled(p $PlyMainButton) i .r0'
  ${If} $0 <> 0
    StrCpy $0 1
    SendMessage $PlyMainButton ${BM_GETSTATE} 0 0 $1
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
    ${If} $3 = $PlyMainButton
      IntOp $0 $0 | 4
    ${EndIf}
  ${EndIf}
  ${If} $0 <> $PlyButtonState
    StrCpy $PlyButtonState $0
    System::Call 'user32::GetWindowTextW(p $PlyMainButton, w .r1, i ${NSIS_MAX_STRLEN})'
    Push $PlyMainButton
    Push $1
    Push $0
    Call ${UN}PlyDrawButton
  ${EndIf}
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function ${UN}PlyReleaseButton
  ${NSD_KillTimer} ${UN}PlyButtonFeedback
  System::Call 'gdi32::DeleteObject(p $PlyButtonBitmap)'
  StrCpy $PlyButtonBitmap 0
  StrCpy $PlyMainButton 0
FunctionEnd

; Draws the button bitmap for the native control on the stack.
Function ${UN}PlyDrawButton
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
    StrCpy $8 $PlyAccentRef
    StrCpy $9 $PlyOnAccentRef
    IntOp $0 $R9 & 4
    ${If} $0 <> 0
      StrCpy $8 $PlyHoverRef
    ${EndIf}
    IntOp $0 $R9 & 8
    ${If} $0 <> 0
      StrCpy $8 $PlyPressedRef
    ${EndIf}
  ${Else}
    StrCpy $8 $PlyTrackRef
    StrCpy $9 $PlyInk3Ref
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
  System::Call 'gdi32::CreateSolidBrush(i $PlyBgRef) p .r0'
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
  !insertmacro PlyScale $R6 9 ; corner radius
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
  System::Call 'gdi32::SelectObject(p r1, p $PlyFontButton)'
  System::Call 'gdi32::SetBkMode(p r1, i 1)'
  System::Call 'gdi32::SetTextColor(p r1, i r9)'
  System::Call 'user32::DrawTextW(p r1, w R8, i -1, p r6, i 0x25)' ; DT_CENTER | DT_VCENTER | DT_SINGLELINE

  IntOp $0 $R9 & 2
  ${If} $0 <> 0
    !insertmacro PlyScale $0 4
    IntOp $4 $4 - $0
    IntOp $5 $5 - $0
    System::Call '*$6(i r0, i r0, i r4, i r5)'
    System::Call 'user32::DrawFocusRect(p r1, p r6)'
  ${EndIf}

  System::Call 'gdi32::SelectObject(p r1, p r3)'
  System::Call 'gdi32::DeleteDC(p r1)'
  System::Free $6
  SendMessage $R7 ${BM_SETIMAGE} 0 $2 $0
  StrCpy $PlyButtonBitmap $2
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
Function ${UN}PlyNext
  Pop $0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd

Function ${UN}PlyToggleCheck
  Pop $0
  SendMessage $PlyCheckBox ${BM_GETCHECK} 0 0 $0
  ${If} $0 = ${BST_CHECKED}
    SendMessage $PlyCheckBox ${BM_SETCHECK} ${BST_UNCHECKED} 0
  ${Else}
    SendMessage $PlyCheckBox ${BM_SETCHECK} ${BST_CHECKED} 0
  ${EndIf}
FunctionEnd

; Restyles the built-in progress page, with the title on the stack.
Function ${UN}PlyStyleProgress
  Pop $6
  Call ${UN}PlyHideButtons
  FindWindow $5 "#32770" "" $HWNDPARENT
  !insertmacro PlyPaint $5 page
  System::Call 'user32::SetWindowPos(p r5, p 0, i 0, i 0, i $PlyClientWidth, i $PlyClientHeight, i 0x16)'
  ; The details list and its button stay out of sight.
  GetDlgItem $0 $5 1016
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $5 1027
  ShowWindow $0 ${SW_HIDE}

  !insertmacro PlyLogo $1 $5 66 64
  !insertmacro PlyText $1 $5 142 36 "$6" $PlyFontTitle ink

  ; A thin, flat bar in the accent color.
  GetDlgItem $0 $5 1004
  System::Call 'uxtheme::SetWindowTheme(p r0, w "", w "")'
  System::Call 'user32::GetWindowLongW(p r0, i ${GWL_STYLE}) i .r1'
  IntOp $1 $1 | ${PBS_SMOOTH}
  System::Call 'user32::SetWindowLongW(p r0, i ${GWL_STYLE}, i r1)'
  System::Call 'user32::SetWindowLongW(p r0, i ${GWL_EXSTYLE}, i 0)'
  SendMessage $0 ${PBM_SETBARCOLOR} 0 $PlyAccentRef
  SendMessage $0 ${PBM_SETBKCOLOR} 0 $PlyTrackRef
  IntOp $1 $PlyWidth * 15
  IntOp $1 $1 / 100
  IntOp $2 $PlyWidth * 70
  IntOp $2 $2 / 100
  !insertmacro PlyScale $1 $1
  !insertmacro PlyScale $2 $2
  !insertmacro PlyScale $3 196
  !insertmacro PlyScale $4 4
  System::Call 'user32::SetWindowPos(p r0, p 0, i r1, i r3, i r2, i r4, i 0x34)'
  ; What it is doing, under the bar.
  GetDlgItem $0 $5 1006
  SendMessage $0 ${WM_SETFONT} $PlyFontSmall 1
  !insertmacro PlyPaint $0 ink3
  System::Call 'user32::GetWindowLongW(p r0, i ${GWL_STYLE}) i .r1'
  ; The low five bits are the static's type; keep them, then center and ellipsize.
  IntOp $1 $1 & 0xFFFFFFE0
  IntOp $1 $1 | ${SS_CENTER}
  IntOp $1 $1 | ${SS_PATHELLIPSIS}
  System::Call 'user32::SetWindowLongW(p r0, i ${GWL_STYLE}, i r1)'
  !insertmacro PlyScale $1 24
  !insertmacro PlyScale $2 $PlyInner
  !insertmacro PlyScale $3 212
  !insertmacro PlyScale $4 20
  System::Call 'user32::SetWindowPos(p r0, p 0, i r1, i r3, i r2, i r4, i 0x34)'
FunctionEnd
!macroend
!insertmacro PlySharedFunctions ""
!insertmacro PlySharedFunctions "un."

; ---- Installer: install or update ----------------------------------------------

Function PlyPageMain
  ${IfThen} $PassiveMode = 1 ${|} Abort ${|}
  !insertmacro PlyDetectState
  nsDialogs::Create 1018
  Pop $0
  !insertmacro PlyPaint $0 page

  !insertmacro PlyLogo $1 dialog 34 64
  !insertmacro PlyText $1 dialog 108 44 "${PRODUCTNAME}" $PlyFontHero ink
  !insertmacro PlyText $1 dialog 152 24 "$(PlyTagline)" $PlyFontBody ink2
  ${If} $PlyUpdating = 1
    StrCpy $6 "$(PlyUpdate)"
    StrCpy $7 "$(PlyUpdateNote)"
  ${Else}
    StrCpy $6 "$(PlyInstall)"
    StrCpy $7 "$(PlyVersion)"
  ${EndIf}
  !insertmacro PlyText $1 dialog 194 20 "$7" $PlyFontSmall ink3
  !insertmacro PlyButton $1 240 176 "$6" 1
  ${NSD_OnClick} $1 PlyNext

  ; Bottom line: where it goes and, for a new install, a way to change it.
  IntOp $2 $PlyHeight - 40
  IntOp $3 $PlyWidth - 116
  !insertmacro PlyControl $PlyLocationText dialog STATIC ${PLY_PATH} 0 24 $2 $3 20 "$INSTDIR" $PlyFontSmall
  !insertmacro PlyPaint $PlyLocationText ink3
  ${If} $PlyUpdating = 0
    IntOp $3 $PlyWidth - 84
    !insertmacro PlyControl $1 dialog LINK ${__NSD_Link_STYLE} 0 $3 $2 60 20 "$(PlyChange)" $PlyFontSmall
    !insertmacro PlyPaint $1 link
    ${NSD_OnClick} $1 PlyChangeLocation
  ${EndIf}

  Call PlyHideButtons
  nsDialogs::Show
  Call PlyReleaseButton
FunctionEnd

Function PlyPageMainLeave
  ; Nothing to check; the page only starts the install.
FunctionEnd

Function PlyChangeLocation
  Pop $0
  nsDialogs::SelectFolderDialog "$(PlyChooseFolder)" $INSTDIR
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
    SendMessage $PlyLocationText ${WM_SETTEXT} 0 "STR:$INSTDIR"
  ${EndIf}
FunctionEnd

Function PlyPageProgress
  ${If} $PlyUpdating = 1
    Push "$(PlyUpdating)"
  ${Else}
    Push "$(PlyInstalling)"
  ${EndIf}
  Call PlyStyleProgress
FunctionEnd

; ---- Installer: finish ---------------------------------------------------------

Function PlyPageFinish
  ${IfThen} $PassiveMode = 1 ${|} Abort ${|}
  nsDialogs::Create 1018
  Pop $0
  !insertmacro PlyPaint $0 page
  StrCpy $PlyLaunchApp 1

  !insertmacro PlyLogo $1 dialog 34 64
  !insertmacro PlyText $1 dialog 110 36 "$(PlyReady)" $PlyFontTitle ink
  !insertmacro PlyText $1 dialog 150 22 "$(PlyReadyText)" $PlyFontBody ink2
  ${If} $UpdateMode = 1
    StrCpy $2 0
  ${Else}
    StrCpy $2 1
  ${EndIf}
  !insertmacro PlyCheck $1 178 "$(PlyDesktopShortcut)" $2
  !insertmacro PlyButton $1 224 176 "$(PlyOpen)" 1
  ${NSD_OnClick} $1 PlyNext
  !insertmacro PlyLink $1 276 "$(PlyClose)"
  ${NSD_OnClick} $1 PlyCloseOnly

  Call PlyHideButtons
  nsDialogs::Show
  Call PlyReleaseButton
FunctionEnd

Function PlyCloseOnly
  Pop $0
  StrCpy $PlyLaunchApp 0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd

Function PlyPageFinishLeave
  SendMessage $PlyCheckBox ${BM_GETCHECK} 0 0 $0
  ${If} $0 = ${BST_CHECKED}
    Call CreateOrUpdateDesktopShortcut
  ${EndIf}
  ${If} $PlyLaunchApp = 1
    Call RunMainBinary
  ${EndIf}
FunctionEnd

; ---- Uninstaller -----------------------------------------------------------------

Function un.PlyPageConfirm
  ${IfThen} $PassiveMode = 1 ${|} Abort ${|}
  nsDialogs::Create 1018
  Pop $0
  !insertmacro PlyPaint $0 page

  !insertmacro PlyLogo $1 dialog 34 64
  !insertmacro PlyText $1 dialog 110 36 "$(PlyUninstallTitle)" $PlyFontTitle ink
  !insertmacro PlyText $1 dialog 150 42 "$(PlyUninstallText)" $PlyFontBody ink2
  !insertmacro PlyCheck $1 196 "$(PlyDeleteData)" 0
  !insertmacro PlyButton $1 236 176 "$(PlyUninstall)" 1
  ${NSD_OnClick} $1 un.PlyNext
  !insertmacro PlyLink $1 284 "$(PlyCancel)"
  ${NSD_OnClick} $1 un.PlyQuit

  Call un.PlyHideButtons
  nsDialogs::Show
  Call un.PlyReleaseButton
FunctionEnd

Function un.PlyPageConfirmLeave
  ; Read by the Uninstall section.
  SendMessage $PlyCheckBox ${BM_GETCHECK} 0 0 $DeleteAppDataCheckboxState
  ; Go straight to the done page once the files are gone.
  SetAutoClose true
FunctionEnd

Function un.PlyQuit
  Pop $0
  Quit
FunctionEnd

Function un.PlyPageProgress
  Push "$(PlyUninstalling)"
  Call un.PlyStyleProgress
FunctionEnd

Function un.PlyPageDone
  ${If} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    Abort
  ${EndIf}

  nsDialogs::Create 1018
  Pop $0
  !insertmacro PlyPaint $0 page

  !insertmacro PlyLogo $1 dialog 34 64
  !insertmacro PlyText $1 dialog 110 36 "$(PlyRemoved)" $PlyFontTitle ink
  !insertmacro PlyText $1 dialog 150 22 "$(PlyRemovedText)" $PlyFontBody ink2
  !insertmacro PlyButton $1 224 176 "$(PlyClose)" 1
  ${NSD_OnClick} $1 un.PlyNext

  Call un.PlyHideButtons
  nsDialogs::Show
  Call un.PlyReleaseButton
FunctionEnd
