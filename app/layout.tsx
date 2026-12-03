import type { Metadata } from 'next';
import { Bricolage_Grotesque, Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-bricolage',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const ibmMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GrammaLab — Interactive Grammar Test Generator',
  description:
    'Generate custom language grammar tests with interlinear transcriptions, word-by-word translations, confusing distractors, shareable URLs, and progress tracking.',
  openGraph: {
    title: 'GrammaLab — Interactive Grammar Test Generator',
    description:
      'Generate custom language grammar tests with interlinear transcriptions, word-by-word translations, confusing distractors, shareable URLs, and progress tracking.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GrammaLab — Interactive Grammar Test Generator',
    description:
      'Generate custom language grammar tests with interlinear transcriptions, word-by-word translations, shareable URLs, and progress tracking.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jakarta.variable} ${ibmMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors duration-200 dark:bg-[#0B1120] dark:text-slate-100"
        suppressHydrationWarning
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
