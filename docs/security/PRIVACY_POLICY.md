# Privacy Policy — Folio

Last updated: 2026-12-25

Folio is a local-first desktop application. This program will not transfer any
information to other networked systems unless specifically requested by the user
or the person installing or operating it.

## Data stored on the device

* Documents, folders, templates and workspace settings are stored only on your device.
* On desktop, documents and folders are stored in a local SQLite database in the app data folder (`com.folio.desktop`). Each record is encrypted with AES-256-GCM before it is written to the database. The encryption key is generated on first run. On Windows it is sealed with the system Data Protection API (DPAPI) for the current Windows user before it is stored in the per-user app data folder (`folio.key`), so another Windows user or a copied key file alone cannot unlock it. Keys saved as plain text by older builds are re-sealed automatically on first start, and existing encrypted records stay readable. On macOS and Linux the key file stays in the app data folder with owner-only permissions.
* The app does not create accounts, does not include analytics, advertising or crash-reporting SDKs, and does not send telemetry.

## Network access

* **PDF compiler download (Windows, x64, first PDF export on the lightweight installer):** Folio downloads Typst 0.13.1 from the official Typst GitHub release (`https://github.com/typst/typst/releases/...`) and verifies the archive and executable SHA-256 hashes. This request is required only when the user exports or previews a PDF for the first time. No user content is sent; GitHub receives standard web request data such as IP address.
* **Website and release downloads:** visiting [github.com/derohaze/folio](https://github.com/derohaze/folio) or downloading releases is subject to GitHub's privacy policy.
* **Code signing:** Windows may contact Microsoft services to check the signature and SmartScreen reputation of the installer. Those checks are performed by Windows, not by Folio.

## Permissions and file access

Folio reads files you choose to import and writes files you choose to export
(PDF, Word, Excel). It does not scan or upload other files.

## Uninstallation

Uninstalling Folio removes the application files through Windows "Apps & features".
Local app data can be removed by deleting the `com.folio.desktop` folder in the
user's app data directory.

## Third-party components

Folio uses open-source libraries, including Tauri, React, TipTap, Typst (Apache-2.0),
and the fonts bundled with the app. Their licenses are listed in the repository
and in the application's about/dependency metadata.

## Contact

Questions about this policy: open an issue at
https://github.com/derohaze/folio/issues.
