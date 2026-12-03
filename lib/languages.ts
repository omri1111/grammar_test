import { CEFRLevel, LanguageOption } from './types';

export const LANGUAGES: LanguageOption[] = [
  { name: 'Hebrew', nativeName: 'עברית', code: 'he', isRtl: true },
  { name: 'English', nativeName: 'English', code: 'en', isRtl: false },
  { name: 'Spanish', nativeName: 'Español', code: 'es', isRtl: false },
  { name: 'French', nativeName: 'Français', code: 'fr', isRtl: false },
  { name: 'German', nativeName: 'Deutsch', code: 'de', isRtl: false },
  { name: 'Arabic', nativeName: 'العربية', code: 'ar', isRtl: true },
  { name: 'Russian', nativeName: 'Русский', code: 'ru', isRtl: false },
  { name: 'Japanese', nativeName: '日本語', code: 'ja', isRtl: false },
  { name: 'Korean', nativeName: '한국어', code: 'ko', isRtl: false },
  { name: 'Mandarin Chinese', nativeName: '中文', code: 'zh', isRtl: false },
  { name: 'Italian', nativeName: 'Italiano', code: 'it', isRtl: false },
  { name: 'Portuguese', nativeName: 'Português', code: 'pt', isRtl: false },
  { name: 'Dutch', nativeName: 'Nederlands', code: 'nl', isRtl: false },
  { name: 'Greek', nativeName: 'Ελληνικά', code: 'el', isRtl: false },
  { name: 'Turkish', nativeName: 'Türkçe', code: 'tr', isRtl: false },
  { name: 'Hindi', nativeName: 'हिन्दी', code: 'hi', isRtl: false },
  { name: 'Polish', nativeName: 'Polski', code: 'pl', isRtl: false },
  { name: 'Ukrainian', nativeName: 'Українська', code: 'uk', isRtl: false },
  { name: 'Swedish', nativeName: 'Svenska', code: 'sv', isRtl: false },
  { name: 'Norwegian', nativeName: 'Norsk', code: 'no', isRtl: false },
  { name: 'Persian', nativeName: 'فارسی', code: 'fa', isRtl: true },
  { name: 'Urdu', nativeName: 'اردو', code: 'ur', isRtl: true },
  { name: 'Vietnamese', nativeName: 'Tiếng Việt', code: 'vi', isRtl: false },
  { name: 'Thai', nativeName: 'ไทย', code: 'th', isRtl: false },
  { name: 'Yiddish', nativeName: 'ייִדיש', code: 'yi', isRtl: true },
  { name: 'Amharic', nativeName: 'አማርኛ', code: 'am', isRtl: false },
];

const RTL_LANGUAGE_NAMES = new Set([
  'hebrew',
  'arabic',
  'persian',
  'farsi',
  'urdu',
  'yiddish',
  'pashto',
  'syriac',
]);

export function isRtlLanguage(languageName: string): boolean {
  const normalized = languageName.trim().toLowerCase();
  if (RTL_LANGUAGE_NAMES.has(normalized)) return true;
  const found = LANGUAGES.find(
    (l) => l.name.toLowerCase() === normalized || l.nativeName.toLowerCase() === normalized
  );
  return Boolean(found?.isRtl);
}

export function isHebrewLanguage(languageName: string): boolean {
  const normalized = languageName.trim().toLowerCase();
  return normalized === 'hebrew' || normalized === 'עברית' || normalized === 'he';
}

export function stripHebrewNikud(text: string): string {
  return text.replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g, '');
}

export const CEFR_LEVELS: { value: CEFRLevel; label: string; description: string }[] = [
  { value: 'A1', label: 'A1', description: 'Beginner' },
  { value: 'A2', label: 'A2', description: 'Elementary' },
  { value: 'B1', label: 'B1', description: 'Intermediate' },
  { value: 'B2', label: 'B2', description: 'Upper Intermediate' },
  { value: 'C1', label: 'C1', description: 'Advanced' },
  { value: 'C2', label: 'C2', description: 'Mastery' },
];

export const GEMINI_MODELS: { id: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'; label: string; note: string }[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini Flash',
    note: 'Fast & accurate',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini Flash-Lite',
    note: 'Lowest cost',
  },
];

export interface ExamplePreset {
  label: string;
  subject: string;
  prompt: string;
  learningLanguage: string;
  speakingLanguage: string;
  level: CEFRLevel;
  vocabularyText: string;
  includeExceptions: boolean;
  totalQuestions: number;
  defaultViewCount: number;
}

export const EXAMPLE_PRESETS: ExamplePreset[] = [
  {
    label: 'Hebrew Binyan Pa\'al (Present)',
    subject: 'Present Tense — Binyan Pa\'al',
    prompt:
      'Practice conjugating common Hebrew Binyan Pa\'al verbs in present tense across masculine singular, feminine singular, masculine plural, and feminine plural subjects.',
    learningLanguage: 'Hebrew',
    speakingLanguage: 'English',
    level: 'A1',
    vocabularyText: 'לכתוב, לאכול, לשתות, לקרוא, ללמוד, ספר, מים, בוקר, בית, קפה',
    includeExceptions: false,
    totalQuestions: 20,
    defaultViewCount: 10,
  },
  {
    label: 'Spanish Ser vs. Estar',
    subject: 'Ser vs. Estar in Context',
    prompt:
      'Distinguish permanent traits, identity, origin, and time (ser) from temporary states, moods, and physical locations (estar) in present tense.',
    learningLanguage: 'Spanish',
    speakingLanguage: 'English',
    level: 'A2',
    vocabularyText: 'feliz, cansado, médico, Madrid, mesa, café, amigo, hoy, listo',
    includeExceptions: true,
    totalQuestions: 20,
    defaultViewCount: 10,
  },
  {
    label: 'Japanese Particles は / が / を / に',
    subject: 'Core Particles in Daily Sentences',
    prompt:
      'Choose the correct grammatical particle for topic, subject, direct object, and destination/time markers in polite present-tense sentences.',
    learningLanguage: 'Japanese',
    speakingLanguage: 'English',
    level: 'A1',
    vocabularyText: 'わたし, ともだち, ほん, コーヒー, がっこう, まいにち, よみます, のみます',
    includeExceptions: false,
    totalQuestions: 15,
    defaultViewCount: 10,
  },
];
