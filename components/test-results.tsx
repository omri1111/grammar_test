'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  TrendingUp,
  XCircle,
  Clock,
  Eye,
  EyeOff,
  User,
} from 'lucide-react';
import {
  GrammarQuestion,
  GrammarTest,
  QuestionResultDetail,
  TestAttempt,
  TestUiStrings,
} from '@/lib/types';
import { isHebrewLanguage, stripHebrewNikud } from '@/lib/languages';
import { formatUi } from '@/lib/test-i18n';
import { getRuleCardLabels, RuleSummaryCard } from './rule-summary-card';

interface TestResultsProps {
  test: GrammarTest;
  studentName?: string;
  ui: TestUiStrings;
  isUiRtl: boolean;
  showNikud: boolean;
  onToggleNikud: () => void;
  latestAttempt: TestAttempt;
  sessionQuestions: GrammarQuestion[];
  sessionDetails: QuestionResultDetail[];
  pastAttempts: TestAttempt[];
  nextViewCount: number;
  onNextViewCountChange: (count: number) => void;
  onRetake: () => void;
  onCopyLink: () => void;
  copied: boolean;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function TestResults({
  test,
  studentName,
  ui,
  isUiRtl,
  showNikud,
  onToggleNikud,
  latestAttempt,
  sessionQuestions,
  sessionDetails,
  pastAttempts,
  nextViewCount,
  onNextViewCountChange,
  onRetake,
  onCopyLink,
  copied,
}: TestResultsProps) {
  const [reviewFilter, setReviewFilter] = useState<'missed' | 'all'>('missed');
  const isHebrewLearning = isHebrewLanguage(test.learningLanguage);
  const formatLearningText = (text: string) =>
    isHebrewLearning && !showNikud ? stripHebrewNikud(text) : text;
  const ruleLabels = getRuleCardLabels(test.speakingLanguage);
  const ruleSummaries = test.ruleSummaries ?? [];

  const questionMap = useMemo(() => {
    const m = new Map<string, GrammarQuestion>();
    for (const q of sessionQuestions) {
      m.set(q.id, q);
    }
    return m;
  }, [sessionQuestions]);

  const missedDetails = useMemo(
    () => sessionDetails.filter((d) => !d.isCorrect),
    [sessionDetails]
  );

  const displayedDetails =
    reviewFilter === 'missed' && missedDetails.length > 0 ? missedDetails : sessionDetails;

  const chronologicalAttempts = useMemo(() => {
    return [...pastAttempts].slice(0, 12).reverse();
  }, [pastAttempts]);

  const previousAttempt = pastAttempts.length > 1 ? pastAttempts[1] : null;
  const scoreDelta = previousAttempt
    ? latestAttempt.scorePercent - previousAttempt.scorePercent
    : null;

  const bestScore = useMemo(() => {
    if (pastAttempts.length === 0) return latestAttempt.scorePercent;
    return Math.max(...pastAttempts.map((a) => a.scorePercent));
  }, [pastAttempts, latestAttempt.scorePercent]);

  const averageScore = useMemo(() => {
    if (pastAttempts.length === 0) return latestAttempt.scorePercent;
    const sum = pastAttempts.reduce((acc, a) => acc + a.scorePercent, 0);
    return Math.round(sum / pastAttempts.length);
  }, [pastAttempts, latestAttempt.scorePercent]);

  const outcomeTone =
    latestAttempt.scorePercent >= 85
      ? {
          label: ui.strongMastery,
          textClass: 'text-emerald-700 dark:text-emerald-400',
          barClass: 'bg-emerald-500',
        }
      : latestAttempt.scorePercent >= 60
        ? {
            label: ui.solidProgress,
            textClass: 'text-sky-700 dark:text-sky-400',
            barClass: 'bg-sky-500',
          }
        : {
            label: ui.keepPracticing,
            textClass: 'text-amber-700 dark:text-amber-400',
            barClass: 'bg-amber-500',
          };

  return (
    <motion.div
      dir={isUiRtl ? 'rtl' : 'ltr'}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-8"
    >
      {/* Top Score Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className={`text-sm font-semibold ${outcomeTone.textClass}`}>
                {outcomeTone.label}
              </p>
              {studentName && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                    <User className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>{studentName}</span>
                  </span>
                </>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-4">
              <span className="font-display text-5xl font-bold tracking-tight tabular-nums text-slate-950 sm:text-6xl dark:text-slate-50">
                {latestAttempt.scorePercent}%
              </span>
              <span className="font-mono text-base tabular-nums text-slate-600 dark:text-slate-300">
                {formatUi(ui.correctFraction, {
                  correct: latestAttempt.correctCount,
                  total: latestAttempt.totalAnswered,
                })}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDuration(latestAttempt.durationSeconds)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {formatUi(ui.bestLabel, { score: bestScore })}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {formatUi(ui.averageLabel, { score: averageScore })}
              </span>
              {scoreDelta !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-medium tabular-nums ${
                      scoreDelta > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : scoreDelta < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {scoreDelta > 0 ? `+${scoreDelta}%` : `${scoreDelta}%`} {ui.vsPrevious}
                  </span>
                </>
              )}
            </div>

            {/* Score Bar */}
            <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${latestAttempt.scorePercent}%` }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full rounded-full ${outcomeTone.barClass}`}
              />
            </div>
          </div>

          {/* Retake Controls */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="retake-count"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {ui.questionsNextRun}
              </label>
              <span
                dir="ltr"
                className="font-mono text-xs font-semibold tabular-nums text-sky-700 dark:text-sky-400"
              >
                {nextViewCount} / {test.totalQuestions}
              </span>
            </div>
            <input
              id="retake-count"
              type="range"
              min={1}
              max={test.totalQuestions}
              step={1}
              value={nextViewCount}
              onChange={(e) => onNextViewCountChange(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer accent-sky-600 dark:accent-sky-400"
            />
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onRetake}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{ui.retakeTest}</span>
              </button>
              <button
                type="button"
                onClick={onCopyLink}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{ui.linkCopied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>{ui.shareLink}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Progress Over Time (Past Results) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-end dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-slate-950 dark:text-slate-50">
                {ui.pastResultsTitle}
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {ui.pastResultsSubtitle}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {formatUi(ui.attemptsRecorded, { count: pastAttempts.length })}
          </span>
        </div>

        {/* Chronological Bar Chart */}
        {chronologicalAttempts.length > 0 && (
          <div className="mt-6" dir="ltr">
            <div className="flex h-36 items-end gap-2 sm:gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 pt-6 pb-3 dark:border-slate-800 dark:bg-slate-950/60">
              {chronologicalAttempts.map((attempt, idx) => {
                const isLatest = attempt.id === latestAttempt.id;
                const heightPct = Math.max(8, attempt.scorePercent);
                return (
                  <div
                    key={attempt.id}
                    className="flex flex-1 flex-col items-center justify-end gap-1.5 h-full"
                  >
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {attempt.scorePercent}%
                    </span>
                    <div className="flex w-full max-w-[3.25rem] flex-1 items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md transition-all ${
                          isLatest
                            ? 'bg-sky-600 dark:bg-sky-400'
                            : attempt.scorePercent >= 80
                              ? 'bg-emerald-500/75 dark:bg-emerald-500/60'
                              : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    </div>
                    <span className="font-mono text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                      #{idx + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* History Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pe-4 text-start">{ui.tableDate}</th>
                <th className="py-2.5 px-4 text-start">{ui.tableScore}</th>
                <th className="py-2.5 px-4 text-start">{ui.tableCorrect}</th>
                <th className="py-2.5 ps-4 text-end">{ui.tableTime}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pastAttempts.map((attempt, index) => {
                const isCurrent = attempt.id === latestAttempt.id;
                const prev = pastAttempts[index + 1];
                const diff = prev ? attempt.scorePercent - prev.scorePercent : null;
                return (
                  <tr
                    key={attempt.id}
                    className={
                      isCurrent ? 'bg-sky-50/50 dark:bg-sky-950/20' : ''
                    }
                  >
                    <td className="py-3 pe-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span>{formatTimestamp(attempt.completedAt)}</span>
                      {isCurrent && (
                        <span className="ms-2 text-xs font-semibold text-sky-700 dark:text-sky-400">
                          {ui.latestTag}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold tabular-nums text-slate-950 dark:text-slate-100 whitespace-nowrap">
                      <span>{attempt.scorePercent}%</span>
                      {diff !== null && diff !== 0 && (
                        <span
                          dir="ltr"
                          className={`ms-2 inline-block text-xs font-medium ${
                            diff > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {diff > 0 ? `+${diff}%` : `${diff}%`}
                        </span>
                      )}
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    >
                      {attempt.correctCount} / {attempt.totalAnswered}
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 ps-4 text-end font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap"
                    >
                      {formatDuration(attempt.durationSeconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Grammar Rule Reference (reuses summaries generated once for the test) */}
      {ruleSummaries.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-slate-50">
              {ruleLabels.referenceSectionTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {ruleLabels.referenceSectionSubtitle}
            </p>
          </div>
          <div className="mt-5 space-y-3">
            {ruleSummaries.map((summary) => (
              <RuleSummaryCard
                key={summary.id}
                summary={summary}
                speakingLanguage={test.speakingLanguage}
                formatLearningText={formatLearningText}
                defaultExpanded={ruleSummaries.length === 1}
                variant="reference"
              />
            ))}
          </div>
        </section>
      )}

      {/* Answer Review Breakdown */}
      {sessionDetails.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-950 dark:text-slate-50">
                {ui.questionReviewTitle}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                {ui.questionReviewSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {isHebrewLearning && (
                <button
                  type="button"
                  aria-pressed={showNikud}
                  onClick={onToggleNikud}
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

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setReviewFilter('missed')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    reviewFilter === 'missed'
                      ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {formatUi(ui.filterMissed, { count: missedDetails.length })}
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('all')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    reviewFilter === 'all'
                      ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {formatUi(ui.filterAll, { count: sessionDetails.length })}
                </button>
              </div>
            </div>
          </div>

          {reviewFilter === 'missed' && missedDetails.length === 0 ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/60 px-5 py-6 text-center dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                {ui.perfectScoreNote}
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              {displayedDetails.map((detail, idx) => {
                const q = questionMap.get(detail.questionId);
                if (!q) return null;
                const chosen = q.options.find((o) => o.id === detail.selectedOptionId);
                const correct = q.options.find((o) => o.id === detail.correctOptionId);

                return (
                  <div key={`${detail.questionId}-${idx}`} className="py-5 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          {detail.isCorrect ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              {ui.correctAnswerLabel}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              {ui.incorrectLabel}
                            </span>
                          )}
                          {q.grammarNote && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-slate-300 dark:text-slate-700"
                              >
                                ·
                              </span>
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                {q.grammarNote}
                              </span>
                            </>
                          )}
                        </div>

                        <p
                          dir={test.isRtl ? 'rtl' : 'ltr'}
                          className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100"
                        >
                          {q.tokens.map((t, i) => (
                            <span key={i}>
                              {t.isBlank ? (
                                <span className="underline decoration-emerald-500 decoration-2 underline-offset-4 text-emerald-700 dark:text-emerald-400">
                                  {correct ? formatLearningText(correct.text) : '____'}
                                </span>
                              ) : (
                                formatLearningText(t.word)
                              )}
                              {i < q.tokens.length - 1 ? ' ' : ''}
                            </span>
                          ))}
                        </p>

                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                          {q.fullTranslation}
                        </p>

                        {!detail.isCorrect && (
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                            <span className="text-red-700 dark:text-red-400">
                              {ui.yourAnswer}{' '}
                              <strong className="font-semibold">
                                {chosen ? formatLearningText(chosen.text) : ''}
                              </strong>
                              {chosen?.transcription ? ` (${chosen.transcription})` : ''}
                            </span>
                            <span className="text-emerald-700 dark:text-emerald-400">
                              {ui.correctShort}{' '}
                              <strong className="font-semibold">
                                {correct ? formatLearningText(correct.text) : ''}
                              </strong>
                              {correct?.transcription ? ` (${correct.transcription})` : ''}
                            </span>
                          </div>
                        )}

                        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {q.explanation}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </motion.div>
  );
}
