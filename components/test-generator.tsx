'use client';

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  ExternalLink,
  AlertCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { LanguageCombobox } from './language-combobox';
import { GrammarTreeSelector } from './grammar-tree-selector';
import { flattenLeafPaths, getGrammarTreeForLanguage } from '@/lib/grammar-trees';
import { CEFR_LEVELS, EXAMPLE_PRESETS, GEMINI_MODELS, stripHebrewNikud } from '@/lib/languages';
import {
  AiProvider,
  BatchJobRecord,
  CEFRLevel,
  GeminiModelId,
  GenerationMode,
  GrammarTest,
  TestSummary,
} from '@/lib/types';
import { getLocalTestSummaries, saveLocalTest } from '@/lib/client-storage';
import { sanitizeStudentName } from '@/lib/student';

interface TestGeneratorProps {
  initialServerTests: TestSummary[];
  initialBatchJobs?: BatchJobRecord[];
}

const emptySubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => '';
const getClientSummariesRaw = () =>
  window.localStorage.getItem('grammalab_saved_tests_v1') || '[]';
const getServerSummariesRaw = () => '[]';

const ACTIVE_BATCH_STATES = new Set([
  'JOB_STATE_QUEUED',
  'JOB_STATE_PENDING',
  'JOB_STATE_RUNNING',
  'JOB_STATE_UNSPECIFIED',
]);

function formatBatchState(state: string): string {
  switch (state) {
    case 'JOB_STATE_QUEUED':
      return 'Queued';
    case 'JOB_STATE_PENDING':
      return 'Pending';
    case 'JOB_STATE_RUNNING':
      return 'Running';
    case 'JOB_STATE_SUCCEEDED':
      return 'Completed';
    case 'JOB_STATE_FAILED':
      return 'Failed';
    case 'JOB_STATE_CANCELLED':
      return 'Cancelled';
    case 'JOB_STATE_EXPIRED':
      return 'Expired';
    default:
      return state.replace(/^JOB_STATE_/, '');
  }
}

async function safeParseJson<T>(
  res: Response
): Promise<{ data: T | null; fallbackError: string | null }> {
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return { data: JSON.parse(trimmed) as T, fallbackError: null };
    } catch {
      // Fall through to structured error message below
    }
  }

  const looksLikeHtml =
    trimmed.toLowerCase().startsWith('<!doctype') || trimmed.toLowerCase().startsWith('<html');

  if (res.status === 401 || res.status === 403 || (looksLikeHtml && res.redirected)) {
    return {
      data: null,
      fallbackError: 'Your session expired. Please refresh the page and try again.',
    };
  }
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return {
      data: null,
      fallbackError:
        'The server timed out before completing the request. Try Batch API mode or fewer questions.',
    };
  }
  return {
    data: null,
    fallbackError: looksLikeHtml
      ? `Server returned an unexpected HTML page (HTTP ${res.status}). Please refresh the page and try again.`
      : `Unexpected server response (HTTP ${res.status}). Please try again.`,
  };
}

const PREVIEW_TOKENS = [
  { word: 'הוּא', transcription: 'hu', translation: 'he', isBlank: false },
  { word: '____', transcription: '', translation: 'reads', isBlank: true },
  { word: 'סֵפֶר', transcription: 'sefer', translation: 'book', isBlank: false },
  { word: 'חָדָשׁ', transcription: 'khadash', translation: 'new', isBlank: false },
  { word: 'בַּבֹּקֶר.', transcription: 'ba-boker', translation: 'in the morning', isBlank: false },
];

const PREVIEW_OPTIONS = [
  { id: 'a', text: 'קוֹרֵא', transcription: 'kore' },
  { id: 'b', text: 'קוֹרֵאת', transcription: 'koret' },
  { id: 'c', text: 'קוֹרְאִים', transcription: 'korim' },
  { id: 'd', text: 'לִקְרֹא', transcription: 'likro' },
];

export function TestGenerator({
  initialServerTests,
  initialBatchJobs = [],
}: TestGeneratorProps) {
  const [learningLanguage, setLearningLanguage] = useState('Hebrew');
  const [speakingLanguage, setSpeakingLanguage] = useState('English');
  const [subject, setSubject] = useState('');
  const [prompt, setPrompt] = useState('');
  const [level, setLevel] = useState<CEFRLevel>('A1');
  const [totalQuestions, setTotalQuestions] = useState(20);
  const [defaultViewCount, setDefaultViewCount] = useState(10);
  const [vocabularyText, setVocabularyText] = useState('');
  const [includeExceptions, setIncludeExceptions] = useState(false);
  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>([]);
  const [aiProvider, setAiProvider] = useState<AiProvider>('gemini');
  const [geminiModel, setGeminiModel] = useState<GeminiModelId>(GEMINI_MODELS[0].id);
  const [openrouterModel, setOpenrouterModel] = useState('google/gemini-2.5-flash-lite');
  const [generationMode, setGenerationMode] = useState<GenerationMode>('instant');
  const [shareStudentName, setShareStudentName] = useState('');

  // Preview toggles so users can test the interlinear experience right away
  const [previewTranscription, setPreviewTranscription] = useState(true);
  const [previewTranslation, setPreviewTranslation] = useState(true);
  const [previewAnswerTranscription, setPreviewAnswerTranscription] = useState(true);
  const [previewNikud, setPreviewNikud] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [generatedTest, setGeneratedTest] = useState<GrammarTest | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionCreatedTests, setSessionCreatedTests] = useState<TestSummary[]>([]);
  const [batchJobs, setBatchJobs] = useState<BatchJobRecord[]>(initialBatchJobs);
  const [pollingJobId, setPollingJobId] = useState<string | null>(null);

  const origin = useSyncExternalStore(emptySubscribe, getClientOrigin, getServerOrigin);
  const localSummariesRaw = useSyncExternalStore(
    emptySubscribe,
    getClientSummariesRaw,
    getServerSummariesRaw
  );

  const savedTests = useMemo(() => {
    let local: TestSummary[] = [];
    try {
      const parsed = JSON.parse(localSummariesRaw);
      if (Array.isArray(parsed)) local = parsed as TestSummary[];
    } catch {
      local = getLocalTestSummaries();
    }
    const byId = new Map<string, TestSummary>();
    for (const item of [...initialServerTests, ...local, ...sessionCreatedTests]) {
      byId.set(item.id, item);
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [initialServerTests, localSummariesRaw, sessionCreatedTests]);

  const registerCompletedTest = useCallback((created: GrammarTest) => {
    saveLocalTest(created);
    setGeneratedTest(created);
    setSessionCreatedTests((prev) => {
      const nextSummary: TestSummary = {
        id: created.id,
        title: created.title,
        subject: created.subject,
        learningLanguage: created.learningLanguage,
        speakingLanguage: created.speakingLanguage,
        level: created.level,
        totalQuestions: created.totalQuestions,
        defaultViewCount: created.defaultViewCount,
        includeExceptions: created.includeExceptions,
        createdAt: created.createdAt,
      };
      return [nextSummary, ...prev.filter((item) => item.id !== created.id)];
    });
  }, []);

  const pollBatchJob = useCallback(
    async (jobId: string, manual = false) => {
      if (manual) setPollingJobId(jobId);
      try {
        const res = await fetch(`/api/batch-jobs/${jobId}`);
        const { data } = await safeParseJson<{
          batchJob?: BatchJobRecord;
          test?: GrammarTest | null;
          error?: string;
        }>(res);
        if (!data) return;
        if (data.batchJob) {
          const updatedJob = data.batchJob;
          setBatchJobs((prev) =>
            prev.map((j) => (j.id === updatedJob.id ? updatedJob : j))
          );
        }
        if (data.test) {
          registerCompletedTest(data.test);
        }
      } catch {
        // Keep current status on transient network hiccup
      } finally {
        if (manual) setPollingJobId(null);
      }
    },
    [registerCompletedTest]
  );

  const cancelBatchJob = useCallback(async (jobId: string) => {
    setPollingJobId(jobId);
    try {
      const res = await fetch(`/api/batch-jobs/${jobId}`, { method: 'DELETE' });
      const { data } = await safeParseJson<{ batchJob?: BatchJobRecord }>(res);
      if (data?.batchJob) {
        const updated = data.batchJob;
        setBatchJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      }
    } finally {
      setPollingJobId(null);
    }
  }, []);

  const activeBatchIdsKey = batchJobs
    .filter((j) => ACTIVE_BATCH_STATES.has(j.state) && !j.testId)
    .map((j) => j.id)
    .join(',');

  useEffect(() => {
    if (!activeBatchIdsKey) return;
    const ids = activeBatchIdsKey.split(',').filter(Boolean);
    const interval = setInterval(() => {
      for (const id of ids) {
        void pollBatchJob(id, false);
      }
    }, 6000);
    return () => clearInterval(interval);
  }, [activeBatchIdsKey, pollBatchJob]);

  const parsedVocabCount = useMemo(() => {
    return vocabularyText
      .split(/[,;\n]+/)
      .map((w) => w.trim())
      .filter(Boolean).length;
  }, [vocabularyText]);

  const selectedGrammarRules = useMemo(() => {
    const pathMap = flattenLeafPaths(getGrammarTreeForLanguage(learningLanguage));
    return selectedRuleIds
      .map((id) => pathMap.get(id)?.pathLabel)
      .filter((label): label is string => Boolean(label));
  }, [learningLanguage, selectedRuleIds]);

  const handleLearningLanguageChange = (nextLang: string) => {
    if (nextLang.trim().toLowerCase() !== learningLanguage.trim().toLowerCase()) {
      setSelectedRuleIds([]);
    }
    setLearningLanguage(nextLang);
  };

  const handleTotalQuestionsChange = (nextTotal: number) => {
    if (!Number.isFinite(nextTotal)) return;
    const clamped = Math.max(3, Math.min(200, Math.round(nextTotal)));
    setTotalQuestions(clamped);
    if (defaultViewCount > clamped) {
      setDefaultViewCount(clamped);
    }
  };

  const handleDefaultViewChange = (nextView: number) => {
    if (!Number.isFinite(nextView)) return;
    const clamped = Math.max(1, Math.min(totalQuestions, Math.round(nextView)));
    setDefaultViewCount(clamped);
  };

  const swapLanguages = () => {
    setLearningLanguage(speakingLanguage);
    setSpeakingLanguage(learningLanguage);
    setSelectedRuleIds([]);
  };

  const applyPreset = (presetIndex: number) => {
    const p = EXAMPLE_PRESETS[presetIndex];
    if (!p) return;
    setLearningLanguage(p.learningLanguage);
    setSpeakingLanguage(p.speakingLanguage);
    setSubject(p.subject);
    setPrompt(p.prompt);
    setLevel(p.level);
    setVocabularyText(p.vocabularyText);
    setIncludeExceptions(p.includeExceptions);
    setTotalQuestions(p.totalQuestions);
    setDefaultViewCount(p.defaultViewCount);
    setSelectedRuleIds(
      presetIndex === 0
        ? [
            'he_paal_pres_masc_sg',
            'he_paal_pres_fem_sg',
            'he_paal_pres_masc_pl',
            'he_paal_pres_fem_pl',
          ]
        : []
    );
    setErrorMessage(null);
  };

  const buildTestPath = (testId: string, student?: string) => {
    const clean = sanitizeStudentName(student);
    return clean ? `/test/${testId}?st=${encodeURIComponent(clean)}` : `/test/${testId}`;
  };

  const copyShareUrl = async (testId: string, student?: string) => {
    const fullUrl = `${origin || window.location.origin}${buildTestPath(testId, student)}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(testId);
      setTimeout(() => setCopiedId((prev) => (prev === testId ? null : prev)), 2200);
    } catch {
      // Fallback selection copy
      const input = document.createElement('input');
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedId(testId);
      setTimeout(() => setCopiedId((prev) => (prev === testId ? null : prev)), 2200);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFallbackNotice(null);

    if (!subject.trim() && !prompt.trim() && selectedGrammarRules.length === 0) {
      setErrorMessage(
        'Select at least one grammar rule from the tree or enter a subject / prompt.'
      );
      return;
    }

    if (aiProvider === 'openrouter' && !openrouterModel.trim()) {
      setErrorMessage('Enter an OpenRouter model string (e.g. google/gemini-2.5-flash-lite).');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/generate-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          prompt: prompt.trim(),
          learningLanguage: learningLanguage.trim(),
          speakingLanguage: speakingLanguage.trim(),
          level,
          totalQuestions,
          defaultViewCount,
          vocabularyText,
          includeExceptions,
          selectedGrammarRules,
          aiProvider,
          geminiModel,
          openrouterModel: openrouterModel.trim(),
          generationMode,
        }),
      });

      const { data: payload, fallbackError } = await safeParseJson<{
        mode?: GenerationMode;
        test?: GrammarTest;
        batchJob?: BatchJobRecord;
        fallbackNotice?: string;
        error?: string;
      }>(response);

      if (!payload) {
        throw new Error(fallbackError || 'Could not generate grammar test.');
      }

      if (!response.ok) {
        throw new Error(payload.error || 'Could not generate grammar test.');
      }

      if (payload.mode === 'batch' && payload.batchJob) {
        const queued = payload.batchJob;
        setBatchJobs((prev) => [queued, ...prev.filter((j) => j.id !== queued.id)]);
        return;
      }

      if (!payload.test) {
        throw new Error(payload.error || 'Could not generate grammar test.');
      }

      if (payload.fallbackNotice) {
        setFallbackNotice(payload.fallbackNotice);
        setGenerationMode('instant');
      }

      registerCompletedTest(payload.test);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong generating your test.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const generatedShareUrl = generatedTest
    ? `${origin}${buildTestPath(generatedTest.id, shareStudentName)}`
    : '';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Hero Section */}
      <section className="max-w-3xl">
        <p className="text-sm font-medium text-sky-700 dark:text-sky-400">
          Grammar Assessment Builder
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl dark:text-slate-50">
          Generate custom grammar tests with interlinear glosses
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
          Specify any grammar rule, vocabulary list, and CEFR level. Build a randomized question
          bank with word-by-word transcriptions, translations, confusing distractors, and a
          shareable link ready for students.
        </p>

        {/* Quick Preset Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Load example:
          </span>
          {EXAMPLE_PRESETS.map((preset, index) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(index)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-sky-600 dark:hover:text-sky-300"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Main Two-Zone Generator Studio */}
      <section
        id="generator"
        className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start"
      >
        {/* Left Zone: Configuration Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div className="border-b border-slate-100 pb-5 dark:border-slate-800">
            <h2 className="font-display text-xl font-semibold text-slate-950 dark:text-slate-50">
              Test Configuration
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Transcriptions and explanations are written in the speaking (native) language.
            </p>
          </div>

          <div className="mt-6 space-y-6">
            {/* Language Pair Row */}
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <LanguageCombobox
                label="Learning Language"
                helperText="Tested"
                value={learningLanguage}
                onChange={handleLearningLanguageChange}
                placeholder="e.g. Hebrew, Spanish..."
              />

              <button
                type="button"
                onClick={swapLanguages}
                aria-label="Swap learning and speaking languages"
                className="flex h-11 w-11 items-center justify-center self-end rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <LanguageCombobox
                label="Speaking Language"
                helperText="Native"
                value={speakingLanguage}
                onChange={setSpeakingLanguage}
                placeholder="e.g. English, Russian..."
              />
            </div>

            {/* Hierarchical Language Grammar Tree */}
            <GrammarTreeSelector
              learningLanguage={learningLanguage}
              selectedLeafIds={selectedRuleIds}
              onChangeSelectedLeafIds={setSelectedRuleIds}
            />

            {/* Subject & Prompt */}
            <div className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="grammar-subject"
                    className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Grammar Subject
                  </label>
                  {selectedGrammarRules.length > 0 && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Optional when tree rules are selected
                    </span>
                  )}
                </div>
                <input
                  id="grammar-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Present tense Binyan Pa'al"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="grammar-prompt"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Instructions &amp; Focus Prompt
                </label>
                <textarea
                  id="grammar-prompt"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe what grammar patterns, tenses, or tricky contrasts the test should teach..."
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
                />
              </div>
            </div>

            {/* CEFR Level + Exceptions Flag */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Language Level
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {CEFR_LEVELS.find((l) => l.value === level)?.description}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="CEFR Language Level"
                  className="grid grid-cols-6 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
                >
                  {CEFR_LEVELS.map((item) => {
                    const active = level === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setLevel(item.value)}
                        className={`h-9 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-950 dark:text-sky-400'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Grammar Exceptions
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeExceptions}
                  onClick={() => setIncludeExceptions((prev) => !prev)}
                  className="flex h-11 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 text-left transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-slate-600"
                >
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Include irregulars &amp; exceptions
                  </span>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      includeExceptions
                        ? 'bg-sky-600 dark:bg-sky-500'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                        includeExceptions ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {/* Question Bank Size & Default Questions to View */}
            <div className="grid grid-cols-1 gap-6 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="total-questions"
                    className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Total Questions in Bank
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={200}
                    value={totalQuestions}
                    onChange={(e) => handleTotalQuestionsChange(Number(e.target.value))}
                    aria-label="Total questions in bank"
                    className="h-7 w-16 rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-sm font-semibold tabular-nums text-sky-700 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                  />
                </div>
                <input
                  id="total-questions"
                  type="range"
                  min={3}
                  max={200}
                  step={1}
                  value={totalQuestions}
                  onChange={(e) => handleTotalQuestionsChange(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-sky-600 dark:accent-sky-400"
                />
                <div className="flex justify-between font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                  <span>3</span>
                  <span>50</span>
                  <span>100</span>
                  <span>200 max</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="default-view-count"
                    className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Default Questions per Test
                  </label>
                  <div className="flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                    <input
                      type="number"
                      min={1}
                      max={totalQuestions}
                      value={defaultViewCount}
                      onChange={(e) => handleDefaultViewChange(Number(e.target.value))}
                      aria-label="Default questions per test"
                      className="h-7 w-16 rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-sm font-semibold tabular-nums text-sky-700 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                    />
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                      / {totalQuestions}
                    </span>
                  </div>
                </div>
                <input
                  id="default-view-count"
                  type="range"
                  min={1}
                  max={totalQuestions}
                  step={1}
                  value={defaultViewCount}
                  onChange={(e) => handleDefaultViewChange(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-sky-600 dark:accent-sky-400"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Randomly draws {defaultViewCount} of {totalQuestions} each session (adjustable up
                  to {totalQuestions}).
                </p>
              </div>
            </div>

            {/* Comma-Separated Target Vocabulary Box */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="vocab-list"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Vocabulary Bank (comma-separated, optional)
                </label>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {parsedVocabCount === 0
                    ? 'Auto vocabulary'
                    : `${parsedVocabCount} ${parsedVocabCount === 1 ? 'word' : 'words'}`}
                </span>
              </div>
              <textarea
                id="vocab-list"
                rows={2}
                value={vocabularyText}
                onChange={(e) => setVocabularyText(e.target.value)}
                placeholder="e.g. לכתוב, לאכול, לשתות, ספר, מים, בוקר"
                className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sentences and target answers will draw as much as possible from these words.
              </p>
            </div>

            {/* AI Provider, Mode & Model Selector */}
            <div className="space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    AI Provider
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Use Google Gemini directly or route through OpenRouter with any model string.
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start sm:self-auto dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setAiProvider('gemini')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      aiProvider === 'gemini'
                        ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-950 dark:text-sky-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    Google Gemini
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiProvider('openrouter')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      aiProvider === 'openrouter'
                        ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-950 dark:text-sky-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    OpenRouter
                  </button>
                </div>
              </div>

              {aiProvider === 'gemini' ? (
                <>
                  <div className="flex flex-col gap-2 border-t border-slate-200/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                    <div>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        Google Gemini API Mode
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Instant works with free &amp; billed keys. Batch API offers 50% lower cost
                        on billed keys (auto-falls back to Instant if unavailable).
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start sm:self-auto dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setGenerationMode('instant')}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          generationMode === 'instant'
                            ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-950 dark:text-sky-400'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        Instant
                      </button>
                      <button
                        type="button"
                        onClick={() => setGenerationMode('batch')}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          generationMode === 'batch'
                            ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-950 dark:text-sky-400'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        Batch API
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 border-t border-slate-200/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                    <div>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        Gemini Flash Model
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Direct Google AI API via server GEMINI_API_KEY
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start sm:self-auto dark:bg-slate-800">
                      {GEMINI_MODELS.map((m) => {
                        const active = geminiModel === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setGeminiModel(m.id)}
                            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-950 dark:text-white'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3 border-t border-slate-200/70 pt-3.5 dark:border-slate-800">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="openrouter-model"
                        className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                      >
                        OpenRouter Model String
                      </label>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Uses server OPENROUTER_API_KEY
                      </span>
                    </div>
                    <input
                      id="openrouter-model"
                      type="text"
                      value={openrouterModel}
                      onChange={(e) => setOpenrouterModel(e.target.value)}
                      placeholder="e.g. google/gemini-2.5-flash-lite"
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Quick fill:</span>
                    {[
                      'google/gemini-2.5-flash-lite',
                      'google/gemini-2.5-flash',
                      'openai/gpt-4o-mini',
                      'anthropic/claude-3.5-haiku',
                    ].map((presetModel) => (
                      <button
                        key={presetModel}
                        type="button"
                        onClick={() => setOpenrouterModel(presetModel)}
                        className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap ${
                          openrouterModel === presetModel
                            ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-sky-600'
                        }`}
                      >
                        {presetModel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Batch-to-Instant Auto Fallback Notice */}
            {fallbackNotice && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{fallbackNotice}</span>
              </div>
            )}

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Submit CTA */}
            <button
              type="submit"
              disabled={isGenerating}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>
                    {aiProvider === 'openrouter'
                      ? `Generating ${totalQuestions} questions via OpenRouter...`
                      : generationMode === 'batch'
                        ? `Submitting ${totalQuestions}-question batch job to Gemini...`
                        : `Generating ${totalQuestions} questions with interlinear glosses...`}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {aiProvider === 'openrouter'
                      ? 'Generate Test with OpenRouter'
                      : generationMode === 'batch'
                        ? 'Submit Gemini Batch Job'
                        : 'Generate Shareable Grammar Test'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Zone: Batch Queue + Generated Link Result OR Live Interlinear Blueprint Preview */}
        <div className="space-y-6 lg:col-span-5">
          {batchJobs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-950 dark:text-slate-50">
                    Gemini Batch Queue
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Auto-checks every 6s and creates your shareable link once complete.
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {batchJobs.length}
                </span>
              </div>

              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {batchJobs.slice(0, 5).map((job) => {
                  const isActive = ACTIVE_BATCH_STATES.has(job.state) && !job.testId;
                  const isBusy = pollingJobId === job.id;
                  return (
                    <div key={job.id} className="py-3 first:pt-1 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {job.subject}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>{job.learningLanguage}</span>
                            <span aria-hidden="true">·</span>
                            <span>{job.level}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{job.totalQuestions} Qs</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                job.testId
                                  ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                  : isActive
                                    ? 'font-medium text-sky-700 dark:text-sky-400'
                                    : 'font-medium text-red-600 dark:text-red-400'
                              }
                            >
                              {formatBatchState(job.state)}
                            </span>
                          </div>
                          {job.error && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                              {job.error}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {job.testId ? (
                            <Link
                              href={`/test/${job.testId}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                            >
                              <span>Open</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          ) : isActive ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void pollBatchJob(job.id, true)}
                                aria-label="Check batch job status"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <RefreshCw
                                  className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void cancelBatchJob(job.id)}
                                aria-label="Cancel batch job"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            {generatedTest ? (
              <motion.div
                key={`ready-${generatedTest.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-7 dark:border-emerald-800/70 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Test Ready to Share</span>
                </div>

                <h3 className="mt-2 font-display text-2xl font-bold text-slate-950 dark:text-slate-50">
                  {generatedTest.title}
                </h3>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {generatedTest.learningLanguage} ({generatedTest.speakingLanguage} gloss)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Level {generatedTest.level}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {generatedTest.defaultViewCount} of {generatedTest.totalQuestions} questions per
                    run
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{generatedTest.includeExceptions ? 'Exceptions on' : 'Regular rules'}</span>
                </div>

                {/* Optional Student Tag (?st=) + Shareable URL Box */}
                <div className="mt-5 space-y-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="share-student-input"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Student Name (optional — appends ?st= for per-student progress)
                    </label>
                    <input
                      id="share-student-input"
                      type="text"
                      value={shareStudentName}
                      onChange={(e) => setShareStudentName(e.target.value)}
                      placeholder="e.g. omri"
                      maxLength={40}
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="share-url-input"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Shareable Student Link
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        id="share-url-input"
                        type="text"
                        readOnly
                        value={generatedShareUrl}
                        onFocus={(e) => e.target.select()}
                        className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => copyShareUrl(generatedTest.id, shareStudentName)}
                        className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        {copiedId === generatedTest.id ? (
                          <>
                            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  <Link
                    href={buildTestPath(generatedTest.id, shareStudentName)}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                  >
                    <span>Start Test Now</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setGeneratedTest(null)}
                    className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Preview Format
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="blueprint-preview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-slate-50">
                      Interlinear Test Format
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Interactive preview of how learners experience each question
                    </p>
                  </div>
                </div>

                {/* Live Gloss Toggle Controls */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewTranscription((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      previewTranscription
                        ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {previewTranscription ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Word Transcriptions</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewTranslation((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      previewTranslation
                        ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {previewTranslation ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Word Translations</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewAnswerTranscription((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      previewAnswerTranscription
                        ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {previewAnswerTranscription ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Answer Transcriptions</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={previewNikud}
                    onClick={() => setPreviewNikud((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      previewNikud
                        ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {previewNikud ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Nikud</span>
                  </button>
                </div>

                {/* Interlinear Sample Sentence */}
                <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50 px-5 py-6 dark:border-slate-800 dark:bg-slate-950/70">
                  <div
                    dir="rtl"
                    className="flex flex-wrap items-end justify-center gap-x-4 gap-y-5"
                  >
                    {PREVIEW_TOKENS.map((tok, i) =>
                      tok.isBlank ? (
                        <div key={i} className="flex flex-col items-center text-center">
                          {tok.translation && (
                            <span
                              dir="ltr"
                              className="text-[11px] font-semibold leading-tight text-sky-700 dark:text-sky-400"
                            >
                              {tok.translation}
                            </span>
                          )}
                          <span className="mt-1 min-w-[4.5rem] border-b-2 border-dashed border-sky-500 pb-1 text-center font-mono text-sm font-semibold text-sky-600 dark:border-sky-400 dark:text-sky-400">
                            ?
                          </span>
                        </div>
                      ) : (
                        <div key={i} className="flex flex-col items-center text-center">
                          {previewTranscription && (
                            <span className="font-mono text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                              {tok.transcription}
                            </span>
                          )}
                          {previewTranslation && (
                            <span className="mt-0.5 text-[11px] font-medium leading-tight text-sky-700 dark:text-sky-400">
                              {tok.translation}
                            </span>
                          )}
                          <span className="mt-1 text-2xl font-semibold leading-none text-slate-900 dark:text-slate-50">
                            {previewNikud ? tok.word : stripHebrewNikud(tok.word)}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>

                {/* Sample Options Without Translation */}
                <div className="mt-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Answers never reveal translations; only optional phonetic transcription.
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5" dir="rtl">
                    {PREVIEW_OPTIONS.map((opt) => (
                      <div
                        key={opt.id}
                        className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-3 text-center dark:border-slate-800 dark:bg-slate-950"
                      >
                        <span className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                          {previewNikud ? opt.text : stripHebrewNikud(opt.text)}
                        </span>
                        {previewAnswerTranscription && (
                          <span
                            dir="ltr"
                            className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400"
                          >
                            {opt.transcription}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Summary of Active Settings */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/90">
            <h3 className="font-display text-base font-semibold text-slate-950 dark:text-slate-50">
              Current Generation Blueprint
            </h3>
            <dl className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Language Direction</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {learningLanguage} for {speakingLanguage} speakers
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Difficulty &amp; Scope</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  CEFR {level} · {includeExceptions ? 'With exceptions' : 'Regular patterns'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Random Sampling</dt>
                <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {defaultViewCount} drawn from {totalQuestions}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Grammar Tree Rules</dt>
                <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedGrammarRules.length > 0
                    ? `${selectedGrammarRules.length} ${selectedGrammarRules.length === 1 ? 'rule' : 'rules'} selected`
                    : 'Free-text subject'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Target Vocabulary</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {parsedVocabCount > 0 ? `${parsedVocabCount} custom words` : 'Automatic'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Saved / Generated Tests Section */}
      <section id="saved-tests" className="mt-16 border-t border-slate-200 pt-12 dark:border-slate-800">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-slate-50">
              Generated Tests Library
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Reopen any generated grammar test or copy its shareable URL for distribution.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {savedTests.length} {savedTests.length === 1 ? 'test' : 'tests'}
          </span>
        </div>

        {savedTests.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No tests generated yet.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure a grammar subject above and click Generate to create your first shareable
              test.
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {savedTests.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/test/${t.id}`}
                      className="font-display text-base font-semibold text-slate-950 hover:text-sky-700 dark:text-slate-50 dark:hover:text-sky-400"
                    >
                      {t.title}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {t.learningLanguage} → {t.speakingLanguage}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Level {t.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t.defaultViewCount} / {t.totalQuestions} questions
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.includeExceptions ? 'Exceptions included' : 'Regular rules'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyShareUrl(t.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {copiedId === t.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                    <Link
                      href={`/test/${t.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                    >
                      <span>Open Test</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        className="mt-16 border-t border-slate-200 pt-12 pb-6 dark:border-slate-800"
      >
        <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-slate-50">
          Designed for Active Grammar Mastery
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              01. Randomized Question Banks
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Generate up to 40 sentences per topic and serve a fresh random subset on every run.
              Students can also adjust their session length up to the full bank size.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              02. Toggleable Interlinear Gloss
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Every sentence word displays phonetic transcription in the speaking language alongside
              its word-level translation. Hide either layer anytime as reading fluency grows.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              03. Immediate Teaching Feedback
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Confusing distractors test real grammatical discrimination. Wrong choices reveal the
              correct answer with a concise rule explanation, while past scores track progress over
              time.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
