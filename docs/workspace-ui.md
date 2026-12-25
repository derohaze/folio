# Workspace interface

## Scope

Keep the document editor and PDF template. Add a docked PDF preview, interface language settings, folders, and project actions. The document language remains independent of the interface language.

## Design

- Use Hugeicons Stroke Rounded for application controls and Radix primitives for menus and dialogs.
- Keep the sidebar and editor in place. Open the PDF in a resizable pane on the opposite side. Render with Typst and display the resulting pages with PDF.js.
- Save folders alongside projects in SQLite. A project has an optional folder ID. A folder has an optional parent ID.
- Move items through the context menu or by dragging. Prevent moving a folder into itself or its descendants.
- Store the interface language locally. Apply RTL to translated text and dialogs while keeping the workspace panes in stable positions.
- Use a neutral dark palette and explicit background colors for the window, webview, panels, inputs and scrollbars. Animate the preview and menus with a short cubic-bezier transition and respect reduced motion.

## Review and fixes

- Closing a pane during rendering can leave stale results. Ignore completed renders after the project or pane state changes.
- A folder deletion must preserve documents. Move its children to the parent before deleting the folder.
- Dragging alone is inaccessible. Provide the same move operation in a keyboard-accessible menu.
- Arabic document content must survive an interface language change. Translate controls only.
- Narrow windows need room for editing. Allow sidebar collapse and constrain the preview width.

## References

- https://uiarc.dev/components/context-menu
- https://uiarc.dev/components/resizable-panels
- https://transitions.dev/studio.html?lib=panel-reveal
- https://beui.dev/
- https://bencho.dev/blocks
- https://hugeicons.com/react-icons
