'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  History,
  RotateCcw,
  SlidersHorizontal,
  User,
  XCircle,
} from 'lucide-react';
import {
  GrammarQuestion,
  GrammarTest,
  QuestionResultDetail,
  TestAttempt,
} from '@/lib/types';
import {
  getLocalAttemptsForTest,
  getLocalTest,
  mergeAttempts,
  saveLocalAttempt,
  saveLocalTest,
} from '@/lib/client-storage';
import { isHebrewLanguage, isRtlLanguage, stripHebrewNikud } from '@/lib/languages';
import { normalizeStudentKey, sanitizeStudentName } from '@/lib/student';
import { findRuleSummaryForQuestion } from '@/lib/rule-summary';
import { formatUi, getTestUiStrings } from '@/lib/test-i18n';
import { CelebrationBurst } from './celebration-burst';
import { RuleSummaryCard } from './rule-summary-card';
import { TestResults } from './test-results';

interface TestRunnerProps {
  testId: string;
  initialTest: GrammarTest | null;
  initialAttempts: TestAttempt[];
  initialStudentName?: string;
}

function sampleRandomQuestions(pool: GrammarQuestion[], count: number): GrammarQuestion[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(1, Math.min(count, copy.length)));
}

export function TestRunner({
  testId,
  initialTest,
  initialAttempts,
  initialStudentName = '',
}: TestRunnerProps) {
  const [test, setTest] = useState<GrammarTest | null>(initialTest);
  const [loadingLocal, setLoadingLocal] = useState(!initialTest);
  const [pastAttempts, setPastAttempts] = useState<TestAttempt[]>(initialAttempts);
  const [studentName, setStudentName] = useState<string>(() =>
    sanitizeStudentName(initialStudentName)
  );
  const [studentDraft, setStudentDraft] = useState<string>(() =>
    sanitizeStudentName(initialStudentName)
  );
  const [editingStudent, setEditingStudent] = useState(false);

  const studentKey = useMemo(() => normalizeStudentKey(studentName), [studentName]);

  // Interlinear display toggles — defaults ON above each word, transcription toggleable on answers
  const [showWordTranscriptions, setShowWordTranscriptions] = useState(true);
  const [showWordTranslations, setShowWordTranslations] = useState(true);
  const [showAnswerTranscriptions, setShowAnswerTranscriptions] = useState(true);
  const [showNikud, setShowNikud] = useState(true);

  // Session state
  const [viewCount, setViewCount] = useState<number>(initialTest?.defaultViewCount ?? 10);
  const [showCountEditor, setShowCountEditor] = useState(false);
  const [sessionQuestions, setSessionQuestions] = useState<GrammarQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [sessionDetails, setSessionDetails] = useState<QuestionResultDetail[]>([]);
  const [phase, setPhase] = useState<'active' | 'results'>('active');
  const [latestAttempt, setLatestAttempt] = useState<TestAttempt | null>(null);
  const [copied, setCopied] = useState(false);

  const sessionStartRef = useRef<number>(0);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ui = useMemo(
    () => getTestUiStrings(test?.speakingLanguage ?? 'English', test?.uiStrings),
    [test?.speakingLanguage, test?.uiStrings]
  );

  const isUiRtl = useMemo(
    () => (test ? isRtlLanguage(test.speakingLanguage) : false),
    [test]
  );

  const isHebrewLearning = useMemo(
    () => (test ? isHebrewLanguage(test.learningLanguage) : false),
    [test]
  );

  const formatLearningText = useCallback(
    (text: string) => (isHebrewLearning && !showNikud ? stripHebrewNikud(text) : text),
    [isHebrewLearning, showNikud]
  );

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const startFreshSession = useCallback(
    (sourceTest: GrammarTest, desiredCount: number) => {
      clearAutoAdvance();
      const clamped = Math.max(1, Math.min(sourceTest.totalQuestions, desiredCount));
      setViewCount(clamped);
      setSessionQuestions(sampleRandomQuestions(sourceTest.questions, clamped));
      setCurrentIndex(0);
      setSelectedOptionId(null);
      setSessionDetails([]);
      setLatestAttempt(null);
      setPhase('active');
      setShowCountEditor(false);
      sessionStartRef.current = Date.now();
    },
    [clearAutoAdvance]
  );

  const initializedIdRef = useRef<string | null>(null);

  // Hydrate from localStorage if needed & merge attempts
  useEffect(() => {
    if (initializedIdRef.current === testId) return;
    initializedIdRef.current = testId;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      let resolvedTest = initialTest;
      if (resolvedTest) {
        saveLocalTest(resolvedTest);
      } else {
        const localFound = getLocalTest(testId);
        if (localFound) {
          resolvedTest = localFound;
          setTest(localFound);
        }
      }
      setLoadingLocal(false);

      const localAttempts = getLocalAttemptsForTest(testId, studentKey);
      setPastAttempts(mergeAttempts(initialAttempts, localAttempts));

      if (resolvedTest) {
        startFreshSession(resolvedTest, resolvedTest.defaultViewCount);
      }
    });

    return () => {
      cancelled = true;
      clearAutoAdvance();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testId]);

  const applyStudentChange = useCallback(
    async (rawNextName: string) => {
      const cleanName = sanitizeStudentName(rawNextName);
      const nextKey = normalizeStudentKey(cleanName);
      setStudentName(cleanName);
      setStudentDraft(cleanName);
      setEditingStudent(false);

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (cleanName) {
          url.searchParams.set('st', cleanName);
        } else {
          url.searchParams.delete('st');
        }
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }

      const localForStudent = getLocalAttemptsForTest(testId, nextKey);
      setPastAttempts(localForStudent);

      try {
        const query = cleanName ? `?st=${encodeURIComponent(cleanName)}` : '';
        const res = await fetch(`/api/tests/${testId}/attempts${query}`);
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as { attempts?: TestAttempt[] };
          if (Array.isArray(data.attempts)) {
            setPastAttempts(mergeAttempts(data.attempts, localForStudent));
          }
        }
      } catch {
        // Keep local attempts for student
      }
    },
    [testId]
  );

  const finishSession = useCallback(
    async (allDetails: QuestionResultDetail[], activeTest: GrammarTest) => {
      const totalAnswered = allDetails.length;
      const correctCount = allDetails.filter((d) => d.isCorrect).length;
      const scorePercent =
        totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - sessionStartRef.current) / 1000)
      );

      const attemptId = `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const attempt: TestAttempt = {
        id: attemptId,
        testId: activeTest.id,
        testTitle: activeTest.title,
        studentName: studentName || undefined,
        studentKey: studentKey || undefined,
        completedAt: new Date().toISOString(),
        totalAnswered,
        correctCount,
        scorePercent,
        durationSeconds,
        details: allDetails,
      };

      const updatedLocal = saveLocalAttempt(attempt);
      setLatestAttempt(attempt);
      setPastAttempts((prev) => mergeAttempts(prev, updatedLocal));
      setPhase('results');

      try {
        const query = studentName ? `?st=${encodeURIComponent(studentName)}` : '';
        const res = await fetch(`/api/tests/${activeTest.id}/attempts${query}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(attempt),
        });
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as { attempts?: TestAttempt[] };
          if (Array.isArray(data.attempts)) {
            setPastAttempts(mergeAttempts(data.attempts, updatedLocal));
          }
        }
      } catch {
        // Local attempt already saved
      }
    },
    [studentName, studentKey]
  );

  const currentQuestion = sessionQuestions[currentIndex] ?? null;

  const advanceToNext = useCallback(
    (nextDetails?: QuestionResultDetail[]) => {
      clearAutoAdvance();
      if (!test) return;
      const detailsToUse = nextDetails ?? sessionDetails;
      if (currentIndex + 1 >= sessionQuestions.length) {
        void finishSession(detailsToUse, test);
      } else {
        setCurrentIndex((prev) => prev + 1);
        setSelectedOptionId(null);
      }
    },
    [clearAutoAdvance, test, sessionDetails, currentIndex, sessionQuestions.length, finishSession]
  );

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || !test || selectedOptionId !== null) return;
      setSelectedOptionId(optionId);

      const isCorrect = optionId === currentQuestion.correctOptionId;
      const detail: QuestionResultDetail = {
        questionId: currentQuestion.id,
        selectedOptionId: optionId,
        correctOptionId: currentQuestion.correctOptionId,
        isCorrect,
      };
      const updatedDetails = [...sessionDetails, detail];
      setSessionDetails(updatedDetails);

      if (isCorrect) {
        clearAutoAdvance();
        autoAdvanceTimerRef.current = setTimeout(() => {
          advanceToNext(updatedDetails);
        }, 1400);
      }
    },
    [currentQuestion, test, selectedOptionId, sessionDetails, clearAutoAdvance, advanceToNext]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'active' || !currentQuestion) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (selectedOptionId === null) {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1 && currentQuestion.options[idx]) {
          e.preventDefault();
          handleSelectOption(currentQuestion.options[idx].id);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        advanceToNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, currentQuestion, selectedOptionId, handleSelectOption, advanceToNext]);

  const copyShareUrl = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (loadingLocal) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">{ui.loadingTest}</p>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-slate-50">
            {ui.notFoundTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {ui.notFoundDescription}
          </p>
        </div>
      </div>
    );
  }

  const isAnswered = selectedOptionId !== null;
  const isCorrectChoice =
    isAnswered && currentQuestion && selectedOptionId === currentQuestion.correctOptionId;
  const correctOption = currentQuestion?.options.find(
    (o) => o.id === currentQuestion.correctOptionId
  );
  const activeRuleSummary = currentQuestion
    ? findRuleSummaryForQuestion(test.ruleSummaries, currentQuestion)
    : null;
  const progressPercent =
    sessionQuestions.length > 0
      ? Math.round(
          ((currentIndex + (isAnswered ? 1 : 0)) / sessionQuestions.length) * 100
        )
      : 0;

  return (
    <div
      dir={isUiRtl ? 'rtl' : 'ltr'}
      className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12"
    >
      {/* Test Header Metadata */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
            {test.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>{test.learningLanguage}</span>
            <span aria-hidden="true">·</span>
            <span>{formatUi(ui.level, { level: test.level })}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {formatUi(ui.questionsCount, {
                view: viewCount,
                total: test.totalQuestions,
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span>{test.includeExceptions ? ui.exceptionsOn : ui.regularRules}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {editingStudent ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void applyStudentChange(studentDraft);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={studentDraft}
                onChange={(e) => setStudentDraft(e.target.value)}
                placeholder="Student name"
                aria-label="Student name"
                maxLength={40}
                autoFocus
                className="h-9 w-36 rounded-lg border border-sky-400 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:border-sky-500 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-lg bg-sky-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStudentDraft(studentName);
                setEditingStudent(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-600 dark:hover:bg-slate-800"
            >
              <User className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>{studentName || 'Set Name'}</span>
            </button>
          )}

          {phase === 'active' && (
            <button
              type="button"
              onClick={() => setShowCountEditor((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {formatUi(ui.questionsButton, { count: viewCount })}
              </span>
            </button>
          )}

          {phase === 'active' && pastAttempts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAutoAdvance();
                setLatestAttempt(pastAttempts[0]);
                setPhase('results');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {formatUi(ui.pastResults, { count: pastAttempts.length })}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={copyShareUrl}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{ui.linkCopied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{ui.shareLink}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Adjustable Question Count Popover Bar */}
      <AnimatePresence>
        {showCountEditor && phase === 'active' && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="session-view-count"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {formatUi(ui.changeQuestionsTitle, { max: test.totalQuestions })}
                </label>
                <span
                  dir="ltr"
                  className="font-mono text-xs font-semibold tabular-nums text-sky-700 dark:text-sky-400"
                >
                  {viewCount} / {test.totalQuestions}
                </span>
              </div>
              <input
                id="session-view-count"
                type="range"
                min={1}
                max={test.totalQuestions}
                step={1}
                value={viewCount}
                onChange={(e) => setViewCount(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-sky-600 dark:accent-sky-400"
              />
            </div>

            <button
              type="button"
              onClick={() => startFreshSession(test, viewCount)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ui.applyReshuffle}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content: Active Quiz OR Results View */}
      <div className="mt-6">
        {phase === 'results' && latestAttempt ? (
          <TestResults
            test={test}
            studentName={studentName}
            ui={ui}
            isUiRtl={isUiRtl}
            showNikud={showNikud}
            onToggleNikud={() => setShowNikud((v) => !v)}
            latestAttempt={latestAttempt}
            sessionQuestions={sessionQuestions}
            sessionDetails={sessionDetails}
            pastAttempts={pastAttempts}
            nextViewCount={viewCount}
            onNextViewCountChange={setViewCount}
            onRetake={() => startFreshSession(test, viewCount)}
            onCopyLink={copyShareUrl}
            copied={copied}
          />
        ) : currentQuestion ? (
          <div className="space-y-6">
            {/* Progress & Interlinear Display Controls */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatUi(ui.questionProgress, {
                    current: currentIndex + 1,
                    total: sessionQuestions.length,
                  })}
                </span>
                {currentQuestion.isException && (
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    · {ui.grammarException}
                  </span>
                )}
              </div>

              {/* Interlinear Toggle Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWordTranscriptions((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showWordTranscriptions
                      ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {showWordTranscriptions ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{ui.transcription}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowWordTranslations((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showWordTranslations
                      ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {showWordTranslations ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{ui.wordTranslations}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAnswerTranscriptions((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showAnswerTranscriptions
                      ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {showAnswerTranscriptions ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{ui.answerTranscription}</span>
                </button>

                {isHebrewLearning && (
                  <button
                    type="button"
                    aria-pressed={showNikud}
                    onClick={() => setShowNikud((v) => !v)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      showNikud
                        ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {showNikud ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{ui.nikud}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Thin Progress Bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                style={{ width: `${progressPercent}%` }}
                className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
              />
            </div>

            {/* Interactive Question Stage */}
            <AnimatePresence mode="wait">
              <motion.section
                key={currentQuestion.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
                className="relative rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 dark:border-slate-800 dark:bg-slate-900"
              >
                {isCorrectChoice && (
                  <CelebrationBurst activeKey={`burst-${currentQuestion.id}`} />
                )}

                {/* Sentence with Interlinear Glosses */}
                <div
                  dir={test.isRtl ? 'rtl' : 'ltr'}
                  className="flex min-h-[7.5rem] flex-wrap items-end justify-center gap-x-5 gap-y-6 py-4"
                >
                  {currentQuestion.tokens.map((tok, idx) => {
                    if (tok.isBlank) {
                      const revealedText = isAnswered ? correctOption?.text : null;
                      const revealedTranscription = isAnswered
                        ? correctOption?.transcription
                        : null;
                      return (
                        <div key={idx} className="flex flex-col items-center text-center">
                          {isAnswered && showWordTranscriptions && revealedTranscription && (
                            <span
                              dir={isUiRtl ? 'rtl' : 'ltr'}
                              className="font-mono text-xs leading-tight text-emerald-700 dark:text-emerald-400"
                            >
                              {revealedTranscription}
                            </span>
                          )}
                          {tok.translation && (
                            <span
                              dir={isUiRtl ? 'rtl' : 'ltr'}
                              className="mt-0.5 text-xs font-semibold leading-tight text-sky-700 dark:text-sky-400"
                            >
                              {tok.translation}
                            </span>
                          )}
                          <motion.span
                            key={revealedText || 'blank'}
                            initial={revealedText ? { scale: 0.85, opacity: 0 } : false}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.2 }}
                            className={`mt-1.5 inline-flex min-w-[5.5rem] items-center justify-center border-b-2 px-3 pb-1 text-2xl font-bold leading-none sm:text-3xl ${
                              isAnswered
                                ? 'border-emerald-500 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300'
                                : 'border-dashed border-sky-500 text-sky-600/70 dark:border-sky-400 dark:text-sky-400/70'
                            }`}
                          >
                            {revealedText ? formatLearningText(revealedText) : '?'}
                          </motion.span>
                        </div>
                      );
                    }

                    return (
                      <div key={idx} className="flex flex-col items-center text-center">
                        {showWordTranscriptions && tok.transcription && (
                          <span
                            dir={isUiRtl ? 'rtl' : 'ltr'}
                            className="font-mono text-xs leading-tight text-slate-500 dark:text-slate-400"
                          >
                            {tok.transcription}
                          </span>
                        )}
                        {showWordTranslations && tok.translation && (
                          <span
                            dir={isUiRtl ? 'rtl' : 'ltr'}
                            className="mt-0.5 text-xs font-medium leading-tight text-sky-700 dark:text-sky-400"
                          >
                            {tok.translation}
                          </span>
                        )}
                        <span className="mt-1.5 text-2xl font-semibold leading-none text-slate-950 sm:text-3xl dark:text-slate-50">
                          {formatLearningText(tok.word)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Full Sentence Hint when translations are visible */}
                {showWordTranslations && currentQuestion.fullTranslation && (
                  <p className="mt-3 text-center text-sm text-slate-500 dark:text-slate-400">
                    {isAnswered ? currentQuestion.fullTranslation : ui.chooseMissingHint}
                  </p>
                )}

                {/* Answer Options Grid (No translations — only optional transcription!) */}
                <div
                  dir={test.isRtl ? 'rtl' : 'ltr'}
                  className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = selectedOptionId === opt.id;
                    const isRightAnswer = opt.id === currentQuestion.correctOptionId;

                    let cardClasses =
                      'border-slate-200 bg-slate-50/70 hover:border-sky-400 hover:bg-sky-50/50 text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-sky-500 dark:hover:bg-sky-950/30';

                    if (isAnswered) {
                      if (isRightAnswer) {
                        cardClasses =
                          'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100';
                      } else if (isSelected) {
                        cardClasses =
                          'border-red-500 bg-red-50 text-red-950 dark:border-red-500 dark:bg-red-950/40 dark:text-red-100';
                      } else {
                        cardClasses =
                          'border-slate-200/70 bg-slate-50/40 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-500';
                      }
                    }

                    const shouldShake = isAnswered && isSelected && !isRightAnswer;
                    const shouldPop = isAnswered && isSelected && isRightAnswer;

                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(opt.id)}
                        animate={
                          shouldShake
                            ? { x: [0, -7, 7, -4, 4, 0] }
                            : shouldPop
                              ? { scale: [1, 1.03, 1] }
                              : { x: 0, scale: 1 }
                        }
                        transition={{ duration: 0.35 }}
                        className={`group relative flex min-h-[4.75rem] flex-col items-center justify-center rounded-xl border px-5 py-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-default ${cardClasses}`}
                      >
                        <span
                          dir="ltr"
                          className="absolute left-3.5 top-3 font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500"
                        >
                          {idx + 1}
                        </span>

                        <span className="text-xl font-semibold sm:text-2xl">
                          {formatLearningText(opt.text)}
                        </span>

                        {showAnswerTranscriptions && opt.transcription && (
                          <span
                            dir={isUiRtl ? 'rtl' : 'ltr'}
                            className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400"
                          >
                            {opt.transcription}
                          </span>
                        )}

                        {isAnswered && isRightAnswer && (
                          <span
                            dir={isUiRtl ? 'rtl' : 'ltr'}
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {ui.correctAnswerLabel}
                          </span>
                        )}

                        {isAnswered && isSelected && !isRightAnswer && (
                          <span
                            dir={isUiRtl ? 'rtl' : 'ltr'}
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            {ui.incorrectLabel}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                {/* Feedback Panel */}
                <AnimatePresence>
                  {isAnswered && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`mt-6 rounded-xl border p-5 ${
                        isCorrectChoice
                          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                          : 'border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30'
                      }`}
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            {isCorrectChoice ? (
                              <>
                                <CheckCircle2
                                  className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                                  aria-hidden="true"
                                />
                                <span className="font-display text-base font-bold text-emerald-900 dark:text-emerald-200">
                                  {ui.correctHeading}
                                </span>
                              </>
                            ) : (
                              <>
                                <XCircle
                                  className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400"
                                  aria-hidden="true"
                                />
                                <span className="font-display text-base font-bold text-red-900 dark:text-red-200">
                                  {ui.incorrectHeading}{' '}
                                  <span className="underline decoration-2 underline-offset-2">
                                    {correctOption ? formatLearningText(correctOption.text) : ''}
                                  </span>
                                  {correctOption?.transcription
                                    ? ` (${correctOption.transcription})`
                                    : ''}
                                </span>
                              </>
                            )}
                          </div>

                          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                            {currentQuestion.explanation}
                          </p>

                          {currentQuestion.fullTranslation && (
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              {ui.fullMeaning} &ldquo;{currentQuestion.fullTranslation}&rdquo;
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => advanceToNext()}
                          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isCorrectChoice
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'
                              : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white'
                          }`}
                        >
                          <span>
                            {currentIndex + 1 >= sessionQuestions.length
                              ? ui.viewResults
                              : ui.nextQuestion}
                          </span>
                          <ArrowRight
                            className={`h-3.5 w-3.5 ${isUiRtl ? 'rotate-180' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {!isCorrectChoice && activeRuleSummary && (
                        <RuleSummaryCard
                          key={`${currentQuestion.id}-${activeRuleSummary.id}`}
                          summary={activeRuleSummary}
                          speakingLanguage={test.speakingLanguage}
                          formatLearningText={formatLearningText}
                          defaultExpanded
                          variant="feedback"
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            </AnimatePresence>
          </div>
        ) : null}
      </div>
    </div>
  );
}
