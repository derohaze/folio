// Preserve preferences from the previous brand when the new keys are absent.
try {
  for (const [previous, current] of [
    ['ply-settings-v1', 'folio-settings-v1'],
    ['ply-workspace-ui-v1', 'folio-workspace-ui-v1'],
    ['ply-reference-workspace-v2', 'folio-reference-workspace-v2'],
  ]) {
    const value = localStorage.getItem(previous);
    if (value !== null && localStorage.getItem(current) === null) localStorage.setItem(current, value);
  }
} catch { /* Storage can be unavailable in private browser contexts. */ }
