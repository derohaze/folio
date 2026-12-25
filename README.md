<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/folio-wordmark-dark.svg">
    <img src="assets/brand/folio-wordmark-light.svg" width="280" alt="Folio">
  </picture>
</p>

<p align="center">A local-first desktop workspace for writing, organizing, and exporting documents.</p>

<p align="center">
  <a href="https://github.com/derohaze/folio/releases/latest"><img src="https://img.shields.io/github/v/release/derohaze/folio?label=release&color=6550D9" alt="Latest release"></a>
  <a href="https://github.com/derohaze/folio/actions/workflows/windows-release.yml"><img src="https://github.com/derohaze/folio/actions/workflows/windows-release.yml/badge.svg" alt="Windows build"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64-15141C" alt="Windows x64">
</p>

## Download

Get **Folio-windows-x64-setup.exe** from the [latest release](https://github.com/derohaze/folio/releases/latest). The release also includes a SHA-256 checksum.

The lightweight installer downloads the Typst PDF compiler from its official release on first PDF use and verifies its checksum. This requires an internet connection once. Documents and other workspace data stay on the device, encrypted at rest in the desktop app. On Windows, the key is sealed with the system Data Protection API (DPAPI) for the current user.

Code signing is not active yet because SignPath Foundation requires an OSI-approved open-source license, and Folio now uses a non-commercial license (see License below). Releases built from `main` are published automatically and marked **unsigned build** until a signing certificate is configured; Windows may display an unknown-publisher or SmartScreen warning. Check the release page for the signature status.

## License

Folio is free software for **non-commercial use only**, under the [PolyForm Noncommercial License 1.0.0](LICENSE). You may use, study, change and share it for personal, educational, charitable, research or other non-commercial purposes. **You may not sell Folio, bundle it into a paid product, or use it commercially.** Anyone who receives a copy must receive the same license and copyright notice.

## Code signing policy

The signing workflow is prepared for [SignPath.io](https://about.signpath.io/) and the SignPath Foundation certificate, but SignPath Foundation requires an OSI-approved open-source license. The non-commercial license above is not OSI-approved, so Foundation signing is not currently available. The workflow still signs and verifies automatically if a compatible signing service is configured; otherwise it publishes a clearly marked unsigned build.

* Committers and reviewers: [repository owner and maintainers](https://github.com/derohaze/folio/graphs/contributors).
* Approvers: [derohaze (repository owner)](https://github.com/derohaze).
* Full policy: [docs/security/CODE_SIGNING_POLICY.md](docs/security/CODE_SIGNING_POLICY.md).
* Privacy policy: [docs/security/PRIVACY_POLICY.md](docs/security/PRIVACY_POLICY.md). This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

## Screenshots

### Workspace

![Folio workspace with folders and documents](docs/screenshots/workspace.png)

### Editor and live preview

![Folio document editor beside its live preview](docs/screenshots/editor.png)

## Features

- Organize documents in nested folders and workspaces.
- Edit rich text, tables, lists, images, and page breaks.
- Create documents, spreadsheets, and PDF reports with live previews.
- Choose report templates and customize covers.
- Switch between Arabic and English interfaces.
- Store desktop projects locally in SQLite.

## Development

Install [Bun](https://bun.sh/), [Rust](https://www.rust-lang.org/tools/install), and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). On Windows, install the Microsoft C++ Build Tools and WebView2.

```sh
bun install --frozen-lockfile
bun run dev
```

The development setup downloads Typst when needed. For browser-only UI development, run `bun run dev:web` and open <http://127.0.0.1:1420>. Run `bun run setup` first to enable browser PDF rendering.

## Build and release

```sh
bun run build                 # Type-check and build the web UI
bun run desktop:build         # Lightweight Windows installer
bun run test:blocks           # PDF block checks
bun run test:office           # Word and Excel export checks
cargo test --release --locked --manifest-path src-tauri/Cargo.toml
```

The installer is written to `src-tauri/target/release/bundle/nsis/`. To build an offline installer with Typst included, run `bun run setup` followed by `bun run desktop:build:offline`.

The [Windows workflow](.github/workflows/windows-release.yml) checks builds on pull requests. Every push to `main` (and every `v*` tag aligned with `brand.json`) builds, tests and publishes the latest Windows release automatically. If the current version tag already points to an older commit, the workflow creates a `v<version>-build.<run>` tag so the latest release always matches the pushed commit. Versions come from `brand.json`.

## Brand assets and screenshots

The SVG logo variants live in [assets/brand](assets/brand). Run `bun run brand:icons` to regenerate desktop and web icons from the square icon. Brand metadata is managed in `brand.json` and applied by the build scripts.

To refresh screenshots, start `bun run dev:web`, install Python Playwright and Chrome, then run `python scripts/capture-screenshots.py`. The script uses an isolated browser profile and sample content.

## PDF compiler

Folio uses [Typst](https://github.com/typst/typst), distributed under the Apache 2.0 license. The Windows x64 runtime is pinned to version 0.13.1 with archive and executable SHA-256 checks. Template preview regeneration requires Typst and PyMuPDF and is available through `bun run templates:previews`.
