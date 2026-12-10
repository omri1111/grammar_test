export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export type AiProvider = 'gemini' | 'openrouter';

export type GenerationMode = 'batch' | 'instant';

export interface GlossToken {
  word: string;
  transcription: string;
  translation: string;
  isBlank?: boolean;
}

export interface AnswerOption {
  id: string;
  text: string;
  transcription: string;
}

export interface GrammarRuleTableRow {
  category: string;
  pattern: string;
  example: string;
}

export interface GrammarRuleSummary {
  id: string;
  title: string;
  overview: string;
  questionsAnswered: string[];
  whenToUse: string[];
  tableTitle: string;
  tableColumns: [string, string, string];
  tableRows: GrammarRuleTableRow[];
}

export interface GrammarQuestion {
  id: string;
  tokens: GlossToken[];
  fullTranslation: string;
  options: AnswerOption[];
  correctOptionId: string;
  explanation: string;
  grammarNote?: string;
  ruleId?: string;
  isException?: boolean;
}

export interface TestUiStrings {
  level: string;
  questionsCount: string;
  exceptionsOn: string;
  regularRules: string;
  questionsButton: string;
  pastResults: string;
  shareLink: string;
  linkCopied: string;
  changeQuestionsTitle: string;
  applyReshuffle: string;
  questionProgress: string;
  grammarException: string;
  transcription: string;
  wordTranslations: string;
  answerTranscription: string;
  nikud: string;
  chooseMissingHint: string;
  correctAnswerLabel: string;
  incorrectLabel: string;
  correctHeading: string;
  incorrectHeading: string;
  fullMeaning: string;
  nextQuestion: string;
  viewResults: string;
  loadingTest: string;
  notFoundTitle: string;
  notFoundDescription: string;
  goToGenerator: string;
  strongMastery: string;
  solidProgress: string;
  keepPracticing: string;
  correctFraction: string;
  bestLabel: string;
  averageLabel: string;
  vsPrevious: string;
  questionsNextRun: string;
  retakeTest: string;
  pastResultsTitle: string;
  pastResultsSubtitle: string;
  attemptsRecorded: string;
  tableDate: string;
  tableScore: string;
  tableCorrect: string;
  tableTime: string;
  latestTag: string;
  questionReviewTitle: string;
  questionReviewSubtitle: string;
  filterMissed: string;
  filterAll: string;
  perfectScoreNote: string;
  yourAnswer: string;
  correctShort: string;
  generateAnother: string;
}

export interface GrammarTest {
  id: string;
  title: string;
  subject: string;
  prompt: string;
  learningLanguage: string;
  speakingLanguage: string;
  isRtl: boolean;
  level: CEFRLevel;
  includeExceptions: boolean;
  vocabularyList: string[];
  totalQuestions: number;
  defaultViewCount: number;
  modelUsed: string;
  providerUsed: 'gemini-batch' | 'gemini-instant' | 'openrouter';
  createdAt: string;
  questions: GrammarQuestion[];
  ruleSummaries?: GrammarRuleSummary[];
  selectedGrammarRules?: string[];
  uiStrings?: Partial<TestUiStrings>;
}

export interface QuestionResultDetail {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  studentName?: string;
  studentKey?: string;
  completedAt: string;
  totalAnswered: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  details?: QuestionResultDetail[];
}

export interface GenerateTestRequest {
  subject: string;
  prompt: string;
  learningLanguage: string;
  speakingLanguage: string;
  level: CEFRLevel;
  totalQuestions: number;
  defaultViewCount: number;
  vocabularyText: string;
  includeExceptions: boolean;
  selectedGrammarRules?: string[];
  aiProvider?: AiProvider;
  geminiModel?: GeminiModelId;
  openrouterModel?: string;
  generationMode?: GenerationMode;
}

export interface BatchJobRecord {
  id: string;
  batchName: string;
  state: string;
  modelUsed: GeminiModelId;
  subject: string;
  learningLanguage: string;
  speakingLanguage: string;
  level: CEFRLevel;
  totalQuestions: number;
  defaultViewCount: number;
  includeExceptions: boolean;
  request: GenerateTestRequest;
  createdAt: string;
  updatedAt: string;
  testId?: string;
  error?: string;
}

export interface LanguageOption {
  name: string;
  nativeName: string;
  code: string;
  isRtl?: boolean;
}

export interface TestSummary {
  id: string;
  title: string;
  subject: string;
  learningLanguage: string;
  speakingLanguage: string;
  level: CEFRLevel;
  totalQuestions: number;
  defaultViewCount: number;
  includeExceptions: boolean;
  createdAt: string;
}
