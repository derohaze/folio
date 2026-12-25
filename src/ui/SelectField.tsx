import React from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown } from 'lucide-react';
import { useI18n } from '../i18n';

export function SelectField({value, options, onChange, id, ariaLabel, className = '', compact = false, menuClassName = ''}: {
  value: string; options: {value: string; label: string}[]; onChange: (value: string) => void; id?: string; ariaLabel?: string;
  className?: string; compact?: boolean; menuClassName?: string;
}) {
  const {dir} = useI18n();
  const current = options.find(option => option.value === value);
  return <Menu.Root dir={dir} modal={false}>
    <Menu.Trigger type="button" id={id} className={'select-trigger' + (compact ? ' select-compact' : '') + (className ? ' ' + className : '')} aria-label={ariaLabel}>
      <span className="select-value">{current?.label ?? ''}</span>
      <ChevronDown size={15} className="select-chevron" aria-hidden="true"/>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Content className={'select-menu' + (compact ? ' select-menu-compact' : '') + (menuClassName ? ' ' + menuClassName : '')} sideOffset={compact ? 4 : 6} collisionPadding={10} align="start">
        <Menu.RadioGroup value={value} onValueChange={onChange}>
          {options.map(option => <Menu.RadioItem key={option.value} value={option.value} className="select-item">
            <span className="select-mark"><Menu.ItemIndicator><Check size={14}/></Menu.ItemIndicator></span>
            <span className="select-label">{option.label}</span>
          </Menu.RadioItem>)}
        </Menu.RadioGroup>
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>;
}
