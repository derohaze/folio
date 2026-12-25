import React, { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from './icons';
import { useI18n } from '../i18n';

export function Modal({ title, onClose, children, className = '', testId }: {
  title: string; onClose: () => void; children: React.ReactNode; className?: string; testId?: string;
}) {
  const { t, dir } = useI18n();
  const previous = useRef(document.activeElement as HTMLElement | null);
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay"/>
      <Dialog.Content className={'dialog-surface ' + className} dir={dir} data-testid={testId}
        onPointerDownOutside={e => { if ((e.target as Element | null)?.closest?.('.cp-panel')) e.preventDefault(); }}
        onFocusOutside={e => { if ((e.target as Element | null)?.closest?.('.cp-panel')) e.preventDefault(); }}
        onCloseAutoFocus={e => { e.preventDefault(); previous.current?.focus(); }}>
        <div className="modal-head"><Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close className="icon-btn" aria-label={t('Close')}><X/></Dialog.Close>
        </div>
        <Dialog.Description className="sr-only">{title}</Dialog.Description>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
