# Desktop workspace

## Layout

Use the supplied reference for the title bar, narrow icon rail, recessed workspace sidebar and black content canvas. The title bar shows the Folio mark alone. The sidebar contains search, a folder/tag switch and a keyboard-navigable tree. Folder cards use original layered SVG artwork.

The existing editor and PDF preview remain available by opening a document. The workspace is the initial screen. Keep interface direction separate from document direction.

## Storage

Reuse the existing SQLite project and folder records. Optional metadata records favorites, tags, trash and workspace membership. Store display preferences and workspace navigation locally. Existing records belong to the default workspace.

## Review

- Preserve existing documents and the application identifier.
- Provide keyboard alternatives to drag and drop.
- Keep trash recoverable and ask before permanent deletion.
- Prevent folder cycles and keep descendants with their parent.
- Use real PDF rendering and retain the existing export flow.
- Test small and large desktop layouts, search, navigation, editing and persistence.
