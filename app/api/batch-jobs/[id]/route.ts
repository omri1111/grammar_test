import { NextRequest, NextResponse } from 'next/server';
import { cancelGrammarTestBatch, pollGrammarTestBatch } from '@/lib/ai-generator';
import { getBatchJobFromDisk, getTestFromDisk, isValidResourceId } from '@/lib/storage';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidResourceId(id)) {
    return NextResponse.json({ error: 'Invalid batch job ID.' }, { status: 400 });
  }

  const record = await getBatchJobFromDisk(id);
  if (!record) {
    return NextResponse.json({ error: 'Batch job not found.' }, { status: 404 });
  }

  // If already materialized, return the completed record and test immediately
  if (record.testId) {
    const existingTest = await getTestFromDisk(record.testId);
    return NextResponse.json({ batchJob: record, test: existingTest });
  }

  try {
    const result = await pollGrammarTestBatch(record);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to poll Gemini Batch API job.';
    console.error('Error polling batch job:', err);
    return NextResponse.json({ error: message, batchJob: record }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidResourceId(id)) {
    return NextResponse.json({ error: 'Invalid batch job ID.' }, { status: 400 });
  }

  const record = await getBatchJobFromDisk(id);
  if (!record) {
    return NextResponse.json({ error: 'Batch job not found.' }, { status: 404 });
  }

  try {
    const cancelled = await cancelGrammarTestBatch(record);
    return NextResponse.json({ batchJob: cancelled });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to cancel batch job.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
