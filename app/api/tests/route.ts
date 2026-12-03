import { NextResponse } from 'next/server';
import { listTestSummariesFromDisk } from '@/lib/storage';

export async function GET() {
  try {
    const tests = await listTestSummariesFromDisk();
    return NextResponse.json({ tests });
  } catch (err) {
    console.error('Failed to list tests:', err);
    return NextResponse.json({ tests: [] });
  }
}
