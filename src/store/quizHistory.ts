import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../utils/storage';

export interface QuizAttempt {
  id: string;
  date: string;
  mode: 'categorie' | 'mixte' | 'examen' | 'erreurs';
  categorie?: string;
  total: number;
  correct: number;
  durationSec: number;
  wrongQuestionIds: string[];
  perCategory: Record<string, { correct: number; total: number }>;
}

export interface DriveRecord {
  id: string;
  scenarioId: string;
  titre: string;
  date: string;
  score: number;
  livesLeft: number;
  errorsCount: number;
  completed: boolean;
}

interface QuizHistoryState {
  attempts: QuizAttempt[];
  lastWrongIds: string[];
  driveRecords: DriveRecord[];
  addAttempt: (attempt: QuizAttempt) => void;
  addDriveRecord: (record: DriveRecord) => void;
  clearHistory: () => void;
}

export const useQuizHistoryStore = create<QuizHistoryState>()(
  persist(
    (set) => ({
      attempts: [],
      lastWrongIds: [],
      driveRecords: [],
      addAttempt: (attempt) =>
        set((state) => ({
          attempts: [attempt, ...state.attempts].slice(0, 50),
          lastWrongIds: attempt.wrongQuestionIds,
        })),
      addDriveRecord: (record) =>
        set((state) => ({
          driveRecords: [record, ...state.driveRecords].slice(0, 50),
        })),
      clearHistory: () => set({ attempts: [], lastWrongIds: [], driveRecords: [] }),
    }),
    {
      name: 'permis-ivoire-history',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
    }
  )
);
