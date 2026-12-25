import '../legacyBrand';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type AccentId = 'neutral' | 'teal' | 'blue' | 'rose';
export type EditorFontSize = 'small' | 'medium' | 'large';

type Preferences = {
  accent: AccentId;
  reduceMotion: boolean;
  editorFontSize: EditorFontSize;
  spellcheck: boolean;
  showWordCount: boolean;
  autoOpenPreview: boolean;
  defaultShowCover: boolean;
};
type SettingsState = Preferences & {
  update: (patch: Partial<Preferences>) => void;
  reset: () => void;
};

export const defaultPreferences: Preferences = {
  accent: 'neutral', reduceMotion: false, editorFontSize: 'medium', spellcheck: true,
  showWordCount: true, autoOpenPreview: true, defaultShowCover: true,
};

export const useSettings = create<SettingsState>()(persist((set) => ({
  ...defaultPreferences,
  update: patch => set(patch),
  reset: () => set(defaultPreferences),
}), {
  name: 'folio-settings-v1',
  version: 2,
  migrate: (persisted: any, version) => version < 2 && persisted?.accent === 'violet'
    ? { ...persisted, accent: 'neutral' } : persisted,
  partialize: state => ({ accent: state.accent, reduceMotion: state.reduceMotion, editorFontSize: state.editorFontSize,
    spellcheck: state.spellcheck, showWordCount: state.showWordCount, autoOpenPreview: state.autoOpenPreview,
    defaultShowCover: state.defaultShowCover }),
}));

export const editorFontSizes: Record<EditorFontSize, string> = { small: '13px', medium: '14px', large: '16px' };
