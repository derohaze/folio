# Folio Studio — first release

## Scope
Local desktop document editor with a project library, rich text, explicit PDF preview and PDF export. Arabic and English are supported. AI, Word and Excel are outside this release.

## Design
React and Tiptap own editing and interaction. A small Tauri command layer stores projects in SQLite and renders Typst source through a bundled Typst executable. Preview and export use the same PDF bytes. Browser development uses local storage and a browser print fallback.

## Review and decisions
- Preserve edits automatically and show save errors. Store a versioned project payload for future changes.
- Escape all user text in Typst source to prevent accidental markup execution.
- Render only on request and discard stale previews after edits.
- Bundle the compiler for each target. Windows and macOS packaging need target-specific binaries and signing for public distribution.
- Verify the web build and native build separately. Browser preview is an approximation until the desktop runtime is used.
