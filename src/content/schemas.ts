import { z } from 'zod';

export const VerificationStatusSchema = z.enum(['ok', 'a_verifier', 'a_completer']);

export const SignShapeSchema = z.enum([
  'triangle',
  'rond',
  'carre',
  'rectangle',
  'octogone',
  'losange',
  'croix',
  'balise',
  'schema',
  'autre',
]);

export const SignCategorySchema = z.enum([
  'signalisation_types',
  'danger_permanent',
  'danger_temporaire',
  'intersection_priorite',
  'interdiction',
  'fin_interdiction',
  'obligation',
  'fin_obligation',
  'stationnement',
  'zones',
  'passage_niveau',
  'indication',
  'balises',
  'signaux_temporaires',
  'cas_priorite',
  'ordre_passage',
  'horizontale',
  'lumineuse',
  'gestuelle',
  // Chapitres futurs (pages absentes du scan)
  'regles_circulation',
  'autoroute',
  'depassement',
  'permis',
  'accident',
  'carrefours',
  'arret_stationnement',
  'tableau_de_bord',
  'poste_conduite',
]);

export const SignSchema = z.object({
  id: z.string().min(1),
  categorie: SignCategorySchema,
  nom: z.string().min(1),
  signification: z.string().min(1),
  forme: SignShapeSchema,
  couleurs: z.array(z.string()).min(1),
  regle: z.string(),
  page_livret: z.number().int().positive(),
  image: z.string().min(1),
  statut: VerificationStatusSchema.default('ok'),
  note_verification: z.string().nullable().default(null),
  /** Identifiant de pictogramme SVG intégré ou chemin image recadrée */
  visuel: z
    .object({
      kind: z.enum(['svg', 'crop']),
      code: z.string().optional(),
      label: z.string().optional(),
      src: z.string().optional(),
    })
    .optional(),
});

export const LessonSchema = z.object({
  id: z.string().min(1),
  categorie: SignCategorySchema,
  ordre: z.number().int().nonnegative(),
  titre: z.string().min(1),
  resume: z.string().min(1),
  points_cles: z.array(z.string()),
  sign_ids: z.array(z.string()),
  page_livret: z.array(z.number().int().positive()),
  statut: VerificationStatusSchema.default('ok'),
  note_verification: z.string().nullable().optional(),
});

export const QuestionTypeSchema = z.enum([
  'qcm',
  'vrai_faux',
  'signification',
  'que_faire',
]);

export const QuestionSchema = z.object({
  id: z.string().min(1),
  categorie: SignCategorySchema,
  type: QuestionTypeSchema,
  question: z.string().min(1),
  choix: z.array(z.string().min(1)).min(2),
  bonne_reponse: z.number().int().nonnegative(),
  explication: z.string().min(1),
  sign_id: z.string().nullable().optional(),
  difficulte: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  page_livret: z.number().int().positive(),
  statut: VerificationStatusSchema.default('ok'),
});

export const ScenarioEnvironmentSchema = z.enum([
  'zone30',
  'ville',
  'grande_circulation',
  'virages',
  'autoroute',
  'passage_niveau',
  'carrefour',
  'travaux',
  'stationnement',
]);

export const ExpectedActionSchema = z.enum([
  'ralentir',
  'arreter',
  'ceder',
  'passer',
  'clignotant_g',
  'clignotant_d',
  'voie_g',
  'voie_d',
  'ne_pas_depasser',
  'vitesse_max',
  'vitesse_min',
  'ordre_passage',
]);

export const ScenarioEventSchema = z.object({
  id: z.string().min(1),
  sign_id: z.string().nullable().optional(),
  type: z.enum(['panneau', 'feu', 'agent', 'priorite', 'passage_niveau']),
  declencheur_m: z.number().nonnegative(),
  fenetre_m: z.number().positive(),
  action_attendue: ExpectedActionSchema,
  vitesse_max: z.number().positive().optional(),
  vitesse_min: z.number().nonnegative().optional(),
  feu_couleur: z.enum(['vert', 'jaune', 'rouge']).optional(),
  agent_position: z.enum(['profil', 'face', 'dos']).optional(),
  ordre_attendu: z.array(z.string()).optional(),
  voitures: z
    .array(
      z.object({
        couleur: z.enum(['bleue', 'jaune', 'rouge', 'verte']),
        label: z.string(),
        depart: z.enum(['nord', 'sud', 'est', 'ouest']),
        direction: z.enum(['tout_droit', 'gauche', 'droite']),
        signal: z.string().optional(),
      })
    )
    .optional(),
  msg_ok: z.string().min(1),
  msg_erreur: z.string().min(1),
  lecon_id: z.string().min(1),
});

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  titre: z.string().min(1),
  description: z.string().min(1),
  environnement: ScenarioEnvironmentSchema,
  niveau: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  agglomeration: z.boolean(),
  longueur_m: z.number().positive(),
  categories: z.array(SignCategorySchema),
  evenements: z.array(ScenarioEventSchema).min(1),
});

export const ChapterFileSchema = z.object({
  id: z.string().min(1),
  titre: z.string().min(1),
  statut: VerificationStatusSchema,
  page_livret: z.array(z.number().int().positive()),
  note: z.string().optional(),
  lesson: LessonSchema.optional(),
  signs: z.array(SignSchema).optional(),
  questions: z.array(QuestionSchema).optional(),
  scenarios: z.array(ScenarioSchema).optional(),
});

export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;
export type SignShape = z.infer<typeof SignShapeSchema>;
export type SignCategory = z.infer<typeof SignCategorySchema>;
export type Sign = z.infer<typeof SignSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type QuestionType = z.infer<typeof QuestionTypeSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type ScenarioEnvironment = z.infer<typeof ScenarioEnvironmentSchema>;
export type ExpectedAction = z.infer<typeof ExpectedActionSchema>;
export type ScenarioEvent = z.infer<typeof ScenarioEventSchema>;
export type Scenario = z.infer<typeof ScenarioSchema>;
export type ChapterFile = z.infer<typeof ChapterFileSchema>;
