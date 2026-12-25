# Microsoft Store (MSIX) preparation — Folio

Status: **STORE CERTIFICATION PENDING / NOT PREPARED FOR SUBMISSION YET**.

Microsoft Store can sign MSIX packages with a Microsoft-trusted certificate at no
cost, but Store signing applies only to packages delivered through the Store.
It does **not** make the GitHub Releases NSIS installer trusted, and it does not
replace SignPath signing for GitHub downloads.

## Why MSIX helps

* Packages submitted to the Microsoft Store and accepted are signed by Microsoft.
* Users install and update through the Store, which avoids the "Unknown publisher" SmartScreen prompt for the Store-signed package.
* The MSIX package has its own identity (`Publisher` must match the Partner Center publisher identity, e.g. `CN=<publisher ID>`).

## Preparation steps (owner, in Partner Center)

1. Create a Microsoft Partner Center account (individual or company) and reserve the app name **Folio** (free for open-source/free apps; no purchase needed).
2. Copy the **Publisher** identity (`CN=...`) and **Package/Identity Name** from Partner Center.
3. Put these values in `src-tauri/installer/msix/AppxManifest.xml` (replace `CN=REPLACE_WITH_PARTNER_CENTER_PUBLISHER` and `Folio` identity name if different).
4. Build the Windows release binary with `bun run desktop:build`.
5. Assemble an MSIX layout from the Tauri build output:
   * `folio.exe` (renamed `Folio.exe` with `EntryPoint="Windows.FullTrustApplication"` for a Win32 packaged app)
   * bundled resources (`fonts/`, `typst.exe` if the offline bundle is used)
   * the PNG assets from `src-tauri/icons/` (Square44x44Logo, Square150x150Logo, StoreLogo, Wide310x150Logo)
6. Package with the Windows SDK:

   ```powershell
   makeappx pack /d .\msix-layout /p .\Folio.msix /o
   ```

7. Upload `Folio.msix` to the Partner Center submission and wait for certification (status: `STORE CERTIFICATION PENDING`). Microsoft signs the package after certification.
8. After the Store listing is live, verify installation on clean Windows 10/11 and record the Store-signed package signature:
   `Get-AppxPackage Folio | Select-Object SignatureKind, Publisher, Status`.

## Current limitations

* The MSIX layout and manifest are templates only; no MSIX has been built or submitted yet.
* Tauri produces the NSIS installer, not MSIX, so the packaging step stays a separate script or workflow until a Store submission is actually planned.
* No Store acceptance is guaranteed. Keep the GitHub Releases download path working.
