import '../legacyBrand';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type AccentId = 'neutral' | 'teal' | 'blue' | 'rose';
export type EditorFontSize = 'small' | 'medium' | 'large';
export type ModelProvider = 'nous'|'deepseek'|'openai'|'gemini'|'anthropic'|'ollama'|'compatible';

type Preferences = {
  accent: AccentId;
  reduceMotion: boolean;
  editorFontSize: EditorFontSize;
  spellcheck: boolean;
  showWordCount: boolean;
  autoOpenPreview: boolean;
  defaultShowCover: boolean;
  modelProvider: ModelProvider;
  modelOverrides: Partial<Record<ModelProvider,string>>;
};
type SettingsState = Preferences & {
  update: (patch: Partial<Preferences>) => void;
  reset: () => void;
};

export const defaultPreferences: Preferences = {
  accent: 'neutral', reduceMotion: false, editorFontSize: 'medium', spellcheck: true,
  showWordCount: true, autoOpenPreview: true, defaultShowCover: true,
  modelProvider:'deepseek', modelOverrides:{},
};

export const useSettings = create<SettingsState>()(persist((set) => ({
  ...defaultPreferences,
  update: patch => set(patch),
  reset: () => set(defaultPreferences),
}), {
  name: 'folio-settings-v1',
  version: 4,
  migrate: (persisted: any, version) => ({...persisted,
    ...(version < 2 && persisted?.accent === 'violet' ? {accent:'neutral'} : {}),
    ...(version < 4 && ['keyruo','nous'].includes(persisted?.modelProvider) ? {modelProvider:'deepseek'} : {}),
  }),
  partialize: state => ({ accent: state.accent, reduceMotion: state.reduceMotion, editorFontSize: state.editorFontSize,
    spellcheck: state.spellcheck, showWordCount: state.showWordCount, autoOpenPreview: state.autoOpenPreview,
    defaultShowCover: state.defaultShowCover, modelProvider:state.modelProvider, modelOverrides:state.modelOverrides }),
}));

export const editorFontSizes: Record<EditorFontSize, string> = { small: '13px', medium: '14px', large: '16px' };
