import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { AppSettings, DEFAULT_SETTINGS } from '../types';

const storage = new MMKV({ id: 'nexus-settings' });

interface SettingsState extends AppSettings {
  load: () => void;
  update: (patch: Partial<AppSettings>) => void;
  reset: () => void;
}

function loadFromStorage(): AppSettings {
  const raw = storage.getString('app_settings');
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...loadFromStorage(),

  load: () => {
    set(loadFromStorage());
  },

  update: (patch) => {
    const next = { ...get(), ...patch };
    set(next);
    // Persist (strip functions)
    const { load, update, reset, ...data } = next;
    storage.set('app_settings', JSON.stringify(data));
  },

  reset: () => {
    set({ ...DEFAULT_SETTINGS });
    storage.delete('app_settings');
  },
}));
