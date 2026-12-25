import React from 'react';

/** Pill toggle used for every on/off setting instead of checkboxes. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label}
    className={'switch ' + (checked ? 'on' : '')} onClick={() => onChange(!checked)}>
    <span className="switch-thumb"/>
  </button>;
}
