import { z } from 'zod';
import signsRaw from '../data/signs.json';
import lessonsRaw from '../data/lessons.json';
import questionsRaw from '../data/questions.json';
import scenariosRaw from '../data/scenarios.json';
import {
  ChapterFileSchema,
  LessonSchema,
  QuestionSchema,
  ScenarioSchema,
  SignSchema,
  type ChapterFile,
  type Lesson,
  type Question,
  type Scenario,
  type Sign,
  type SignCategory,
} from './schemas';

const chapterModules = import.meta.glob('../data/chapters/*.json', {
  eager: true,
  import: 'default',
});

export interface LoadedContent {
  signs: Sign[];
  lessons: Lesson[];
  questions: Question[];
  scenarios: Scenario[];
  chapters: ChapterFile[];
  pendingChapters: ChapterFile[];
  signsById: Map<string, Sign>;
  lessonsByCategory: Map<SignCategory, Lesson>;
  lessonsById: Map<string, Lesson>;
  toVerify: Array<{ kind: 'panneau' | 'lecon' | 'question'; id: string; titre: string; page: string; note: string }>;
}

let cachedContent: LoadedContent | null = null;

export function loadContent(): LoadedContent {
  if (cachedContent) return cachedContent;

  const signs = z.array(SignSchema).parse(signsRaw);
  const lessons = z.array(LessonSchema).parse(lessonsRaw);
  const questions = z.array(QuestionSchema).parse(questionsRaw);
  const scenarios = z.array(ScenarioSchema).parse(scenariosRaw);

  const chapters: ChapterFile[] = [];
  for (const mod of Object.values(chapterModules)) {
    const parsed = ChapterFileSchema.parse(mod);
    chapters.push(parsed);
    if (parsed.signs) signs.push(...parsed.signs);
    if (parsed.lesson) lessons.push(parsed.lesson);
    if (parsed.questions) questions.push(...parsed.questions);
    if (parsed.scenarios) scenarios.push(...parsed.scenarios);
  }

  lessons.sort((a, b) => a.ordre - b.ordre);

  const signsById = new Map<string, Sign>();
  for (const s of signs) signsById.set(s.id, s);

  const lessonsByCategory = new Map<SignCategory, Lesson>();
  const lessonsById = new Map<string, Lesson>();
  for (const l of lessons) {
    lessonsByCategory.set(l.categorie, l);
    lessonsById.set(l.id, l);
  }

  const pendingChapters = chapters.filter((c) => c.statut === 'a_completer');

  const toVerify: LoadedContent['toVerify'] = [];
  for (const s of signs) {
    if (s.statut === 'a_verifier') {
      toVerify.push({
        kind: 'panneau',
        id: s.id,
        titre: s.nom,
        page: `p.${s.page_livret}`,
        note: s.note_verification ?? 'À vérifier dans le livret.',
      });
    }
  }
  for (const l of lessons) {
    if (l.statut === 'a_verifier') {
      toVerify.push({
        kind: 'lecon',
        id: l.id,
        titre: l.titre,
        page: l.page_livret.map((p) => `p.${p}`).join(', '),
        note: l.note_verification ?? 'À vérifier dans le livret.',
      });
    }
  }

  cachedContent = {
    signs,
    lessons,
    questions,
    scenarios,
    chapters,
    pendingChapters,
    signsById,
    lessonsByCategory,
    lessonsById,
    toVerify,
  };

  return cachedContent;
}

export function getSignsByCategory(categorie: SignCategory): Sign[] {
  return loadContent().signs.filter((s) => s.categorie === categorie);
}

export function getQuestionsByCategory(categorie: SignCategory): Question[] {
  return loadContent().questions.filter((q) => q.categorie === categorie);
}
