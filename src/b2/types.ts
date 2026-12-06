/* Types and scoring helpers for the "Français B2 · TCF IRN" section. */

export type Level = 'A2' | 'B1' | 'B2' | 'C1';
export const LEVELS: Level[] = ['A2', 'B1', 'B2', 'C1'];

export type Skill = 'co' | 'ce' | 'ee' | 'eo';
export type QuizKind = 'co' | 'ce' | 'gr';

export const SKILL_LABEL: Record<Skill, string> = {
  co: 'Compréhension orale',
  ce: 'Compréhension écrite',
  ee: 'Expression écrite',
  eo: 'Expression orale',
};

export const SKILL_ICON: Record<Skill | 'gr', string> = { co: '🎧', ce: '📄', ee: '✍️', eo: '🗣️', gr: '🧩' };

/** Official TCF IRN format (France Éducation International). */
export const TCF = {
  co: { questions: 25, minutes: 20 },
  ce: { questions: 25, minutes: 35 },
  ee: { tasks: 3, minutes: 30 },
  eo: { tasks: 3, minutes: 10 },
};

/** Multiple-choice items shared by grammar, reading and listening. */
export interface ChoiceItem {
  id: string;
  options_fr: string[];
  correctIndex: number;
  explanation_fr: string;
  explanation_en: string;
}

export interface GrammarItem extends ChoiceItem {
  topic: string;
  level: 'B1' | 'B2';
  sentence: string;
}

export interface ReadingItem extends ChoiceItem {
  level: Level;
  docType: string;
  text: string;
  question: string;
}

export interface ScriptLine {
  speaker: 'A' | 'B' | 'N';
  text: string;
}

export interface ListeningItem extends ChoiceItem {
  level: Level;
  kind: string;
  script: ScriptLine[];
  question: string;
}

export type B2Item = GrammarItem | ReadingItem | ListeningItem;

export interface WritingPrompt {
  id: string;
  task: 1 | 2 | 3;
  prompt: string;
  minWords: number;
  maxWords: number;
  model: string;
  keyPhrases: string[];
}

interface SpeakingBase {
  id: string;
  title: string;
  tips: string[];
  model: string;
}
export type SpeakingTask =
  | (SpeakingBase & { task: 1; questions: string[] })
  | (SpeakingBase & { task: 2; situation: string; questionsToAsk: string[] })
  | (SpeakingBase & { task: 3; question: string; ideas: { pour: string[]; contre: string[] } });

/** Official per-task timings for expression orale (seconds). */
export const EO_SECONDS: Record<1 | 2 | 3, number> = { 1: 180, 2: 210, 3: 210 };

export const EO_TASK_LABEL: Record<1 | 2 | 3, string> = {
  1: 'Entretien dirigé',
  2: 'Exercice en interaction',
  3: 'Point de vue',
};

export const EE_TASK_LABEL: Record<1 | 2 | 3, string> = {
  1: 'Décrire',
  2: 'Raconter',
  3: 'Donner son avis',
};

/* ---------- levels ---------- */

export interface LevelStat {
  n: number;
  ok: number;
}
export type LevelStats = Record<Level, LevelStat>;

export const emptyLevelStats = (): LevelStats => ({
  A2: { n: 0, ok: 0 },
  B1: { n: 0, ok: 0 },
  B2: { n: 0, ok: 0 },
  C1: { n: 0, ok: 0 },
});

/**
 * Indicative CEFR level from multiple-choice results: the highest level at
 * which you (and every level below) got at least 60 % right.
 * `minPerLevel` = answers needed at a level before it counts.
 */
export function estimateFromLevels(stats: LevelStats, minPerLevel = 4): { level: string | null; enough: boolean } {
  let level: string | null = null;
  for (const L of LEVELS) {
    const s = stats[L];
    if (s.n < minPerLevel) return { level, enough: level !== null };
    if (s.ok / s.n < 0.6) return { level: level ?? 'A1', enough: true };
    level = L;
  }
  return { level, enough: true };
}

/** Official TCF conversion for writing/speaking marks out of 20. */
export function levelFromNote(note: number): string {
  if (note >= 18) return 'C2';
  if (note >= 14) return 'C1';
  if (note >= 10) return 'B2';
  if (note >= 6) return 'B1';
  if (note >= 2) return 'A2';
  return 'A1';
}

const ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const reachesB2 = (level: string | null) => level !== null && ORDER.indexOf(level) >= ORDER.indexOf('B2');

export const countWords = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/* ---------- self-assessment checklists (each ticked item = 4 points /20) ---------- */

const EE_COMMON = [
  'Je respecte le nombre de mots demandé',
  'Je m’adresse au destinataire (formule d’appel et de fin adaptées)',
  'J’organise mon texte avec des connecteurs variés (car, donc, cependant…)',
  'Mes phrases sont correctes (accords, conjugaisons) et mon vocabulaire est varié',
];
export const EE_CHECKLIST: Record<1 | 2 | 3, string[]> = {
  1: ['Je réponds à la question et je décris avec au moins trois détails précis', ...EE_COMMON],
  2: ['Je raconte dans l’ordre avec des repères de temps (d’abord, ensuite, enfin…)', ...EE_COMMON],
  3: ['Je donne clairement mon avis et je le justifie avec au moins deux arguments', ...EE_COMMON],
};

const EO_COMMON = [
  'Je parle sans longues pauses pendant tout le temps imparti',
  'J’organise mes idées avec des connecteurs',
  'Je varie les temps (passé, futur, conditionnel) et le vocabulaire',
  'Ma prononciation est claire et facile à comprendre',
];
export const EO_CHECKLIST: Record<1 | 2 | 3, string[]> = {
  1: ['Je réponds à chaque question avec des détails et des exemples', ...EO_COMMON],
  2: ['Je pose des questions variées et j’obtiens les informations demandées', ...EO_COMMON],
  3: ['Je donne mon avis et je le défends avec des arguments et un exemple', ...EO_COMMON],
};
