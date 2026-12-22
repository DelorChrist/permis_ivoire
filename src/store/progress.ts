import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../utils/storage';

export interface FlashcardBoxState {
  box: 1 | 2 | 3; // Leitner boxes
  nextReviewAt: string;
}

interface ProgressState {
  version: number;
  learnedSignIds: string[];
  completedLessonIds: string[];
  flashcards: Record<string, FlashcardBoxState>;
  lastVisitedLessonCat: string | null;
  streakDays: number;
  lastActiveDate: string | null;
  toggleLearnedSign: (signId: string) => void;
  markLessonCompleted: (lessonId: string) => void;
  setLastVisitedLesson: (cat: string) => void;
  recordFlashcard: (signId: string, known: boolean) => void;
  touchStreak: () => void;
  resetProgress: () => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      version: 1,
      learnedSignIds: [],
      completedLessonIds: [],
      flashcards: {},
      lastVisitedLessonCat: null,
      streakDays: 0,
      lastActiveDate: null,
      toggleLearnedSign: (signId) => {
        get().touchStreak();
        set((state) => {
          const exists = state.learnedSignIds.includes(signId);
          return {
            learnedSignIds: exists
              ? state.learnedSignIds.filter((id) => id !== signId)
              : [...state.learnedSignIds, signId],
          };
        });
      },
      markLessonCompleted: (lessonId) => {
        get().touchStreak();
        set((state) => ({
          completedLessonIds: state.completedLessonIds.includes(lessonId)
            ? state.completedLessonIds
            : [...state.completedLessonIds, lessonId],
        }));
      },
      setLastVisitedLesson: (cat) => set({ lastVisitedLessonCat: cat }),
      recordFlashcard: (signId, known) => {
        get().touchStreak();
        set((state) => {
          const current = state.flashcards[signId]?.box ?? 1;
          const nextBox = (known ? Math.min(3, current + 1) : 1) as 1 | 2 | 3;
          const hours = nextBox === 1 ? 4 : nextBox === 2 ? 24 : 72;
          const nextReviewAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
          const learned =
            known && nextBox >= 2 && !state.learnedSignIds.includes(signId)
              ? [...state.learnedSignIds, signId]
              : state.learnedSignIds;
          return {
            flashcards: { ...state.flashcards, [signId]: { box: nextBox, nextReviewAt } },
            learnedSignIds: learned,
          };
        });
      },
      touchStreak: () => {
        const today = todayIso();
        set((state) => {
          if (state.lastActiveDate === today) return state;
          const yesterday = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
          const nextStreak = state.lastActiveDate === yesterday ? state.streakDays + 1 : 1;
          return { streakDays: nextStreak, lastActiveDate: today };
        });
      },
      resetProgress: () =>
        set({
          learnedSignIds: [],
          completedLessonIds: [],
          flashcards: {},
          lastVisitedLessonCat: null,
          streakDays: 0,
          lastActiveDate: null,
        }),
    }),
    {
      name: 'permis-ivoire-progress',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      migrate: (persisted: unknown) => {
        if (!persisted || typeof persisted !== 'object') {
          return {
            version: 1,
            learnedSignIds: [],
            completedLessonIds: [],
            flashcards: {},
            lastVisitedLessonCat: null,
            streakDays: 0,
            lastActiveDate: null,
          };
        }
        return persisted as ProgressState;
      },
    }
  )
);
