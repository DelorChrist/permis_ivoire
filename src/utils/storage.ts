import type { StateStorage } from 'zustand/middleware';

const memoryStorage = new Map<string, string>();

export function isLocalStorageAvailable(): boolean {
  try {
    const key = '__permis_ivoire_test__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safe StateStorage wrapper for Zustand persist.
 * Falls back to in-memory storage if localStorage is blocked or full (e.g. private browsing).
 */
export const safeStorage: StateStorage = {
  getItem: (name: string): string | null => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return memoryStorage.get(name) ?? null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      memoryStorage.set(name, value);
    }
  },
  removeItem: (name: string): void => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      memoryStorage.delete(name);
    }
  },
};

export function clearMemoryStorageForTests() {
  memoryStorage.clear();
}
