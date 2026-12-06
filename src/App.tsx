import { useEffect, useRef, useState } from 'react';
import { QUESTIONS, QUESTION_BY_ID } from './data';
import type { Mode, Question } from './types';
import { EXAM_SIZE, filterQuestions, isCorrect, makeItems, scoreExam, type DrillFilter, type ExamResult, type SessionItem } from './lib/quiz';
import { addXp, clearProgress, cycleGoal, emptyProgress, loadProgress, markRead, recordAnswers, recordExam, saveProgress, setArchived, toggleSavedWord, type Progress } from './lib/storage';
import { READING } from './data/reading';
import type { ReadingCard } from './types';
import ReadingHub, { type SectionFilter } from './screens/ReadingHub';
import Reader, { READ_XP } from './screens/Reader';
import Words from './screens/Words';
import { sfx } from './lib/sound';

/** Exam XP: 2 per correct answer + 25 for passing. */
const examXp = (r: ExamResult) => r.correct * 2 + (r.passed ? 25 : 0);
import Home from './screens/Home';
import DrillSetup from './screens/DrillSetup';
import Practice from './screens/Practice';
import Exam from './screens/Exam';
import ExamResults from './screens/ExamResults';

type Screen =
  | { name: 'home' }
  | { name: 'drill-setup' }
  | { name: 'practice'; mode: 'drill' | 'mistakes'; items: SessionItem[]; run: number }
  | { name: 'exam'; items: SessionItem[]; run: number }
  | { name: 'exam-results'; result: ExamResult }
  | { name: 'reading' }
  | { name: 'reader'; queue: ReadingCard[]; start: number; run: number }
  | { name: 'words' };

const ALL_FILTER: DrillFilter = { theme: 'all', type: 'all' };

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [drillFilter, setDrillFilter] = useState<DrillFilter>(ALL_FILTER);
  const [readingFilter, setReadingFilter] = useState<SectionFilter>('all');
  const run = useRef(0);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const leaving = useRef(false);

  useEffect(() => saveProgress(progress), [progress]);

  // Hardware/browser back button returns to the home screen.
  useEffect(() => {
    const onPop = () => {
      const cur = screenRef.current;
      if (cur.name === 'home') return;
      if (!leaving.current && cur.name === 'exam' && !window.confirm('Abandonner l’examen en cours ?')) {
        history.pushState({ app: true }, '');
        return;
      }
      leaving.current = false;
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

  const goHome = () => {
    if (history.state?.app) {
      leaving.current = true;
      history.back();
    } else {
      setScreen({ name: 'home' });
    }
  };

  const mistakeQuestions = (p: Progress) =>
    p.missedIds.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => !!q);

  const startExam = () => open({ name: 'exam', items: makeItems(QUESTIONS, EXAM_SIZE), run: ++run.current });

  const startDrill = (f: DrillFilter) => {
    setDrillFilter(f);
    open({ name: 'practice', mode: 'drill', items: makeItems(filterQuestions(QUESTIONS, f)), run: ++run.current });
  };

  const startMistakes = (p: Progress = progress) => {
    const qs = mistakeQuestions(p);
    if (qs.length === 0) return goHome();
    open({ name: 'practice', mode: 'mistakes', items: makeItems(qs), run: ++run.current });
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

  const reset = () => {
    if (!window.confirm('Effacer toutes vos statistiques, votre série et vos erreurs ? Action irréversible.')) return;
    clearProgress();
    setProgress(emptyProgress());
  };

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
          onReset={reset}
          onCycleGoal={() => setProgress(cycleGoal)}
          readingTotal={READING.length}
          onReading={() => open({ name: 'reading' })}
        />
      );
    case 'reading':
      return (
        <ReadingHub
          cards={READING}
          progress={progress}
          filter={readingFilter}
          onFilter={setReadingFilter}
          onOpen={(queue, start) => setScreen({ name: 'reader', queue, start, run: ++run.current })}
          onUnarchive={(id) => setProgress((p) => setArchived(p, id, false))}
          savedCount={progress.savedWords.length}
          onWords={() => setScreen({ name: 'words' })}
          onExit={goHome}
        />
      );
    case 'words':
      return (
        <Words
          savedWords={progress.savedWords}
          onRemove={(key) => setProgress((p) => toggleSavedWord(p, key))}
          onBack={() => {
            setScreen({ name: 'reading' });
            window.scrollTo(0, 0);
          }}
        />
      );
    case 'reader':
      return (
        <Reader
          key={screen.run}
          queue={screen.queue}
          start={screen.start}
          progress={progress}
          onRead={(id, firstTime) => setProgress((p) => addXp(markRead(p, id), firstTime ? READ_XP : 0))}
          onArchive={(id, archived) => setProgress((p) => setArchived(p, id, archived))}
          onToggleWord={(key) => setProgress((p) => toggleSavedWord(p, key))}
          onPractice={(theme) => startDrill({ theme, type: 'all' })}
          onBack={() => {
            setScreen({ name: 'reading' });
            window.scrollTo(0, 0);
          }}
          onExit={goHome}
        />
      );
    case 'drill-setup':
      return <DrillSetup questions={QUESTIONS} initial={drillFilter} onStart={startDrill} onExit={goHome} />;
    case 'practice':
      return (
        <Practice
          key={screen.run}
          title={screen.mode === 'drill' ? 'Entraînement' : 'Mes erreurs'}
          items={screen.items}
          onAnswer={answer(screen.mode)}
          onRestart={() => (screen.mode === 'drill' ? startDrill(drillFilter) : startMistakes())}
          restartLabel={
            screen.mode === 'mistakes'
              ? mistakeQuestions(progress).length > 0
                ? `Revoir les ${mistakeQuestions(progress).length} erreurs restantes`
                : 'Retour à l’accueil'
              : 'Rejouer'
          }
          onExit={goHome}
        />
      );
    case 'exam':
      return <Exam key={screen.run} items={screen.items} onFinish={finishExam(screen.items)} onExit={goHome} />;
    case 'exam-results':
      return (
        <ExamResults
          result={screen.result}
          xp={examXp(screen.result)}
          onReviewMistakes={() => startMistakes()}
          onRetake={startExam}
          onExit={goHome}
        />
      );
  }
}
