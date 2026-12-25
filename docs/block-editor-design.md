# Block editor

The editor keeps the existing rich-text HTML as the document format. A component
palette inserts headings, paragraphs, tables, lists, quotes and page breaks.
Blocks can be reordered with a drag handle or move buttons. The selection
inspector stores validated PDF styling attributes on the selected top-level block.

The PDF renderer reads the same attributes, and the preview uses the existing
debounced local compiler. Existing documents without attributes retain their
template styles. Color values are opaque RGB colors because PDF table and text
styles use solid colors.

The main risks are losing formatting during moves and changes not reaching the
PDF. Moves use one editor transaction. Styling is serialized with the block,
and rendering validates every attribute before constructing Typst.

The inspector edits table header colors for tables and block colors for other
components. Typography and the accent color can also be changed in template
settings. The color picker runs locally and accepts HEX values.

Review covered dragging a component into the editor, changing its style,
moving a page break, and opening the side-by-side preview. A generated PDF
test checks text size, color, table header colors and page breaks across the
plain, report and modern templates. Run it with `npm run test:blocks`.
The test requires Python with PyMuPDF and the bundled Typst executable for
the host platform. Set `TYPST_BIN` and `PYTHON` to use other executable paths.
