import { SiteHeader } from '@/components/site-header';
import { TestRunner } from '@/components/test-runner';
import { getAttemptsForTestFromDisk, getTestFromDisk } from '@/lib/storage';
import { normalizeStudentKey, sanitizeStudentName } from '@/lib/student';

export const dynamic = 'force-dynamic';

export default async function SharedTestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ st?: string | string[] }>;
}) {
  const [{ id }, resolvedSearch] = await Promise.all([params, searchParams]);
  const rawSt = Array.isArray(resolvedSearch.st) ? resolvedSearch.st[0] : resolvedSearch.st;
  const initialStudentName = sanitizeStudentName(rawSt);
  const initialStudentKey = normalizeStudentKey(initialStudentName);

  const [test, attempts] = await Promise.all([
    getTestFromDisk(id),
    getAttemptsForTestFromDisk(id, initialStudentKey),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader activePage="test" />
      <main className="flex-1">
        <TestRunner
          testId={id}
          initialTest={test}
          initialAttempts={attempts}
          initialStudentName={initialStudentName}
        />
      </main>
    </div>
  );
}
