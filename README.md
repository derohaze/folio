# Folio

Folio is a local-first desktop workspace for writing polished documents and exporting them as PDFs. It brings project organization, a block-based editor, reusable report templates, and a live document preview together in one focused app.

Built with Tauri 2, Rust, React, TypeScript, Tiptap, and Typst. The interface is available in Arabic and English, and documents stay on your device.

![Folio workspace screenshot](docs/screenshots/workspace.png)

## Features

- Organize work into projects and nested folders; rename, move, and delete items or drag projects between folders.
- Write with headings, paragraphs, lists, and configurable tables.
- Choose report templates and customize cover details, including an optional logo.
- Preview documents as you work, adjust the reading layout, and export the finished document to PDF.
- Switch the interface between Arabic and English.
- Store desktop projects locally in SQLite; browser development uses local storage.

## Development

Install [Bun](https://bun.sh/), the [Rust toolchain](https://www.rust-lang.org/tools/install), and the prerequisites for [Tauri](https://v2.tauri.app/start/prerequisites/). On Windows, install the Microsoft C++ Build Tools and WebView2. On macOS, install Xcode Command Line Tools.

Start the desktop app (the setup script installs JavaScript dependencies and the local Typst compiler when needed):

```sh
bun run dev
```

Start the browser development server instead:

```sh
bun run dev:web
```

Then open <http://127.0.0.1:1420>. PDF rendering requires the local Typst compiler.

## Build

Create a desktop release bundle for the current platform:

```sh
bun run desktop:build
```

Build each target platform separately. Public releases may require platform signing and macOS notarization.

## Project scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | Set up local dependencies and start the Tauri desktop app |
| `bun run dev:web` | Start the Vite browser development server |
| `bun run build` | Type-check TypeScript and build the web app |
| `bun run desktop:build` | Build the desktop app for the current platform |
| `bun run test:blocks` | Run the block-to-PDF checks |
| `bun run templates:previews` | Regenerate template preview images (requires PyMuPDF and Typst) |

## Template previews

Preview PDFs and images are stored in `src/assets/template-previews`. They use fictional sample content. To regenerate them after changing a template, install PyMuPDF and Typst, then run `bun run templates:previews`. Set `TYPST_BIN` or `PYTHON` to use non-default executable paths.

## Current limitations

Advanced page layout and general image placement are not yet supported. Word, Excel, and AI workflows are not part of the current release.
