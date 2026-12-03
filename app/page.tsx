import { SiteHeader } from '@/components/site-header';
import { TestGenerator } from '@/components/test-generator';
import { listBatchJobsFromDisk, listTestSummariesFromDisk } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [serverTests, serverBatchJobs] = await Promise.all([
    listTestSummariesFromDisk(),
    listBatchJobsFromDisk(),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader activePage="home" />
      <main className="flex-1">
        <TestGenerator
          initialServerTests={serverTests}
          initialBatchJobs={serverBatchJobs}
        />
      </main>
      <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-[#0B1120]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400">
          <span>GrammaLab · Interactive Grammar Test Generator</span>
          <span>Powered by Google Gemini API</span>
        </div>
      </footer>
    </div>
  );
}
