# French Reflex

**Make French automatic.** French Reflex is a mobile-first, local-first study app for building French grammatical reflexes through active recall, error detection, sentence construction, pronunciation, and FSRS spaced repetition.

## Run locally

Requirements: Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev
```

Quality checks and production build:

```bash
pnpm test
pnpm exec tsc -b
pnpm lint
pnpm build
pnpm preview
```

## Features

- Responsive dashboard with live totals, due cards, mastery, daily goal, streak, and category progress
- Seven modes: English → French, French → English, recall the structure, fill in the blank, spot the error, sentence construction, and speaking prompts
- FSRS scheduling with Again, Hard, Good, and Easy ratings
- Scheduled sessions and a free-practice option that leaves scheduling untouched
- Keyboard controls: Space to reveal, arrows to navigate, and 1–4 to rate
- Deck and card creation, editing, deletion, search, and category filtering
- JSON/CSV card import, full JSON backup/restore, and deck export
- Common-mistake tracking and dedicated progress reporting
- French Web Speech playback at adjustable normal and slow speeds
- System, light, and dark themes
- Offline-ready installable PWA
- Prompted application updates with session-safe reloads
- Transactional, checksum-validated content updates from static versioned datasets
- Current and longest streaks based on the user's local calendar

## Architecture

React Router drives the five primary surfaces. Dexie is the persistent source of truth and `useLiveQuery` keeps views synchronized with IndexedDB. Zustand stores only transient practice configuration. Scheduling, speech, import/export, and persistence logic live in `src/lib`.

```text
src/
  components/       Shared interface components
  data/             Versioned starter content
  lib/              Database, scheduling, import/export, speech helpers
  pages/            Dashboard, Decks, Practice, Progress, Settings
  store.ts          Transient practice configuration
  types.ts          Strict application data contracts
```

## Local database

`FrenchReflexDB` is a versioned Dexie database:

| Table | Purpose |
| --- | --- |
| `decks` | Generic study collections |
| `flashcards` | Content and practice-mode fields |
| `reviewStates` | FSRS state, mastery, and difficulty |
| `reviewLogs` | Rating history |
| `sessions` | Completed session summaries |
| `mistakes` | Per-card difficult-answer counts |
| `settings` | Preferences, seed version, and installed content version |

Built-in cards have stable source IDs. Content updates upsert those records in place and never transact against review states, logs, mistakes, sessions, or custom cards.

## Import formats

### CSV cards

Open a deck and import UTF-8 CSV with this header:

```csv
category,meaning,construction,structures,example,translation,explanation,preposition,tags,difficulty
Verbs followed by À,To manage to finish,Arriver à terminer,arriver à + infinitif,Vous arriverez à terminer.,You will manage to finish.,Arriver à expresses success.,à,verb|à,1
```

Structures and tags use `|`; difficulty is `1`, `2`, or `3`. The lightweight parser supports quoted, single-line records.

### JSON cards

Import an array of flashcards or an object with a `flashcards` array. `construction` and `meaning` are required. Missing IDs and timestamps are generated; cards are assigned to the open deck.

### Full backup

Settings → **Export all data** produces:

```json
{
  "version": 1,
  "exportedAt": "2026-12-11T10:00:00.000Z",
  "decks": [],
  "flashcards": [],
  "reviewStates": [],
  "reviewLogs": [],
  "sessions": [],
  "mistakes": [],
  "settings": {}
}
```

Restore upserts records and does not erase unrelated local records first.

## Grammar dataset

The five seeded grammar decks contain all 123 cards and 191 grammatical structures from `src/data/french-reflex-grammar.json`, enriched with English example translations, concise explanations, and practice exercises. The versioned migration adopts matching legacy cards in place, preserving their IDs and associated review history while preventing duplicates. New canonical cards use stable `grammar-###` source IDs.

## Publishing updates

### Application releases

1. Bump `version` in `package.json`.
2. Run `pnpm test`, `pnpm exec tsc -b`, `pnpm lint`, and `pnpm build`.
3. Deploy the complete `dist/` directory to the same origin.

The generated service worker is registered in prompt mode. The app checks for a new worker at launch, when returning to the foreground, after reconnecting, once per hour, and through Settings → **Check for updates**. It never activates a waiting worker automatically. During practice, the notification is deferred; choosing **Update now** persists the session before activation and reload.

### Content releases

Static content is published through:

```text
public/content/manifest.json
public/content/decks/grammar-v3.json
```

To publish a new content version:

1. Add or update canonical cards without changing the `sourceId` of an existing card.
2. Increment `GRAMMAR_SEED_VERSION` in `src/data/grammarSeed.ts`.
3. Update `publishedAt` in `scripts/generate-content.mjs`.
4. Run `pnpm generate:content`. Keep older versioned dataset files available for reproducible releases.
5. Validate with `pnpm test` and `pnpm build`, then deploy `dist/`.

For additional independently versioned datasets, add another descriptor and generated JSON file to the manifest's `datasets` array. The manifest always points to the latest complete snapshot, so clients can skip intermediate versions. Dataset URLs should be immutable and may use long-lived caching; serve `manifest.json` with `Cache-Control: no-cache` when hosting configuration allows it. The client also uses cache-busting query parameters, `cache: no-store`, schema validation, record-count checks, and SHA-256 verification.

All datasets are downloaded and validated before the Dexie transaction begins. A failed request, checksum, schema check, or transaction leaves the installed content and progress unchanged.

## Known limitations

- Speaking mode is prompt-and-model practice; it intentionally does not assess speech.
- Web Speech voice quality and French voice availability depend on the device.
- Translation and free-form corrections use self-assessment; there is no backend or AI grading.
- Some older install surfaces may prefer raster PWA icons over the included SVG icons.
- IndexedDB is specific to the browser profile and origin unless manually exported.
