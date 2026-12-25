import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';

export function ChatResponseActions({text, t, onRegenerate}: {
  text: string; t: (key: string) => string; onRegenerate?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [copyState, setCopyState] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!copyState) return;
    const timer = window.setTimeout(() => setCopyState(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copy() {
    const rendered = root.current?.parentElement?.querySelector<HTMLElement>('.chat-response')?.innerText;
    try { await navigator.clipboard.writeText(rendered || text); setCopyState('copied'); }
    catch { setCopyState('failed'); }
  }

  const icon = {size:15, strokeWidth:1.8};
  return <div ref={root} className="chat-response-actions" dir="ltr">
    {text && <button type="button" data-tip={t('Copy')} aria-label={t('Copy')} onClick={() => { void copy(); }}>
      {copyState === 'copied' ? <Check {...icon}/> : <Copy {...icon}/>}
    </button>}
    {onRegenerate && <button type="button" data-tip={t('Regenerate')} aria-label={t('Regenerate')} onClick={onRegenerate}>
      <RotateCcw {...icon}/>
    </button>}
    {copyState === 'failed' && <span className="chat-copy-error" role="status">{t('Copy failed')}</span>}
  </div>;
}
