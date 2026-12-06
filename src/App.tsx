import { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTIONS, QUESTION_BY_ID } from './data';
import { READING } from './data/reading';
import { INTERVIEW } from './data/interview';
import type { InterviewItem, Mode, Question, ReadingCard } from './types';
import {
  drawExam,
  filterQuestions,
  isCorrect,
  makeChoiceItems,
  makeItems,
  pickReview,
  scoreExam,
  type DrillFilter,
  type ExamResult,
  type SessionItem,
} from './lib/quiz';
import {
  addXp,
  clearProgress,
  cycleGoal,
  dayKey,
  emptyProgress,
  loadProgress,
  markPractised,
  recordB2Answer,
  recordB2Mark,
  recordB2Mock,
  markRead,
  markReviewDone,
  recordAnswers,
  recordExam,
  saveProgress,
  setArchived,
  setExamDate,
  themeAccuracy,
  toggleSavedWord,
  toMaster,
  type Progress,
} from './lib/storage';
import { sfx } from './lib/sound';
import Home from './screens/Home';
import DrillSetup from './screens/DrillSetup';
import Practice from './screens/Practice';
import Exam from './screens/Exam';
import ExamResults from './screens/ExamResults';
import ReadingHub, { type SectionFilter } from './screens/ReadingHub';
import Reader, { READ_XP } from './screens/Reader';
import Words from './screens/Words';
import Settings from './screens/Settings';
import { InterviewHub, InterviewSession, PRACTISE_XP } from './screens/Interview';
import { ReadingOverlay } from './components/ReadingOverlay';
import B2Hub, { type B2Start } from './b2/Hub';
import B2Quiz from './b2/B2Quiz';
import Writing from './b2/Writing';
import Speaking from './b2/Speaking';
import { levelFromNote, reachesB2, type B2Item, type Level, type QuizKind, type SpeakingTask, type WritingPrompt } from './b2/types';

/** Exam XP: 2 per correct answer + 25 for passing. */
const examXp = (r: ExamResult) => r.correct * 2 + (r.passed ? 25 : 0);

type PracticeMode = 'drill' | 'mistakes' | 'review';

type Screen =
  | { name: 'home' }
  | { name: 'drill-setup' }
  | { name: 'practice'; mode: PracticeMode; items: SessionItem[]; run: number; missedAtStart?: Set<string> }
  | { name: 'exam'; items: SessionItem[]; run: number }
  | { name: 'exam-results'; result: ExamResult }
  | { name: 'reading' }
  | { name: 'reader'; queue: ReadingCard[]; start: number; run: number }
  | { name: 'words' }
  | { name: 'interview' }
  | { name: 'interview-session'; queue: InterviewItem[]; start: number; run: number }
  | { name: 'settings' }
  | { name: 'b2' }
  | { name: 'b2-quiz'; quiz: QuizKind; mode: 'practice' | 'mock'; items: { q: B2Item; order: number[] }[]; again?: () => B2Item[]; run: number }
  | { name: 'b2-writing'; prompts: WritingPrompt[]; mock: boolean; run: number }
  | { name: 'b2-speaking'; tasks: SpeakingTask[]; mock: boolean; run: number };

const ALL_FILTER: DrillFilter = { theme: 'all', type: 'all' };

const PRACTICE_TITLE: Record<PracticeMode, string> = {
  drill: 'Entraînement',
  mistakes: 'Mes erreurs',
  review: 'Révision du jour',
};

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [drillFilter, setDrillFilter] = useState<DrillFilter>(ALL_FILTER);
  const [readingFilter, setReadingFilter] = useState<SectionFilter>('all');
  const [overlayId, setOverlayId] = useState<string | null>(null);
  const run = useRef(0);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const leaving = useRef(false);

  useEffect(() => saveProgress(progress), [progress]);

  // Hardware/browser back button returns to the home screen (or closes the overlay).
  useEffect(() => {
    const onPop = () => {
      const cur = screenRef.current;
      if (cur.name === 'home') return;
      if (!leaving.current && cur.name === 'exam' && !window.confirm('Abandonner l’examen en cours ?')) {
        history.pushState({ app: true }, '');
        return;
      }
      leaving.current = false;
      setOverlayId(null);
      setScreen({ name: 'home' });
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const open = (s: Screen) => {
    if (screenRef.current.name === 'home') history.pushState({ app: true }, '');
    setScreen(s);
    window.scrollTo(0, 0);
  };

  /** Switch screens without touching history (moving within a section). */
  const go = (s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  };

  const goHome = () => {
    setOverlayId(null);
    if (history.state?.app) {
      leaving.current = true;
      history.back();
    } else {
      setScreen({ name: 'home' });
    }
  };

  const mistakeQuestions = (p: Progress) =>
    p.missedIds.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => !!q);

  /* ---------- sessions ---------- */

  const startExam = () => open({ name: 'exam', items: makeItems(drawExam(QUESTIONS)), run: ++run.current });

  const startDrill = (f: DrillFilter) => {
    setDrillFilter(f);
    open({ name: 'practice', mode: 'drill', items: makeItems(filterQuestions(QUESTIONS, f)), run: ++run.current });
  };

  const startMistakes = (p: Progress = progress) => {
    const qs = mistakeQuestions(p);
    if (qs.length === 0) return goHome();
    open({ name: 'practice', mode: 'mistakes', items: makeItems(qs), run: ++run.current, missedAtStart: new Set(p.missedIds) });
  };

  const startReview = () => {
    const qs = pickReview(
      QUESTIONS,
      progress.qStats,
      new Set(progress.missedIds),
      (t) => themeAccuracy(progress, t),
      dayKey(new Date()),
    );
    open({ name: 'practice', mode: 'review', items: makeItems(qs), run: ++run.current, missedAtStart: new Set(progress.missedIds) });
  };

  const answer = (mode: Mode) => (q: Question, correct: boolean, xp: number) =>
    setProgress((p) => addXp(recordAnswers(p, [{ q, correct }], mode), xp));

  const finishExam = (items: SessionItem[]) => (answers: (number | null)[], elapsedMs: number, timedOut: boolean) => {
    const result = scoreExam(items, answers, elapsedMs, timedOut);
    setProgress((p) =>
      addXp(
        recordExam(
          recordAnswers(p, items.map((it, i) => ({ q: it.q, correct: isCorrect(it, answers[i]) })), 'exam'),
          { correct: result.correct, total: result.total, passed: result.passed },
        ),
        examXp(result),
      ),
    );
    if (result.passed) sfx.complete();
    else sfx.fail();
    setScreen({ name: 'exam-results', result });
    window.scrollTo(0, 0);
  };

  /** In "Mes erreurs" and the daily review, say how close a mistake is to being cleared. */
  const masteryNote = (missedAtStart: Set<string> | undefined) => (q: Question, correct: boolean) => {
    if (!correct) return 'Dans « Mes erreurs » : 2 bonnes réponses de suite pour l’effacer.';
    if (!progress.missedIds.includes(q.id)) return missedAtStart?.has(q.id) ? '🎉 Retirée de « Mes erreurs » !' : null;
    const left = toMaster(progress, q.id);
    return left <= 0 ? null : `Encore ${left} bonne réponse pour la retirer de « Mes erreurs ».`;
  };

  const reset = () => {
    if (!window.confirm('Effacer toutes vos statistiques, votre série, vos erreurs et vos mots ? Action irréversible.')) return;
    clearProgress();
    setProgress(emptyProgress());
    goHome();
  };

  /* ---------- Français B2 ---------- */

  /** Difficulty level for reading/listening items (grammar isn't graded on the TCF scale). */
  const b2Level = (q: B2Item): Level | null => ('docType' in q || 'script' in q ? q.level : null);

  const startB2 = (s: B2Start) => {
    if (s.kind === 'quiz')
      go({ name: 'b2-quiz', quiz: s.quiz, mode: s.mode, items: makeChoiceItems(s.items), again: s.again, run: ++run.current });
    else if (s.kind === 'writing') go({ name: 'b2-writing', prompts: s.prompts, mock: s.mock, run: ++run.current });
    else go({ name: 'b2-speaking', tasks: s.tasks, mock: s.mock, run: ++run.current });
  };

  const b2Marked = (skill: 'ee' | 'eo', mock: boolean) => (marks: number[], overall: number) =>
    setProgress((p) => {
      let x = p;
      for (const m of marks) x = recordB2Mark(x, skill, m);
      if (mock) x = recordB2Mock(x, { section: skill, score: overall, total: 20, level: levelFromNote(overall) });
      return addXp(x, 15 * marks.length);
    });

  const toggleWord = useCallback((key: string) => setProgress((p) => toggleSavedWord(p, key)), []);
  const closeOverlay = useCallback(() => setOverlayId(null), []);

  /* ---------- screens ---------- */

  const view = (() => {
    switch (screen.name) {
      case 'home':
        return (
          <Home
            progress={progress}
            bankSize={QUESTIONS.length}
            mistakesAvailable={mistakeQuestions(progress).length}
            onExam={startExam}
            onDrill={() => open({ name: 'drill-setup' })}
            onMistakes={() => startMistakes()}
            onCycleGoal={() => setProgress(cycleGoal)}
            readingTotal={READING.length}
            onReading={() => open({ name: 'reading' })}
            onReview={startReview}
            interviewTotal={INTERVIEW.length}
            onInterview={() => open({ name: 'interview' })}
            onSettings={() => open({ name: 'settings' })}
            onB2={() => open({ name: 'b2' })}
          />
        );
      case 'b2':
        return <B2Hub progress={progress} onStart={startB2} onExit={goHome} />;
      case 'b2-quiz': {
        const { quiz, mode } = screen;
        return (
          <B2Quiz
            key={screen.run}
            kind={quiz}
            mode={mode}
            items={screen.items}
            progress={progress}
            onToggleWord={toggleWord}
            onAnswer={(q, correct) => setProgress((p) => addXp(recordB2Answer(p, quiz, q.id, quiz === 'gr' ? null : b2Level(q), correct), correct ? 10 : 0))}
            onMockDone={(results, level) =>
              setProgress((p) => {
                let x = p;
                for (const r of results) x = recordB2Answer(x, quiz, r.q.id, b2Level(r.q), r.correct);
                const score = results.filter((r) => r.correct).length;
                x = recordB2Mock(x, { section: quiz === 'gr' ? 'ce' : quiz, score, total: results.length, level });
                return addXp(x, score * 2 + (reachesB2(level) ? 25 : 0));
              })
            }
            onRestart={() => (screen.again ? go({ ...screen, items: makeChoiceItems(screen.again()), run: ++run.current }) : go({ name: 'b2' }))}
            onExit={() => go({ name: 'b2' })}
          />
        );
      }
      case 'b2-writing':
        return <Writing key={screen.run} prompts={screen.prompts} mock={screen.mock} onMarked={b2Marked('ee', screen.mock)} onExit={() => go({ name: 'b2' })} />;
      case 'b2-speaking':
        return <Speaking key={screen.run} tasks={screen.tasks} mock={screen.mock} onMarked={b2Marked('eo', screen.mock)} onExit={() => go({ name: 'b2' })} />;
      case 'settings':
        return (
          <Settings
            progress={progress}
            onExamDate={(d) => setProgress((p) => setExamDate(p, d))}
            onGoal={(g) => setProgress((p) => ({ ...p, dailyGoal: g }))}
            onReset={reset}
            onBack={goHome}
          />
        );
      case 'reading':
        return (
          <ReadingHub
            cards={READING}
            progress={progress}
            filter={readingFilter}
            onFilter={setReadingFilter}
            onOpen={(queue, start) => go({ name: 'reader', queue, start, run: ++run.current })}
            onUnarchive={(id) => setProgress((p) => setArchived(p, id, false))}
            savedCount={progress.savedWords.length}
            onWords={() => go({ name: 'words' })}
            onExit={goHome}
          />
        );
      case 'words':
        return <Words savedWords={progress.savedWords} onRemove={toggleWord} onBack={() => go({ name: 'reading' })} />;
      case 'reader':
        return (
          <Reader
            key={screen.run}
            queue={screen.queue}
            start={screen.start}
            progress={progress}
            onRead={(id, firstTime) => setProgress((p) => addXp(markRead(p, id), firstTime ? READ_XP : 0))}
            onArchive={(id, archived) => setProgress((p) => setArchived(p, id, archived))}
            onToggleWord={toggleWord}
            onPractice={(theme) => startDrill({ theme, type: 'all' })}
            onBack={() => go({ name: 'reading' })}
            onExit={goHome}
          />
        );
      case 'interview':
        return (
          <InterviewHub
            items={INTERVIEW}
            progress={progress}
            onStart={(queue, start) => go({ name: 'interview-session', queue, start, run: ++run.current })}
            onExit={goHome}
          />
        );
      case 'interview-session':
        return (
          <InterviewSession
            key={screen.run}
            queue={screen.queue}
            start={screen.start}
            progress={progress}
            onPractised={(id, first) => setProgress((p) => addXp(markPractised(p, id), first ? PRACTISE_XP : 0))}
            onOpenReading={setOverlayId}
            onBack={() => go({ name: 'interview' })}
          />
        );
      case 'drill-setup':
        return <DrillSetup questions={QUESTIONS} initial={drillFilter} onStart={startDrill} onExit={goHome} />;
      case 'practice': {
        const mode = screen.mode;
        const left = mistakeQuestions(progress).length;
        return (
          <Practice
            key={screen.run}
            title={PRACTICE_TITLE[mode]}
            items={screen.items}
            onAnswer={answer(mode)}
            onOpenReading={setOverlayId}
            feedbackNote={mode === 'drill' ? undefined : masteryNote(screen.missedAtStart)}
            onComplete={mode === 'review' ? () => setProgress(markReviewDone) : undefined}
            onRestart={() => (mode === 'drill' ? startDrill(drillFilter) : mode === 'review' ? startReview() : startMistakes())}
            restartLabel={
              mode === 'mistakes'
                ? left > 0
                  ? `Revoir les ${left} erreurs restantes`
                  : 'Retour à l’accueil'
                : mode === 'review'
                  ? 'Une autre révision'
                  : 'Rejouer'
            }
            onExit={goHome}
          />
        );
      }
      case 'exam':
        return <Exam key={screen.run} items={screen.items} onFinish={finishExam(screen.items)} onExit={goHome} />;
      case 'exam-results':
        return (
          <ExamResults
            result={screen.result}
            xp={examXp(screen.result)}
            onOpenReading={setOverlayId}
            onReviewMistakes={() => startMistakes()}
            onRetake={startExam}
            onExit={goHome}
          />
        );
    }
  })();

  return (
    <>
      {view}
      {overlayId && (
        <ReadingOverlay
          cardId={overlayId}
          progress={progress}
          onToggleWord={toggleWord}
          onMarkRead={(id) => setProgress((p) => addXp(markRead(p, id), p.readIds.includes(id) ? 0 : READ_XP))}
          onClose={closeOverlay}
        />
      )}
    </>
  );
}
