/** The 5 official themes of the examen civique. Order = display order. */
export const THEMES = [
  'Principes et valeurs de la République',
  'Système institutionnel et politique',
  'Droits et devoirs',
  'Histoire, géographie et culture',
  'Vivre dans la société française',
] as const;

export type Theme = (typeof THEMES)[number];

/** Short labels for chips and tight layouts. */
export const THEME_SHORT: Record<Theme, string> = {
  'Principes et valeurs de la République': 'Principes et valeurs',
  'Système institutionnel et politique': 'Institutions',
  'Droits et devoirs': 'Droits et devoirs',
  'Histoire, géographie et culture': 'Histoire et culture',
  'Vivre dans la société française': 'Vivre en société',
};

export type QuestionType = 'knowledge' | 'situation';

export const TYPE_LABEL: Record<QuestionType, string> = {
  knowledge: 'Connaissances',
  situation: 'Mises en situation',
};

export interface Question {
  id: string;
  theme: Theme;
  type: QuestionType;
  question_fr: string;
  options_fr: string[];
  correctIndex: number;
  explanation_fr: string;
  explanation_en: string;
  /** optional link to the Lecture page that covers this question */
  readingId?: string;
}

export type Mode = 'exam' | 'drill' | 'mistakes' | 'review';

/* ---------- Interview practice ---------- */

export const INTERVIEW_THEMES = [
  'Motivation et intégration',
  'Principes et valeurs de la République',
  'Système institutionnel et politique',
  'Droits et devoirs',
  'Histoire, géographie et culture',
] as const;
export type InterviewTheme = (typeof INTERVIEW_THEMES)[number];

export const INTERVIEW_THEME_SHORT: Record<InterviewTheme, string> = {
  'Motivation et intégration': 'Motivation',
  'Principes et valeurs de la République': 'Valeurs',
  'Système institutionnel et politique': 'Institutions',
  'Droits et devoirs': 'Droits et devoirs',
  'Histoire, géographie et culture': 'Histoire et culture',
};

export interface InterviewItem {
  id: string;
  theme: InterviewTheme;
  question: string;
  question_en: string;
  tips: string[];
  sample: string;
  readingIds: string[];
}

/* ---------- Reading (Livret du citoyen) ---------- */

export const READING_SECTIONS = [...THEMES, 'Annexes'] as const;
export type ReadingSection = (typeof READING_SECTIONS)[number];

export const SECTION_SHORT: Record<ReadingSection, string> = { ...THEME_SHORT, Annexes: 'Annexes' };

export interface ReadingCard {
  id: string;
  section: ReadingSection;
  title: string;
  /** page in the Livret du citoyen (May 2026 edition) */
  page: number;
  body: string[];
  keyPoints: string[];
  summary_en: string;
}
