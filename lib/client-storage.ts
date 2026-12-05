'use client';

import { GrammarTest, TestAttempt, TestSummary } from './types';

const SAVED_TESTS_KEY = 'grammalab_saved_tests_v1';
const ATTEMPTS_PREFIX = 'grammalab_attempts_v1_';
const ALL_ATTEMPTS_KEY = 'grammalab_all_attempts_v1';

export function getLocalTest(id: string): GrammarTest | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`grammalab_test_${id}`);
    return raw ? (JSON.parse(raw) as GrammarTest) : null;
  } catch {
    return null;
  }
}

export function saveLocalTest(test: GrammarTest): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`grammalab_test_${test.id}`, JSON.stringify(test));
    const existing = getLocalTestSummaries();
    const summary: TestSummary = {
      id: test.id,
      title: test.title,
      subject: test.subject,
      learningLanguage: test.learningLanguage,
      speakingLanguage: test.speakingLanguage,
      level: test.level,
      totalQuestions: test.totalQuestions,
      defaultViewCount: test.defaultViewCount,
      includeExceptions: test.includeExceptions,
      createdAt: test.createdAt,
    };
    const next = [summary, ...existing.filter((item) => item.id !== test.id)].slice(0, 40);
    window.localStorage.setItem(SAVED_TESTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export function getLocalTestSummaries(): TestSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_TESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TestSummary[]) : [];
  } catch {
    return [];
  }
}

function buildAttemptsStorageKey(testId: string, studentKey?: string): string {
  const normalized = (studentKey ?? '').trim();
  return normalized ? `${ATTEMPTS_PREFIX}${testId}__st_${normalized}` : `${ATTEMPTS_PREFIX}${testId}`;
}

export function saveLocalAttempt(attempt: TestAttempt): TestAttempt[] {
  if (typeof window === 'undefined') return [attempt];
  try {
    const storageKey = buildAttemptsStorageKey(attempt.testId, attempt.studentKey);
    const existing = getLocalAttemptsForTest(attempt.testId, attempt.studentKey);
    const next = [attempt, ...existing.filter((a) => a.id !== attempt.id)].slice(0, 50);
    window.localStorage.setItem(storageKey, JSON.stringify(next));

    const allExisting = getAllLocalAttempts();
    const allNext = [attempt, ...allExisting.filter((a) => a.id !== attempt.id)].slice(0, 100);
    window.localStorage.setItem(ALL_ATTEMPTS_KEY, JSON.stringify(allNext));
    return next;
  } catch {
    return [attempt];
  }
}

export function getLocalAttemptsForTest(testId: string, studentKey?: string): TestAttempt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(buildAttemptsStorageKey(testId, studentKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TestAttempt[]) : [];
  } catch {
    return [];
  }
}

export function getAllLocalAttempts(): TestAttempt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ALL_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TestAttempt[]) : [];
  } catch {
    return [];
  }
}

export function mergeAttempts(serverAttempts: TestAttempt[], localAttempts: TestAttempt[]): TestAttempt[] {
  const byId = new Map<string, TestAttempt>();
  for (const item of [...serverAttempts, ...localAttempts]) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
}
