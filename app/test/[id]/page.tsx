import { SiteHeader } from '@/components/site-header';
import { TestRunner } from '@/components/test-runner';
import { getAttemptsForTestFromDisk, getTestFromDisk } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export default async function SharedTestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [test, attempts] = await Promise.all([
    getTestFromDisk(id),
    getAttemptsForTestFromDisk(id),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader activePage="test" />
      <main className="flex-1">
        <TestRunner testId={id} initialTest={test} initialAttempts={attempts} />
      </main>
    </div>
  );
}
