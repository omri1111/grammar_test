import { NextRequest, NextResponse } from 'next/server';
import {
  getAttemptsForTestFromDisk,
  getTestFromDisk,
  isValidResourceId,
} from '@/lib/storage';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidResourceId(id)) {
    return NextResponse.json({ error: 'Invalid test ID.' }, { status: 400 });
  }

  const test = await getTestFromDisk(id);
  if (!test) {
    return NextResponse.json({ error: 'Test not found.' }, { status: 404 });
  }

  const attempts = await getAttemptsForTestFromDisk(id);
  return NextResponse.json({ test, attempts });
}
