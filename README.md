# Permis Ivoire — Code de la Route (PWA)

Application web progressive (PWA) hors ligne d'apprentissage du code de la route, entièrement conçue en français à partir du livret scanné :
**« LE CODE DE LA ROUTE – Mon livret qui m'ouvre les portes des routes en toute quiétude »** (`LE CODE DE LA ROUTE.pdf`).

> **Règle de contenu :** tout le contenu pédagogique provient uniquement du livret scanné (pages 1–5, 8–14 et 17–27). Les éléments incertains, coupés ou sans légende sont marqués **`à vérifier`** (visibles dans **Réglages → Éléments marqués « à vérifier »**). Les chapitres dont les pages sont absentes du scan sont pré-créés dans `src/data/chapters/` avec le statut **`a_completer`**.

## Stack technique

- **Vite + React 18 + TypeScript (strict)**
- **Tailwind CSS** (thème clair jour & mode sombre « conduite de nuit », polices *Barlow Condensed* et *Atkinson Hyperlegible* auto-hébergées)
- **React Router 6**
- **Phaser 3** (simulation de conduite en vue de dessus, chargée à la demande)
- **Zustand + persist** (`localStorage` avec repli automatique en mémoire si indisponible)
- **Zod** (validation stricte des fichiers JSON)
- **vite-plugin-pwa** (manifest, icônes 192/512 + maskable, pré-cache hors ligne)
- **Vitest** (tests sur l'intégrité des données, le moteur de quiz, le scoring et les règles de simulation)

## Installation et lancement

```bash
npm install
npm run dev
```

## Commandes utiles

```bash
npm run test       # Exécute les tests Vitest (données, quiz, simulation)
npm run typecheck  # Vérification TypeScript stricte
npm run build      # Compilation de production + génération du Service Worker
npm run preview    # Prévisualise la build de production localement
```

## Ajouter du contenu (nouveaux chapitres scannés)

Les fichiers JSON de base se trouvent dans `src/data/` :

- `signs.json` : fiches des panneaux (id, categorie, nom, signification, forme, couleurs, regle, page_livret, image, statut, note_verification)
- `lessons.json` : leçons par catégorie
- `questions.json` : questions rédigées (QCM, vrai/faux, signification, que faire)
- `scenarios.json` : parcours de simulation Phaser

Pour compléter un chapitre absent du scan initial (ex. `autoroute`, `depassement`, `permis`, `accident`, `carrefours`, `arret_stationnement`, `tableau_de_bord`, `poste_conduite`, `regles_circulation`, `intersection_priorite`), édite simplement le fichier correspondant dans `src/data/chapters/<id>.json` :

```json
{
  "id": "autoroute",
  "titre": "Autoroute",
  "statut": "ok",
  "page_livret": [38, 39],
  "lesson": { "...": "..." },
  "signs": [],
  "questions": [],
  "scenarios": []
}
```

L'application détecte automatiquement tous les fichiers de `src/data/chapters/*.json` grâce à `import.meta.glob`. Lance ensuite `npm test` pour vérifier que tous les identifiants, références `sign_id` et indices `bonne_reponse` sont valides.

## Déploiement

### Vercel
Un fichier `vercel.json` est déjà inclus pour la réécriture SPA. Il suffit d'importer le dépôt sur Vercel (build : `npm run build`, output : `dist`).

### Netlify
Un fichier `netlify.toml` est déjà inclus. Commande de build : `npm run build`, dossier publié : `dist`.

## Structure du projet

```
src/
  components/   AppShell, SignPlate (SVG haute netteté), KmMarker, FeedbackBanner, InstallButton, StatusBadge
  content/      schemas.ts (Zod), loader.ts, categories.ts
  data/         signs.json, lessons.json, questions.json, scenarios.json, chapters/
  game/         PhaserHost.tsx, PriorityModal.tsx, rules/ (evaluateEvent, priorityOrder)
  pages/        Home, Learn, Lesson, SignDetail, Flashcards, QuizHub, QuizSession, Progress, DriveHub, DriveRun, Settings
  quiz/         engine.ts, generator.ts
  store/        progress.ts, quizHistory.ts, settings.ts
  utils/        storage.ts, sound.ts, format.ts, clsx.ts
tests/          content.test.ts, quiz.test.ts, game.test.ts
```
