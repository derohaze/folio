# Folio interface design

All application UI should follow the existing Folio design. Reuse shared controls
and the color, typography and motion tokens in `src/workspace/workspace.css`.
Keep dialogs, menus, buttons and tooltips consistent with the surrounding workspace.

## Tooltips

Use `data-tip` on a control to show the shared tooltip through
`TooltipProvider`. Give icon-only controls an `aria-label` as well. Use translated
labels where appropriate. Avoid native HTML `title` attributes on controls.

## Verification

Check Arabic and English text, keyboard focus, and placement near viewport edges.
The production build runs `bun run check:ui` to check tooltip placement and
prevent native title tooltips on HTML controls. Review other new interface
elements against the shared styles before shipping.
