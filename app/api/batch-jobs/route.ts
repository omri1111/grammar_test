import { NextResponse } from 'next/server';
import { listBatchJobsFromDisk } from '@/lib/storage';

export async function GET() {
  try {
    const batchJobs = await listBatchJobsFromDisk();
    return NextResponse.json({ batchJobs });
  } catch (err) {
    console.error('Failed to list batch jobs:', err);
    return NextResponse.json({ batchJobs: [] });
  }
}
