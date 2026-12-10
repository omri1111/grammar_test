'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Table2,
} from 'lucide-react';
import { GrammarRuleSummary } from '@/lib/types';

interface RuleCardLabels {
  ruleGuideEyebrow: string;
  questionsHeading: string;
  whenToUseHeading: string;
  showGuide: string;
  hideGuide: string;
  referenceSectionTitle: string;
  referenceSectionSubtitle: string;
}

const DEFAULT_LABELS: RuleCardLabels = {
  ruleGuideEyebrow: 'Grammar Rule Summary',
  questionsHeading: 'Questions it answers',
  whenToUseHeading: 'When to use it',
  showGuide: 'Show rule guide',
  hideGuide: 'Hide rule guide',
  referenceSectionTitle: 'Grammar Rule Reference',
  referenceSectionSubtitle:
    'Key rules, usage conditions, and ending tables covered in this test.',
};

const LOCALIZED_LABELS: Record<string, RuleCardLabels> = {
  hebrew: {
    ruleGuideEyebrow: 'סיכום כלל הדקדוק',
    questionsHeading: 'על אילו שאלות הכלל עונה',
    whenToUseHeading: 'מתי משתמשים בו',
    showGuide: 'הצג מדריך כלל',
    hideGuide: 'הסתר מדריך כלל',
    referenceSectionTitle: 'סיכום כללי הדקדוק במבחן',
    referenceSectionSubtitle:
      'הכללים המרכזיים, תנאי השימוש וטבלאות הסיומות והנטיות במבחן זה.',
  },
  russian: {
    ruleGuideEyebrow: 'Краткое правило',
    questionsHeading: 'На какие вопросы отвечает',
    whenToUseHeading: 'Когда используется',
    showGuide: 'Показать правило',
    hideGuide: 'Скрыть правило',
    referenceSectionTitle: 'Справочник правил теста',
    referenceSectionSubtitle:
      'Основные правила, условия употребления и таблицы окончаний из этого теста.',
  },
  spanish: {
    ruleGuideEyebrow: 'Resumen de la regla',
    questionsHeading: 'Preguntas que responde',
    whenToUseHeading: 'Cuándo se usa',
    showGuide: 'Mostrar guía',
    hideGuide: 'Ocultar guía',
    referenceSectionTitle: 'Referencia de reglas gramaticales',
    referenceSectionSubtitle:
      'Reglas clave, condiciones de uso y tablas de terminaciones cubiertas en este test.',
  },
  french: {
    ruleGuideEyebrow: 'Résumé de la règle',
    questionsHeading: 'Questions associées',
    whenToUseHeading: 'Quand l’utiliser',
    showGuide: 'Afficher le guide',
    hideGuide: 'Masquer le guide',
    referenceSectionTitle: 'Référence des règles de grammaire',
    referenceSectionSubtitle:
      'Règles clés, conditions d’usage et tableaux de terminaisons couverts dans ce test.',
  },
  german: {
    ruleGuideEyebrow: 'Regelübersicht',
    questionsHeading: 'Welche Fragen beantwortet werden',
    whenToUseHeading: 'Wann es verwendet wird',
    showGuide: 'Regel anzeigen',
    hideGuide: 'Regel ausblenden',
    referenceSectionTitle: 'Grammatik-Referenz',
    referenceSectionSubtitle:
      'Wichtige Regeln, Anwendungsbedingungen und Endungstabellen dieses Tests.',
  },
  arabic: {
    ruleGuideEyebrow: 'ملخص القاعدة النحوية',
    questionsHeading: 'الأسئلة التي تجيب عنها',
    whenToUseHeading: 'متى تُستخدم',
    showGuide: 'عرض الدليل',
    hideGuide: 'إخفاء الدليل',
    referenceSectionTitle: 'مرجع القواعد النحوية',
    referenceSectionSubtitle:
      'القواعد الأساسية وحالات الاستخدام وجداول النهايات المشمولة في هذا الاختبار.',
  },
};

export function getRuleCardLabels(speakingLanguage?: string): RuleCardLabels {
  const key = (speakingLanguage ?? '').trim().toLowerCase();
  return LOCALIZED_LABELS[key] ?? DEFAULT_LABELS;
}

interface RuleSummaryCardProps {
  summary: GrammarRuleSummary;
  speakingLanguage?: string;
  formatLearningText?: (text: string) => string;
  defaultExpanded?: boolean;
  variant?: 'feedback' | 'reference';
}

export function RuleSummaryCard({
  summary,
  speakingLanguage,
  formatLearningText,
  defaultExpanded = true,
  variant = 'feedback',
}: RuleSummaryCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const labels = getRuleCardLabels(speakingLanguage);
  const fmt = formatLearningText ?? ((text: string) => text);

  const hasQuestions = summary.questionsAnswered.length > 0;
  const hasConditions = summary.whenToUse.length > 0;
  const hasTable = summary.tableRows.length > 0;

  return (
    <div
      className={
        variant === 'feedback'
          ? 'mt-4 overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-700/80 dark:bg-slate-900/90'
          : 'overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/50'
      }
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <BookOpen
            className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              {labels.ruleGuideEyebrow}
            </span>
            <h3 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
              {summary.title}
            </h3>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span className="hidden sm:inline">
            {expanded ? labels.hideGuide : labels.showGuide}
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-slate-200/80 px-4 py-4 text-sm dark:border-slate-800">
          {/* Core overview of the rule */}
          {summary.overview && (
            <p className="leading-relaxed text-slate-700 dark:text-slate-300">
              {fmt(summary.overview)}
            </p>
          )}

          {/* Questions this rule/case answers */}
          {hasQuestions && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <HelpCircle className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>{labels.questionsHeading}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {summary.questionsAnswered.map((q, idx) => (
                  <span
                    key={`${summary.id}-q-${idx}`}
                    className="inline-block rounded-lg border border-sky-200/80 bg-sky-50/70 px-2.5 py-1 text-xs font-semibold text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-200"
                  >
                    {fmt(q)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Conditions when to use this rule */}
          {hasConditions && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {labels.whenToUseHeading}
              </h4>
              <ul className="space-y-1.5">
                {summary.whenToUse.map((condition, idx) => (
                  <li
                    key={`${summary.id}-cond-${idx}`}
                    className="flex items-start gap-2 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-300"
                  >
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{fmt(condition)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Endings / conjugation / pattern reference table */}
          {hasTable && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Table2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>{summary.tableTitle}</span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full border-collapse text-start text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                      <th className="px-3 py-2 text-start">{summary.tableColumns[0]}</th>
                      <th className="px-3 py-2 text-start">{summary.tableColumns[1]}</th>
                      <th className="px-3 py-2 text-start">{summary.tableColumns[2]}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900/60">
                    {summary.tableRows.map((row, idx) => (
                      <tr key={`${summary.id}-row-${idx}`}>
                        <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">
                          {fmt(row.category)}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-sky-700 dark:text-sky-400">
                          {fmt(row.pattern)}
                        </td>
                        <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                          {fmt(row.example)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
