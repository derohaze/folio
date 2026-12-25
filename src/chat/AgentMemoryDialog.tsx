import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useI18n } from '../i18n';
import { saveAgentMemory, validMemory } from './agentMemory';
import { memoryRepository, type AgentMemory } from './memoryRepository';

export function AgentMemoryDialog({onClose}: {onClose: () => void}) {
  const {t} = useI18n();
  const [notes, setNotes] = useState<AgentMemory[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    memoryRepository.list<AgentMemory>('memories').then(rows => {
      if (active) setNotes(rows.sort((a, b) => b.createdAt - a.createdAt));
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!validMemory(draft) || busy) return;
    setBusy(true); setError(false);
    try { const note = await saveAgentMemory(draft); setNotes(old => [note, ...old]); setDraft(''); }
    catch { setError(true); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    setBusy(true); setError(false);
    try { await memoryRepository.remove('memories', id); setNotes(old => old.filter(n => n.id !== id)); }
    catch { setError(true); } finally { setBusy(false); }
  }
  return <Modal title={t('Agent memory')} onClose={onClose}>
    <p className="memory-description">{t('Notes are stored on this device. Relevant notes are sent to the model when used.')}</p>
    <form onSubmit={add} className="memory-form">
      <textarea dir="auto" value={draft} onChange={e => setDraft(e.target.value)} maxLength={500} aria-label={t('Memory note')}
        placeholder={t('Memory note')}/>
      <button className="primary" disabled={!validMemory(draft) || busy}>{t('Add memory')}</button>
    </form>
    {error && <p role="alert" className="field-error">{t('Local memory is unavailable. Changes may not be saved.')}</p>}
    <div className="memory-list">
      {notes.length === 0 && !error && <p>{t('No saved memories')}</p>}
      {notes.map(note => <div key={note.id} className="memory-note"><span dir="auto">{note.text}</span>
        <button type="button" className="icon-btn" disabled={busy} aria-label={t('Delete')} data-tip={t('Delete')}
          onClick={() => { void remove(note.id); }}><Trash2 size={15}/></button></div>)}
    </div>
  </Modal>;
}
