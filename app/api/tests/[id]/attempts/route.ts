import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getAttemptsForTestFromDisk,
  getTestFromDisk,
  isValidResourceId,
  saveAttemptToDisk,
} from '@/lib/storage';
import { normalizeStudentKey, sanitizeStudentName } from '@/lib/student';
import { TestAttempt } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidResourceId(id)) {
    return NextResponse.json({ error: 'Invalid test ID.' }, { status: 400 });
  }
  const stParam = req.nextUrl.searchParams.get('st');
  const studentKey = normalizeStudentKey(stParam);
  const attempts = await getAttemptsForTestFromDisk(id, studentKey);
  return NextResponse.json({ attempts });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidResourceId(id)) {
    return NextResponse.json({ error: 'Invalid test ID.' }, { status: 400 });
  }

  try {
    const body = (await req.json()) as Partial<TestAttempt>;
    const totalAnswered = Number(body.totalAnswered ?? 0);
    const correctCount = Number(body.correctCount ?? 0);
    const durationSeconds = Math.max(0, Math.round(Number(body.durationSeconds ?? 0)));

    if (!Number.isFinite(totalAnswered) || totalAnswered < 1 || totalAnswered > 200) {
      return NextResponse.json({ error: 'Invalid totalAnswered count.' }, { status: 400 });
    }
    if (!Number.isFinite(correctCount) || correctCount < 0 || correctCount > totalAnswered) {
      return NextResponse.json({ error: 'Invalid correctCount.' }, { status: 400 });
    }

    const rawStudent =
      typeof body.studentName === 'string' && body.studentName.trim()
        ? body.studentName
        : req.nextUrl.searchParams.get('st');
    const studentName = sanitizeStudentName(rawStudent);
    const studentKey = normalizeStudentKey(studentName);

    const existingTest = await getTestFromDisk(id);
    const scorePercent = Math.round((correctCount / totalAnswered) * 100);
    const attemptId =
      body.id && isValidResourceId(String(body.id))
        ? String(body.id)
        : `att_${crypto.randomBytes(5).toString('hex')}`;

    const attempt: TestAttempt = {
      id: attemptId,
      testId: id,
      testTitle: existingTest?.title || String(body.testTitle ?? 'Grammar Test').slice(0, 140),
      studentName: studentName || undefined,
      studentKey: studentKey || undefined,
      completedAt: new Date().toISOString(),
      totalAnswered,
      correctCount,
      scorePercent,
      durationSeconds,
      details: Array.isArray(body.details) ? body.details.slice(0, 200) : undefined,
    };

    await saveAttemptToDisk(attempt);
    const attempts = await getAttemptsForTestFromDisk(id, studentKey);
    return NextResponse.json({ attempt, attempts });
  } catch (err) {
    console.error('Failed to save test attempt:', err);
    return NextResponse.json({ error: 'Failed to save attempt.' }, { status: 500 });
  }
}
