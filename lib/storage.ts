import fs from 'node:fs/promises';
import path from 'node:path';
import { BatchJobRecord, GrammarTest, TestAttempt, TestSummary } from './types';

const DATA_ROOT = path.join(process.cwd(), '.data');
const TESTS_DIR = path.join(DATA_ROOT, 'tests');
const ATTEMPTS_DIR = path.join(DATA_ROOT, 'attempts');
const BATCH_JOBS_DIR = path.join(DATA_ROOT, 'batch-jobs');

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function isValidResourceId(id: string): boolean {
  return VALID_ID_REGEX.test(id);
}

async function ensureDirs() {
  await fs.mkdir(TESTS_DIR, { recursive: true });
  await fs.mkdir(ATTEMPTS_DIR, { recursive: true });
  await fs.mkdir(BATCH_JOBS_DIR, { recursive: true });
}

function safeResolveInDir(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid resource path');
  }
  return resolvedTarget;
}

export async function saveTestToDisk(test: GrammarTest): Promise<void> {
  if (!isValidResourceId(test.id)) {
    throw new Error('Invalid test ID format');
  }
  await ensureDirs();
  const filePath = safeResolveInDir(TESTS_DIR, `${test.id}.json`);
  await fs.writeFile(filePath, JSON.stringify(test, null, 2), 'utf8');
}

export async function getTestFromDisk(id: string): Promise<GrammarTest | null> {
  if (!isValidResourceId(id)) {
    return null;
  }
  await ensureDirs();
  const filePath = safeResolveInDir(TESTS_DIR, `${id}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as GrammarTest;
  } catch {
    return null;
  }
}

export async function listTestSummariesFromDisk(): Promise<TestSummary[]> {
  await ensureDirs();
  try {
    const entries = await fs.readdir(TESTS_DIR);
    const summaries: TestSummary[] = [];
    for (const file of entries) {
      if (!file.endsWith('.json')) continue;
      try {
        const raw = await fs.readFile(safeResolveInDir(TESTS_DIR, file), 'utf8');
        const t = JSON.parse(raw) as GrammarTest;
        summaries.push({
          id: t.id,
          title: t.title,
          subject: t.subject,
          learningLanguage: t.learningLanguage,
          speakingLanguage: t.speakingLanguage,
          level: t.level,
          totalQuestions: t.totalQuestions,
          defaultViewCount: t.defaultViewCount,
          includeExceptions: t.includeExceptions,
          createdAt: t.createdAt,
        });
      } catch {
        // Ignore malformed files
      }
    }
    return summaries.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return [];
  }
}

async function readAllAttemptsForTestRaw(testId: string): Promise<TestAttempt[]> {
  if (!isValidResourceId(testId)) {
    return [];
  }
  await ensureDirs();
  const filePath = safeResolveInDir(ATTEMPTS_DIR, `${testId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as TestAttempt[];
    return Array.isArray(parsed)
      ? parsed.sort(
          (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
        )
      : [];
  } catch {
    return [];
  }
}

export async function saveAttemptToDisk(attempt: TestAttempt): Promise<void> {
  if (!isValidResourceId(attempt.testId) || !isValidResourceId(attempt.id)) {
    throw new Error('Invalid attempt or test ID');
  }
  await ensureDirs();
  const filePath = safeResolveInDir(ATTEMPTS_DIR, `${attempt.testId}.json`);
  const existing = await readAllAttemptsForTestRaw(attempt.testId);
  const deduped = [attempt, ...existing.filter((item) => item.id !== attempt.id)].slice(0, 500);
  await fs.writeFile(filePath, JSON.stringify(deduped, null, 2), 'utf8');
}

export async function getAttemptsForTestFromDisk(
  testId: string,
  studentKey?: string
): Promise<TestAttempt[]> {
  const all = await readAllAttemptsForTestRaw(testId);
  const normalizedTarget = (studentKey ?? '').trim();
  if (normalizedTarget) {
    return all.filter((item) => (item.studentKey ?? '') === normalizedTarget);
  }
  return all.filter((item) => !item.studentKey);
}

export async function saveBatchJobToDisk(job: BatchJobRecord): Promise<void> {
  if (!isValidResourceId(job.id)) {
    throw new Error('Invalid batch job ID');
  }
  await ensureDirs();
  const filePath = safeResolveInDir(BATCH_JOBS_DIR, `${job.id}.json`);
  await fs.writeFile(filePath, JSON.stringify(job, null, 2), 'utf8');
}

export async function getBatchJobFromDisk(id: string): Promise<BatchJobRecord | null> {
  if (!isValidResourceId(id)) {
    return null;
  }
  await ensureDirs();
  const filePath = safeResolveInDir(BATCH_JOBS_DIR, `${id}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as BatchJobRecord;
  } catch {
    return null;
  }
}

export async function listBatchJobsFromDisk(): Promise<BatchJobRecord[]> {
  await ensureDirs();
  try {
    const entries = await fs.readdir(BATCH_JOBS_DIR);
    const jobs: BatchJobRecord[] = [];
    for (const file of entries) {
      if (!file.endsWith('.json')) continue;
      try {
        const raw = await fs.readFile(safeResolveInDir(BATCH_JOBS_DIR, file), 'utf8');
        jobs.push(JSON.parse(raw) as BatchJobRecord);
      } catch {
        // Ignore malformed files
      }
    }
    return jobs
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20);
  } catch {
    return [];
  }
}
