# Presentation workspace

## Goal

Create an editable presentation from local sales data and a logo, with a scoped
assistant, live preview and native PowerPoint export. Preserve the existing
document formats and local storage.

## Design

The project record gains an optional versioned deck. Slides and chart series
have stable IDs. Data references retain the source file, fingerprint, sheet,
range, units and rounding. Chart point styling is stored separately from values.
Existing records without a deck continue to load unchanged.

The workspace and assistant share a command validator. Commands carry a base
revision, operation ID and selection scope. Validate the complete batch before
committing, reject stale revisions and out-of-scope IDs, and retain inverse
snapshots for undo and redo. Persist through the existing encrypted project
storage. Imported files stay local and are never interpreted as instructions.

The slide renderer and PowerPoint exporter use the same slide geometry. Export
native text and charts using PptxGenJS. PDF export uses the existing Typst
renderer. The assistant receives a bounded selection and source summary only
when the user explicitly requests an assistant edit. The provider returns a
validated proposal through an allowlisted tool. The user reviews and applies
it to the selected element. Local controls remain
available without a provider. Generation plans stable slide IDs first and
commits batches so interrupted work can resume.

Source ranges use explicit sheet names and one-based row and column coordinates.
Refresh requires choosing a replacement file and confirming the changed values.
Missing rows, renamed sheets and unsupported formulas produce errors. Point
styles use stable source row IDs. Source bytes and hashes identify each version.

Slide coordinates use inches on a 13.333 by 7.5 canvas. PDF uses fixed pages
with the same coordinates and fonts. Native charts carry an embedded workbook.
The desktop save command checks the stored revision while holding the database
lock. Browser storage uses a single-window writer. Failed saves leave the
previous revision visible. Operation IDs and history survive reopening.

## Verification

Exercise the 100, 120, 90, 150 sales fixture, source refresh, selection scope,
revisions, undo and redo, native chart XML and embedded workbook, and exported
PDF rendering. Check Arabic and English labels and keyboard access. Record
unsupported formats and external services in the delivery report.

## Alternatives

An external presentation service would introduce a separate deployment and
data boundary. Keep it optional until an adapter can verify a pinned version
and its export fidelity. Flattening slides into images would prevent editing
chart data in PowerPoint.

## Independent review and resolution

The EGM design critic identified missing tool registration, formula error handling,
concurrent writes and fixed-page PDF geometry. Use literal numeric source cells
until a bounded formula evaluator exists. Desktop encryption applies to SQLite;
browser storage remains unencrypted and quota limited. Limit imported archives
and history. Review edits before applying them to the selection.

The initial workspace targets new presentations and selected chart edits.
Conservative editing of arbitrary Office packages, OCR and hosted presentation
services remain separate work. A local editor avoids a separate service and
retains editable chart data, with limited support for imported layouts.
