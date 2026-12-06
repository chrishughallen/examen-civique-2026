# Examen civique 2026 – study PWA

A mobile-first React + TypeScript + Vite app to practise for the French *examen civique* (naturalisation track). Works offline and installs to your home screen.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173 (no service worker in dev)
npm run build      # type-checks, then builds to dist/
npm run preview    # serves dist/ at http://localhost:4173 – test offline/PWA here
```

To try it on your phone over Wi-Fi: `npm run dev -- --host`, then open the "Network" URL it prints.

## Deploy to Vercel

Option A – CLI:

```bash
npm i -g vercel
vercel            # first time: accept the detected "Vite" settings
vercel --prod
```

Option B – Git: push this folder to a GitHub repo, then on vercel.com → **Add New… → Project** → import the repo → **Deploy**. Vercel detects Vite (build `npm run build`, output `dist`); nothing to configure. `vercel.json` only sets cache headers for the service worker.

### Install on your phone

- **iPhone (Safari):** open your Vercel URL → Share → **Add to Home Screen**.
- **Android (Chrome):** open the URL → ⋮ menu → **Install app** / **Add to Home screen**.

Open it once while online; after that it works offline.

## Adding questions

Questions live in `src/data/questions*.json` (`questions.json` plus `questions-livret-1.json` and `-2.json`, written from the livret). Append objects with this shape:

```json
{
  "id": "nat-val-002",
  "theme": "Principes et valeurs de la République",
  "type": "knowledge",
  "question_fr": "…",
  "options_fr": ["…", "…", "…", "…"],
  "correctIndex": 0,
  "explanation_fr": "…",
  "explanation_en": "…",
  "readingId": "lec-val-07"
}
```

`readingId` is optional: the id of the Lecture page that explains the answer (shows the "Relire" button).

- `theme` must be exactly one of: `Principes et valeurs de la République`, `Système institutionnel et politique`, `Droits et devoirs`, `Histoire, géographie et culture`, `Vivre dans la société française`.
- `type` is `"knowledge"` or `"situation"`.
- `id` must be unique. Answer order is shuffled every time, so `correctIndex: 0` is fine.
- You can also split questions across several files: any `src/data/questions*.json` (e.g. `questions-histoire.json`) is loaded and merged automatically.
- Malformed entries or duplicate IDs are skipped and logged in the browser console, so one typo won't break the app.

Then `npm run build` / redeploy. Each build stamps a new service-worker version, so installed copies pick up the new questions the next time they open online.

## How it works

| Mode | Behaviour |
| --- | --- |
| **Révision du jour** | 15 questions picked for you: mistakes first, then questions you haven't seen, weak themes and questions not seen for a while. |
| **Examen blanc** | 40 questions in the official split (arrêté du 10 octobre 2025, art. 3): Principes 11 (6 mises en situation), Institutions 6, Droits et devoirs 11 (6 mises en situation), Histoire 8, Vivre en société 4. 45-minute countdown, pass mark 32/40, results by theme and a review of every miss. |
| **Entraînement** | Filter by theme, by *connaissances* vs *mises en situation*, or "Dates et chiffres" only (questions whose answer is a year or number). |
| **Lecture** | 80 short pages summarising the *Livret du citoyen* (May 2026), with tap-to-translate vocabulary, key points, English summary and read-aloud (🔊, uses the phone's French voice). *J'ai lu* (+5 XP), *Passer* or *Archiver*. |
| **Entretien** | 40 likely interview questions. Record yourself answering (audio stays on the phone, not saved), then compare with tips, a model answer and links to the relevant pages. +5 XP per question practised. |
| **Mes erreurs** | Questions you got wrong. A mistake is cleared after 2 correct answers in a row in practice. |

- **Français B2 · TCF IRN:** practice and timed mock tests in the official TCF IRN format (France Éducation International): compréhension orale 25 questions / 20 min (each recording heard once), compréhension écrite 25 / 35 min, expression écrite 3 tasks / 30 min, expression orale 3 tasks / 10 min. Listening uses the device's French text-to-speech voices (two voices for dialogues). Writing and speaking end with a model answer and a self-assessment checklist (each item = 4/20). Levels shown are estimates: comprehension = highest level where you get ≥ 60 %; expression uses the TCF scale (B2 = 10-13/20). Content lives in `src/data/b2/` (grammar, ce, co, ee, eo JSON).
- **Links to reading pages:** most questions have a "📖 Relire la page" button in the feedback panel and in exam review; it opens the page on top without leaving the quiz.
- **Réglages:** exam date (home shows a countdown and readiness = average of the last 3 mock exams, else practice accuracy), daily goal, sounds, English explanations, vocabulary underline, backup export/import, reset.
- **Backup:** *Exporter* saves a JSON file (on Android the share sheet can send it straight to Google Drive); *Importer* restores it after a confirmation.

### Adding or editing reading pages

Reading pages live in `src/data/reading-*.json` (one file per part, loaded in file-name order). Each page:

```json
{
  "id": "lec-val-01",
  "section": "Principes et valeurs de la République",
  "title": "La devise : Liberté",
  "page": 6,
  "body": ["Paragraph 1…", "Paragraph 2…"],
  "keyPoints": ["Fact to remember", "…"],
  "summary_en": "One or two sentences in English."
}
```

`section` is one of the five exam themes or `"Annexes"`. Reading time is calculated automatically.

### Vocabulary (tap a word)

In Lecture, tapping any word opens a small popup. Words and expressions listed in `src/data/glossary.json` (about 300 harder or legal terms) are underlined the first time they appear on a page and show their English meaning, plus a note for false friends or legal senses. Any other word shows a WordReference link. Words can be saved with *☆ Mes mots* and reviewed from the *★ Mes mots* button on the Lecture screen. The underline can be switched off on each page.

Glossary entry format — `forms` lists every spelling used in the text (lower case, phrases allowed, longest match wins):

```json
{ "fr": "réclusion criminelle", "forms": ["réclusion criminelle"], "en": "criminal imprisonment (for serious crimes)", "note": "optional" }
```

- **Game layer:** +10 XP per correct practice answer (+5 bonus once you're on a 3+ combo), exam XP = 2 per correct + 25 for passing. Levels, a daily XP goal (tap the card to cycle 20/50/100/200), daily streak, combo counter, confetti, and Coco the rooster mascot.
- **Practice flow:** pick an answer → *Vérifier* → feedback panel slides up → *Continuer*.
- **Sounds** are synthesised in the browser (no audio files) and can be turned off at the bottom of the home screen. Android also gets a short vibration on wrong answers.
- **Keyboard (desktop):** `1`–`4` choose an answer, `Enter` checks then continues (`→`/`←` move between exam questions).
- **English:** after answering, tap *Show English* to add the English explanation; the choice is remembered.
- **Progress** (accuracy per theme, total answers, daily streak, missed IDs, last exam scores) is saved in `localStorage` on the device. *Réinitialiser la progression* on the home screen wipes it.

## Project layout

```
index.html                 meta tags, manifest + iOS icon links
vercel.json                no-cache header for sw.js
vite.config.ts             stamps a build ID into dist/sw.js
public/manifest.json       PWA manifest
public/sw.js               offline service worker
public/icons/              app icons (regenerate with `npm run icons`)
scripts/generate-icons.mjs icon generator (no dependencies)
src/data/questions.json    question bank  ← edit this
src/data/index.ts          loads + validates all questions*.json files
src/data/reading-*.json    Lecture pages (Livret du citoyen summaries)
src/data/reading.ts        loads + validates the reading pages
src/data/glossary.json     vocabulary for tap-to-translate
src/data/glossary.ts       glossary matcher and lookups
src/data/interview.json    interview questions, tips and model answers
src/lib/quiz.ts            shuffling, exam constants, scoring
src/lib/storage.ts         localStorage progress, XP, levels, streak, prefs
src/lib/sound.ts           synthesised sound effects
src/screens/               Home, DrillSetup, Practice, Exam, ExamResults, ReadingHub, Reader, Words, Interview, Settings
src/components/            shared UI, Mascot (Coco), Confetti
src/b2/                    Français B2 section (hub, quiz, writing, speaking, types)
src/styles.css             all styles (light + dark mode)
```
