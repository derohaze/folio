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

The lightweight installer downloads the Typst PDF compiler from its official release on first PDF use and verifies its checksum. This requires an internet connection once. Documents and other workspace data stay on the device, encrypted at rest in the desktop app.

Release signing is configured for SignPath Foundation and is pending approval; until a signed release is published, Windows may display a SmartScreen warning. Check the release page for the signature status before publishing.

## Code signing policy

**Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).**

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

The [Windows workflow](.github/workflows/windows-release.yml) checks builds on pushes and pull requests. Pushing a `v*` tag builds the installer and publishes it with its checksum to GitHub Releases. Keep the tag aligned with the version in `brand.json`.

## Brand assets and screenshots

The SVG logo variants live in [assets/brand](assets/brand). Run `bun run brand:icons` to regenerate desktop and web icons from the square icon. Brand metadata is managed in `brand.json` and applied by the build scripts.

To refresh screenshots, start `bun run dev:web`, install Python Playwright and Chrome, then run `python scripts/capture-screenshots.py`. The script uses an isolated browser profile and sample content.

## PDF compiler

Folio uses [Typst](https://github.com/typst/typst), distributed under the Apache 2.0 license. The Windows x64 runtime is pinned to version 0.13.1 with archive and executable SHA-256 checks. Template preview regeneration requires Typst and PyMuPDF and is available through `bun run templates:previews`.
