import crypto from 'node:crypto';
import {
  GoogleGenAI,
  InlinedRequest,
  InlinedResponse,
  JobState,
  Schema,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { GEMINI_MODELS, isHebrewLanguage, isRtlLanguage } from './languages';
import { DEFAULT_EN_UI, hasBuiltinUiTranslation } from './test-i18n';
import {
  AnswerOption,
  BatchJobRecord,
  GeminiModelId,
  GenerateTestRequest,
  GlossToken,
  GrammarQuestion,
  GrammarRuleSummary,
  GrammarRuleTableRow,
  GrammarTest,
  TestUiStrings,
} from './types';
import { deriveCanonicalRuleGroups } from './rule-summary';
import { saveBatchJobToDisk, saveTestToDisk } from './storage';

interface RawGeneratedRuleSummary {
  id?: string;
  title?: string;
  overview?: string;
  questionsAnswered?: string[];
  whenToUse?: string[];
  tableTitle?: string;
  tableColumns?: string[];
  tableRows?: Array<{
    category?: string;
    pattern?: string;
    example?: string;
  }>;
}

interface RawGeneratedBatch {
  title?: string;
  uiStrings?: Partial<TestUiStrings>;
  ruleSummaries?: RawGeneratedRuleSummary[];
  questions?: Array<{
    tokens?: Array<{
      word?: string;
      transcription?: string;
      translation?: string;
      isBlank?: boolean;
    }>;
    fullTranslation?: string;
    options?: Array<{
      id?: string;
      text?: string;
      transcription?: string;
    }>;
    correctOptionId?: string;
    explanation?: string;
    grammarNote?: string;
    ruleId?: string;
    isException?: boolean;
  }>;
}

export const MAX_TEST_QUESTIONS = 200;

const BATCH_SCENARIOS = [
  'everyday daily routines, home, family, food, and morning habits',
  'work, school, studying, reading, writing, and conversations with friends',
  'shopping, city life, travel, hobbies, weekend plans, and weather',
  'cooking, restaurants, cafés, groceries, recipes, and dining out',
  'health, fitness, sports, doctor visits, rest, and wellbeing',
  'nature, seasons, animals, parks, mountains, and outdoor walks',
  'arts, music, cinema, books, theater, and cultural events',
  'technology, phones, computers, messaging, internet, and media',
  'holidays, birthdays, celebrations, gifts, and family gatherings',
  'public transport, driving, airports, hotels, and directions',
  'housing, apartments, furniture, chores, and neighborhood life',
  'career goals, meetings, projects, deadlines, and teamwork',
  'childhood memories, past stories, future ambitions, and decisions',
  'finances, banking, budgets, markets, and everyday errands',
  'science, history, news, museums, and curious everyday facts',
];

async function runWithConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number
): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < tasks.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await tasks[current]();
    }
  };

  const workerCount = Math.max(1, Math.min(concurrency, tasks.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

const GRAMMAR_BATCH_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tokens: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                transcription: { type: Type.STRING },
                translation: { type: Type.STRING },
                isBlank: { type: Type.BOOLEAN },
              },
              required: ['word', 'transcription', 'translation', 'isBlank'],
            },
          },
          fullTranslation: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                text: { type: Type.STRING },
                transcription: { type: Type.STRING },
              },
              required: ['id', 'text', 'transcription'],
            },
          },
          correctOptionId: { type: Type.STRING },
          explanation: { type: Type.STRING },
          grammarNote: { type: Type.STRING },
          ruleId: { type: Type.STRING },
          isException: { type: Type.BOOLEAN },
        },
        required: [
          'tokens',
          'fullTranslation',
          'options',
          'correctOptionId',
          'explanation',
          'ruleId',
        ],
      },
    },
  },
  required: ['title', 'questions'],
};

const RULE_SUMMARIES_SCHEMA: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING },
      title: { type: Type.STRING },
      overview: { type: Type.STRING },
      questionsAnswered: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      whenToUse: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      tableTitle: { type: Type.STRING },
      tableColumns: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      tableRows: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING },
            pattern: { type: Type.STRING },
            example: { type: Type.STRING },
          },
          required: ['category', 'pattern', 'example'],
        },
      },
    },
    required: [
      'id',
      'title',
      'overview',
      'questionsAnswered',
      'whenToUse',
      'tableTitle',
      'tableColumns',
      'tableRows',
    ],
  },
};

function buildUiStringsSchema(): Schema {
  const props: Record<string, Schema> = {};
  for (const key of Object.keys(DEFAULT_EN_UI)) {
    props[key] = { type: Type.STRING };
  }
  return {
    type: Type.OBJECT,
    properties: props,
  };
}

function buildResponseSchema(
  includeUiStrings: boolean,
  includeRuleSummaries: boolean
): Schema {
  if (!includeUiStrings && !includeRuleSummaries) {
    return GRAMMAR_BATCH_RESPONSE_SCHEMA;
  }
  const properties: Record<string, Schema> = {
    ...(GRAMMAR_BATCH_RESPONSE_SCHEMA.properties ?? {}),
  };
  const required = ['title', 'questions'];
  if (includeRuleSummaries) {
    properties.ruleSummaries = RULE_SUMMARIES_SCHEMA;
    required.push('ruleSummaries');
  }
  if (includeUiStrings) {
    properties.uiStrings = buildUiStringsSchema();
    required.push('uiStrings');
  }
  return {
    type: Type.OBJECT,
    properties,
    required,
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash-lite';
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL_REGEX = /^[a-zA-Z0-9._:/-]{2,120}$/;

export function resolveGeminiModel(requested?: string): GeminiModelId {
  const allowed = new Set<string>(GEMINI_MODELS.map((m) => m.id));
  if (requested && allowed.has(requested)) {
    return requested as GeminiModelId;
  }
  return 'gemini-4-hydrogen';
}

export function resolveOpenRouterModel(requested?: string): string {
  const trimmed = String(requested ?? '').trim();
  if (trimmed && OPENROUTER_MODEL_REGEX.test(trimmed)) {
    return trimmed;
  }
  return DEFAULT_OPENROUTER_MODEL;
}

export function isBatchUnavailableError(err: unknown): boolean {
  const raw =
    err instanceof Error
      ? `${err.message} ${JSON.stringify(err)}`
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('failed_precondition') ||
    lower.includes('precondition') ||
    lower.includes('billing') ||
    lower.includes('batch api') ||
    lower.includes('batches') ||
    lower.includes('permission_denied') ||
    lower.includes('not enabled') ||
    lower.includes('not supported') ||
    lower.includes('unavailable')
  );
}

function parseVocabularyList(vocabularyText: string): string[] {
  return vocabularyText
    .split(/[,;\n]+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, 80);
}

function computeBatchSizes(totalRequested: number, maxChunkSize = 15): number[] {
  const sizes: number[] = [];
  let remaining = totalRequested;
  while (remaining > 0) {
    const size = Math.min(maxChunkSize, remaining);
    sizes.push(size);
    remaining -= size;
  }
  return sizes;
}

function buildSystemInstruction(
  req: GenerateTestRequest,
  vocabList: string[],
  batchSize: number,
  scenarioFocus: string,
  includeUiStrings: boolean,
  includeRuleSummaries: boolean
): string {
  const vocabSection =
    vocabList.length > 0
      ? `CUSTOM VOCABULARY REQUIREMENT:
The user provided this target word list: [${vocabList.join(', ')}].
You MUST build the sentences and missing words using these words (properly conjugated/inflected for the grammar rule) as much as possible across the questions. Only introduce essential function words (pronouns, prepositions, articles) and minimal extra vocabulary when necessary to form natural sentences.`
      : `Choose high-frequency, practical vocabulary appropriate for CEFR level ${req.level}.`;

  const exceptionsSection = req.includeExceptions
    ? `GRAMMAR EXCEPTIONS: ENABLED.
Include irregular forms, spelling/stem changes, and real exceptions to the grammar rule in roughly 30%–40% of the questions. Set "isException": true on those questions and explicitly explain the exception in "explanation".`
    : `GRAMMAR EXCEPTIONS: DISABLED.
Use ONLY standard, regular, canonical examples of the grammar rule. Avoid irregular stems or exceptions. Set "isException": false on all questions.`;

  const uiStringsSection = includeUiStrings
    ? `
UI LOCALIZATION REQUIREMENT:
Also include a "uiStrings" object translating EVERY key of this English UI template naturally into ${req.speakingLanguage} (preserve any {placeholder} tokens verbatim such as {level}, {view}, {total}, {count}, {max}, {current}, {correct}, {score}):
${JSON.stringify(DEFAULT_EN_UI)}`
    : '';

  const hebrewNikudSection = isHebrewLanguage(req.learningLanguage)
    ? `
HEBREW NIKUD REQUIREMENT:
Because the learning language is Hebrew, you MUST write EVERY Hebrew word in "tokens" (every non-blank "word"), EVERY answer option ("text" in "options"), AND every Hebrew form/example inside "ruleSummaries" with full, accurate modern Israeli Hebrew nikud (vowel points and dagesh/shin-sin dots, e.g. הוּא, קוֹרֵא, סֵפֶר, בַּבֹּקֶר). Never omit nikud on Hebrew words or answer choices.`
    : '';

  const selectedRules = (req.selectedGrammarRules ?? []).map((r) => r.trim()).filter(Boolean);
  const canonicalGroups = deriveCanonicalRuleGroups(selectedRules);

  const selectedRulesSection =
    selectedRules.length > 0
      ? `
SELECTED GRAMMAR CURRICULUM RULES (STRICT SCOPE):
The learner specifically selected the following grammar tree branches/sub-rules to practice:
${selectedRules.map((rule, idx) => `${idx + 1}. ${rule}`).join('\n')}

STRICT CURRICULUM COMPLIANCE:
- Every single question in this batch MUST directly test one of the exact sub-rules listed above.
- Strictly honor every narrowing constraint in each path (for example, if only Masculine is selected inside specific Russian cases, test ONLY Masculine nouns/adjectives/forms in those exact cases—do NOT test Feminine, Neuter, Plural, or unselected cases; if a specific Hebrew Binyan, tense, and person/gender is selected, test ONLY that exact combination).
- Distribute questions as evenly as possible across all ${selectedRules.length} selected sub-rules so every chosen branch is practiced.
- In each question's "grammarNote", name the specific selected sub-rule being tested (written naturally in ${req.speakingLanguage}).`
      : '';

  const ruleIdMappingSection =
    canonicalGroups.length > 0
      ? `
RULE ID TAGGING (FOR REUSABLE RULE SUMMARIES):
Assign every question a "ruleId" matching the exact parent rule ID below:
${canonicalGroups.map((g) => `- "${g.id}": ${g.label}`).join('\n')}`
      : `
RULE ID TAGGING (FOR REUSABLE RULE SUMMARIES):
Assign every question a concise lowercase slug "ruleId" identifying the main grammar rule tested by that question (e.g. "genitive_case", "paal_present", "ser_vs_estar"). If all questions test one rule, use the exact same "ruleId" on every question.`;

  const ruleSummariesSection = includeRuleSummaries
    ? `
REUSABLE GRAMMAR RULE SUMMARY REQUIREMENT (WRITTEN ONCE FOR THE ENTIRE TEST):
Include a "ruleSummaries" array written in ${req.speakingLanguage} (with target forms, endings, and examples in ${req.learningLanguage}) so when a student answers a question incorrectly, the app can immediately show this study guide alongside the question explanation.
${
  canonicalGroups.length > 0
    ? `Generate ONE comprehensive entry in "ruleSummaries" for EACH of these exact rule IDs:
${canonicalGroups.map((g) => `- id: "${g.id}" -> ${g.label}`).join('\n')}`
    : `Generate 1 to 4 comprehensive entries in "ruleSummaries" covering each distinct grammar rule tested in this quiz, using the exact same "id" values as each question's "ruleId".`
}
Every entry in "ruleSummaries" MUST contain:
- "id": exact matching ruleId string.
- "title": clear rule title in ${req.speakingLanguage} (include native name in parentheses when helpful, e.g. "Russian Genitive Case (Родительный падеж)").
- "overview": clear 2–3 sentence explanation in ${req.speakingLanguage} explaining what this rule is and when it is valid.
- "questionsAnswered": array of 1–4 grammatical questions this rule answers (e.g. ["Кого? (Of whom?)", "Чего? (Of what?)"] for cases, or the core functional questions for tenses/particles/structures).
- "whenToUse": array of 4–7 concrete conditions, prepositions, triggers, or contexts where this rule is used (written clearly in ${req.speakingLanguage}).
- "tableTitle": descriptive heading for the endings/conjugation/pattern reference table (e.g. "Genitive Case Endings" or "Binyan Pa'al Present Tense Patterns").
- "tableColumns": array of EXACTLY 3 short column headers in ${req.speakingLanguage} (e.g. ["Gender / Stem", "Ending", "Example"]).
- "tableRows": array of 4–10 clear reference rows, each with:
  * "category": gender/number/person/stem/condition label (e.g. "Masculine (hard consonant)")
  * "pattern": the exact ending, prefix/suffix, vowel pattern, or particle (e.g. "-а")
  * "example": a concrete base -> inflected example with brief gloss (e.g. "стол → стола (of the table)").`
    : '';

  return `You are an expert applied linguist and language teacher creating a multiple-choice fill-in-the-blank grammar test.

TARGET CONFIGURATION:
- Learning Language (language being tested): ${req.learningLanguage}
- Speaking Language (learner's native language for translations, transcriptions, and explanations): ${req.speakingLanguage}
- CEFR Proficiency Level: ${req.level}
- Subject: ${req.subject}
- Teacher Prompt: ${req.prompt}
- Number of Questions to Generate in This Batch: ${batchSize}
- Scenario Focus (for variety): ${scenarioFocus}

${vocabSection}

${exceptionsSection}
${selectedRulesSection}
${ruleIdMappingSection}
${hebrewNikudSection}

STRICT PEDAGOGICAL & STRUCTURAL RULES:
1. Every question MUST be a natural, idiomatic sentence in ${req.learningLanguage} appropriate for level ${req.level}, with ONE missing word or short word combination represented by a blank token.
2. Break every sentence into ordered word tokens in "tokens".
   - Exactly ONE token in "tokens" MUST have "isBlank": true, with:
     * "word": "____"
     * "transcription": ""
     * "translation": concise 1-3 word translation of the MISSING CORRECT ANSWER in ${req.speakingLanguage} (this hint is displayed right above the ? blank so the learner knows what meaning to express!)
   - Every OTHER (non-blank) token MUST have:
     * "word": the exact word in ${req.learningLanguage} (with punctuation attached naturally if needed).
     * "transcription": phonetic pronunciation of that word written in the script/phonetics of ${req.speakingLanguage} so a ${req.speakingLanguage} speaker can read it aloud effortlessly.
     * "translation": concise 1-3 word contextual gloss in ${req.speakingLanguage} for that specific word.
     * "isBlank": false
3. "fullTranslation": A natural full translation of the complete sentence (including the correct answer) written in ${req.speakingLanguage}.
4. "options": Exactly 4 distinct options with ids "a", "b", "c", "d".
   - Each option has ONLY "id", "text" (in ${req.learningLanguage}), and "transcription" (phonetic pronunciation written in ${req.speakingLanguage}). DO NOT put translations in options.
   - Make all 3 distractors genuinely confusing and plausible (wrong gender, wrong number, wrong tense/pattern, near-homophone, or classic learner trap), BUT guarantee that STRICTLY ONE option is grammatically and contextually correct.
   - Double-check gender, number, person, and syntactic agreement so there is ZERO ambiguity about which single option is right.
5. "correctOptionId": Must match the exact "id" ("a", "b", "c", or "d") of the single correct option.
6. "explanation": A concise, encouraging 1–2 sentence teaching explanation written in ${req.speakingLanguage} explaining WHY the correct answer is right in this specific sentence and briefly noting why tempting distractors do not fit.
7. "grammarNote": A short 2–4 word grammar label in ${req.speakingLanguage}.
8. "ruleId": Short identifier matching the question's grammar rule summary.
9. Every question in the batch must be distinct—never repeat the same sentence.${ruleSummariesSection}${uiStringsSection}`;
}

function buildRequestConfig(
  model: GeminiModelId,
  systemInstruction: string,
  includeUiStrings: boolean,
  includeRuleSummaries: boolean
) {
  return {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema: buildResponseSchema(includeUiStrings, includeRuleSummaries),
    ...(model === 'gemini-4-hydrogen'
      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      : {}),
  };
}

function extractJsonObject(raw: string): RawGeneratedBatch {
  const trimmed = raw.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(withoutFences) as RawGeneratedBatch;
  } catch {
    const start = withoutFences.indexOf('{');
    const end = withoutFences.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(withoutFences.slice(start, end + 1)) as RawGeneratedBatch;
    }
    throw new Error('Model returned malformed JSON response.');
  }
}

function extractTextFromInlinedResponse(item: InlinedResponse): string | null {
  if (!item.response) return null;
  if (typeof item.response.text === 'string' && item.response.text.trim()) {
    return item.response.text;
  }
  const parts = item.response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const joined = parts
      .map((p) => (typeof p.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    if (joined) return joined;
  }
  return null;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sanitizeQuestions(rawQuestions: RawGeneratedBatch['questions']): GrammarQuestion[] {
  if (!Array.isArray(rawQuestions)) return [];
  const sanitized: GrammarQuestion[] = [];
  const optionLabels = ['a', 'b', 'c', 'd'];

  for (const q of rawQuestions) {
    if (!q || !Array.isArray(q.tokens) || !Array.isArray(q.options)) continue;
    if (q.tokens.length < 2 || q.options.length < 2) continue;

    const tokens: GlossToken[] = q.tokens.map((t) => ({
      word: String(t.word ?? '').trim(),
      transcription: String(t.transcription ?? '').trim(),
      translation: String(t.translation ?? '').trim(),
      isBlank: Boolean(t.isBlank) || String(t.word ?? '').includes('___'),
    }));

    const blankIndices = tokens
      .map((t, idx) => (t.isBlank ? idx : -1))
      .filter((idx) => idx !== -1);

    if (blankIndices.length === 0) continue;
    if (blankIndices.length > 1) {
      for (let k = 1; k < blankIndices.length; k++) {
        tokens[blankIndices[k]].isBlank = false;
      }
    }
    const blankIdx = blankIndices[0];
    const blankTranslation = tokens[blankIdx].translation.trim();
    tokens[blankIdx] = {
      word: '____',
      transcription: '',
      translation: blankTranslation,
      isBlank: true,
    };

    const seenOptionText = new Set<string>();
    const validOptions: Array<{ origId: string; text: string; transcription: string }> = [];
    for (const opt of q.options) {
      const text = String(opt.text ?? '').trim();
      if (!text || seenOptionText.has(text.toLowerCase())) continue;
      seenOptionText.add(text.toLowerCase());
      validOptions.push({
        origId: String(opt.id ?? '').trim().toLowerCase(),
        text,
        transcription: String(opt.transcription ?? '').trim(),
      });
    }

    if (validOptions.length < 2) continue;
    const targetCorrectOrigId = String(q.correctOptionId ?? '').trim().toLowerCase();
    const correctObj = validOptions.find((o) => o.origId === targetCorrectOrigId);
    if (!correctObj) continue;

    const sliced = validOptions.slice(0, 4);
    if (!sliced.includes(correctObj)) {
      sliced[sliced.length - 1] = correctObj;
    }
    const shuffled = shuffleArray(sliced);
    let newCorrectId = 'a';
    const finalOptions: AnswerOption[] = shuffled.map((opt, idx) => {
      const id = optionLabels[idx] || String(idx + 1);
      if (opt === correctObj) {
        newCorrectId = id;
      }
      return {
        id,
        text: opt.text,
        transcription: opt.transcription,
      };
    });

    sanitized.push({
      id: `q_${crypto.randomBytes(4).toString('hex')}`,
      tokens,
      fullTranslation: String(q.fullTranslation ?? '').trim(),
      options: finalOptions,
      correctOptionId: newCorrectId,
      explanation:
        String(q.explanation ?? '').trim() ||
        'Review the grammatical agreement between the subject and the missing form.',
      grammarNote: q.grammarNote ? String(q.grammarNote).trim() : undefined,
      ruleId: q.ruleId ? String(q.ruleId).trim() : undefined,
      isException: Boolean(q.isException),
    });
  }

  return sanitized;
}

function sanitizeRuleSummaries(
  rawSummaries: RawGeneratedBatch['ruleSummaries']
): GrammarRuleSummary[] {
  if (!Array.isArray(rawSummaries)) return [];
  const results: GrammarRuleSummary[] = [];
  const seenIds = new Set<string>();

  for (let idx = 0; idx < rawSummaries.length; idx++) {
    const item = rawSummaries[idx];
    if (!item || typeof item !== 'object') continue;

    const title = String(item.title ?? '').trim();
    const overview = String(item.overview ?? '').trim();
    if (!title || !overview) continue;

    const rawId = String(item.id ?? '').trim() || `rule_${idx + 1}`;
    const dedupKey = rawId.toLowerCase();
    if (seenIds.has(dedupKey)) continue;
    seenIds.add(dedupKey);

    const questionsAnswered = Array.isArray(item.questionsAnswered)
      ? item.questionsAnswered
          .map((q) => String(q ?? '').trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];

    const whenToUse = Array.isArray(item.whenToUse)
      ? item.whenToUse
          .map((c) => String(c ?? '').trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const rawCols = Array.isArray(item.tableColumns)
      ? item.tableColumns.map((c) => String(c ?? '').trim()).filter(Boolean)
      : [];
    const tableColumns: [string, string, string] = [
      rawCols[0] || 'Category',
      rawCols[1] || 'Ending / Pattern',
      rawCols[2] || 'Example',
    ];

    const tableRows: GrammarRuleTableRow[] = Array.isArray(item.tableRows)
      ? item.tableRows
          .map((row) => ({
            category: String(row?.category ?? '').trim(),
            pattern: String(row?.pattern ?? '').trim(),
            example: String(row?.example ?? '').trim(),
          }))
          .filter((row) => row.category || row.pattern || row.example)
          .slice(0, 16)
      : [];

    results.push({
      id: rawId,
      title,
      overview,
      questionsAnswered,
      whenToUse,
      tableTitle: String(item.tableTitle ?? '').trim() || title,
      tableColumns,
      tableRows,
    });
  }

  return results.slice(0, 8);
}

function assembleGrammarTest(
  req: GenerateTestRequest,
  batchResults: RawGeneratedBatch[],
  modelUsed: string,
  providerUsed: 'gemini-batch' | 'gemini-instant' | 'openrouter'
): GrammarTest {
  const totalRequested = Math.max(3, Math.min(MAX_TEST_QUESTIONS, Math.round(req.totalQuestions)));
  const defaultView = Math.max(1, Math.min(totalRequested, Math.round(req.defaultViewCount)));
  const vocabularyList = parseVocabularyList(req.vocabularyText);

  let mergedQuestions: GrammarQuestion[] = [];
  let generatedTitle = '';
  let generatedUiStrings: Partial<TestUiStrings> | undefined;
  let generatedRuleSummaries: GrammarRuleSummary[] = [];

  for (const batch of batchResults) {
    if (!generatedTitle && batch.title?.trim()) {
      generatedTitle = batch.title.trim();
    }
    if (!generatedUiStrings && batch.uiStrings && typeof batch.uiStrings === 'object') {
      generatedUiStrings = batch.uiStrings;
    }
    if (generatedRuleSummaries.length === 0 && Array.isArray(batch.ruleSummaries)) {
      generatedRuleSummaries = sanitizeRuleSummaries(batch.ruleSummaries);
    }
    mergedQuestions = mergedQuestions.concat(sanitizeQuestions(batch.questions));
  }

  const seenSentences = new Set<string>();
  const uniqueQuestions: GrammarQuestion[] = [];
  for (const q of mergedQuestions) {
    const sig = q.tokens.map((t) => t.word).join(' ').toLowerCase();
    if (seenSentences.has(sig)) continue;
    seenSentences.add(sig);
    uniqueQuestions.push(q);
  }

  if (uniqueQuestions.length === 0) {
    throw new Error(
      'Could not generate valid grammar questions. Please refine your prompt and try again.'
    );
  }

  const finalQuestions = uniqueQuestions.slice(0, totalRequested);
  const actualTotal = finalQuestions.length;
  const actualDefaultView = Math.min(defaultView, actualTotal);
  const testId = crypto.randomBytes(5).toString('hex');

  return {
    id: testId,
    title: generatedTitle || `${req.learningLanguage}: ${req.subject}`,
    subject: req.subject.trim(),
    prompt: req.prompt.trim(),
    learningLanguage: req.learningLanguage.trim(),
    speakingLanguage: req.speakingLanguage.trim(),
    isRtl: isRtlLanguage(req.learningLanguage),
    level: req.level,
    includeExceptions: Boolean(req.includeExceptions),
    selectedGrammarRules:
      req.selectedGrammarRules && req.selectedGrammarRules.length > 0
        ? req.selectedGrammarRules
        : undefined,
    vocabularyList,
    totalQuestions: actualTotal,
    defaultViewCount: actualDefaultView,
    modelUsed,
    providerUsed,
    createdAt: new Date().toISOString(),
    questions: finalQuestions,
    ruleSummaries: generatedRuleSummaries.length > 0 ? generatedRuleSummaries : undefined,
    uiStrings: generatedUiStrings,
  };
}

/**
 * Direct Instant Generation using Google Gemini API (ai.models.generateContent)
 */
export async function generateGrammarTestInstant(req: GenerateTestRequest): Promise<GrammarTest> {
  const ai = getGeminiClient();
  const model = resolveGeminiModel(req.geminiModel);
  const totalRequested = Math.max(3, Math.min(MAX_TEST_QUESTIONS, Math.round(req.totalQuestions)));
  const vocabList = parseVocabularyList(req.vocabularyText);
  const chunkSize = totalRequested > 40 ? 15 : 10;
  const batchSizes = computeBatchSizes(totalRequested, chunkSize);
  const needsCustomUiStrings = !hasBuiltinUiTranslation(req.speakingLanguage);

  const batchTasks = batchSizes.map((size, index) => async () => {
    const scenario = BATCH_SCENARIOS[index % BATCH_SCENARIOS.length];
    const includeUiStrings = needsCustomUiStrings && index === 0;
    const includeRuleSummaries = index === 0;
    const systemInstruction = buildSystemInstruction(
      req,
      vocabList,
      size,
      scenario,
      includeUiStrings,
      includeRuleSummaries
    );
    const rulesHint =
      req.selectedGrammarRules && req.selectedGrammarRules.length > 0
        ? ` Strictly target ONLY these selected grammar rules: ${req.selectedGrammarRules.join('; ')}.`
        : '';
    const userPrompt = `Generate exactly ${size} unique fill-in-the-blank grammar questions for "${req.subject}" (${req.learningLanguage} for ${req.speakingLanguage} speakers, CEFR ${req.level}).${rulesHint} Batch ${index + 1} of ${batchSizes.length}. Focus on ${scenario}.`;

    const runOnce = async () => {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: buildRequestConfig(model, systemInstruction, includeUiStrings, includeRuleSummaries),
      });
      const text = response.text;
      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }
      return extractJsonObject(text);
    };

    try {
      return await runOnce();
    } catch (firstErr) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 600));
        return await runOnce();
      } catch {
        throw firstErr;
      }
    }
  });

  const batchResults = await runWithConcurrency(batchTasks, 5);
  return assembleGrammarTest(req, batchResults, model, 'gemini-instant');
}

/**
 * Server-side Generation via OpenRouter API using process.env.OPENROUTER_API_KEY
 */
export async function generateGrammarTestOpenRouter(
  req: GenerateTestRequest
): Promise<GrammarTest> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_OPENROUTER_API_KEY') {
    throw new Error(
      'OPENROUTER_API_KEY is not configured on the server. Add OPENROUTER_API_KEY to your server environment or Secrets panel, or switch to Google Gemini Direct.'
    );
  }

  const model = resolveOpenRouterModel(req.openrouterModel);
  const totalRequested = Math.max(3, Math.min(MAX_TEST_QUESTIONS, Math.round(req.totalQuestions)));
  const vocabList = parseVocabularyList(req.vocabularyText);
  const chunkSize = totalRequested > 40 ? 15 : 10;
  const batchSizes = computeBatchSizes(totalRequested, chunkSize);
  const needsCustomUiStrings = !hasBuiltinUiTranslation(req.speakingLanguage);
  const referer = process.env.APP_URL?.trim() || 'http://localhost:3000';

  const buildOpenRouterJsonInstructions = (includeRuleSummaries: boolean) => `

OUTPUT FORMAT (STRICT JSON ONLY — NO MARKDOWN, NO EXTRA TEXT):
Return a single valid JSON object with this exact shape:
{
  "title": "Short test title",${
    includeRuleSummaries
      ? `
  "ruleSummaries": [
    {
      "id": "rule_1",
      "title": "Rule title",
      "overview": "Clear explanation of the rule and when it is valid",
      "questionsAnswered": ["Question 1?", "Question 2?"],
      "whenToUse": ["Condition 1", "Condition 2", "Condition 3"],
      "tableTitle": "Endings / Patterns Table",
      "tableColumns": ["Category", "Ending / Form", "Example"],
      "tableRows": [
        { "category": "Masculine", "pattern": "-а", "example": "стол → стола" }
      ]
    }
  ],`
      : ''
  }
  "questions": [
    {
      "tokens": [
        { "word": "string", "transcription": "string", "translation": "string", "isBlank": false },
        { "word": "____", "transcription": "", "translation": "missing word gloss", "isBlank": true }
      ],
      "fullTranslation": "string",
      "options": [
        { "id": "a", "text": "string", "transcription": "string" },
        { "id": "b", "text": "string", "transcription": "string" },
        { "id": "c", "text": "string", "transcription": "string" },
        { "id": "d", "text": "string", "transcription": "string" }
      ],
      "correctOptionId": "a",
      "explanation": "string",
      "grammarNote": "string",
      "ruleId": "rule_1",
      "isException": false
    }
  ]
}`;

  const batchTasks = batchSizes.map((size, index) => async () => {
    const scenario = BATCH_SCENARIOS[index % BATCH_SCENARIOS.length];
    const includeUiStrings = needsCustomUiStrings && index === 0;
    const includeRuleSummaries = index === 0;
    const systemInstruction =
      buildSystemInstruction(
        req,
        vocabList,
        size,
        scenario,
        includeUiStrings,
        includeRuleSummaries
      ) + buildOpenRouterJsonInstructions(includeRuleSummaries);
    const rulesHint =
      req.selectedGrammarRules && req.selectedGrammarRules.length > 0
        ? ` Strictly target ONLY these selected grammar rules: ${req.selectedGrammarRules.join('; ')}.`
        : '';
    const userPrompt = `Generate exactly ${size} unique fill-in-the-blank grammar questions for "${req.subject}" (${req.learningLanguage} for ${req.speakingLanguage} speakers, CEFR ${req.level}).${rulesHint} Batch ${index + 1} of ${batchSizes.length}. Focus on ${scenario}. Return ONLY valid JSON.`;

    const callOpenRouter = async (useResponseFormat: boolean) => {
      const payload: Record<string, unknown> = {
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      };
      if (useResponseFormat) {
        payload.response_format = { type: 'json_object' };
      }

      const res = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': referer,
          'X-Title': 'GrammaLab',
        },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      if (!res.ok) {
        let detail = rawText.slice(0, 260);
        try {
          const parsedErr = JSON.parse(rawText) as { error?: { message?: string } };
          if (parsedErr.error?.message) {
            detail = parsedErr.error.message;
          }
        } catch {
          // Keep raw snippet
        }
        throw new Error(`OpenRouter API error (${res.status}): ${detail}`);
      }

      const parsed = JSON.parse(rawText) as {
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      };
      const rawContent = parsed.choices?.[0]?.message?.content;
      const text =
        typeof rawContent === 'string'
          ? rawContent
          : Array.isArray(rawContent)
            ? rawContent.map((part) => part.text ?? '').join('')
            : '';

      if (!text.trim()) {
        throw new Error('OpenRouter returned an empty response.');
      }
      return extractJsonObject(text);
    };

    try {
      return await callOpenRouter(true);
    } catch (firstErr) {
      try {
        return await callOpenRouter(false);
      } catch {
        throw firstErr;
      }
    }
  });

  const batchResults = await runWithConcurrency(batchTasks, 5);
  return assembleGrammarTest(req, batchResults, model, 'openrouter');
}

/**
 * Direct Google Gemini Batch API Submission (ai.batches.create with inline requests)
 */
export async function submitGrammarTestBatch(req: GenerateTestRequest): Promise<BatchJobRecord> {
  const ai = getGeminiClient();
  const model = resolveGeminiModel(req.geminiModel);
  const totalRequested = Math.max(3, Math.min(MAX_TEST_QUESTIONS, Math.round(req.totalQuestions)));
  const defaultView = Math.max(1, Math.min(totalRequested, Math.round(req.defaultViewCount)));
  const vocabList = parseVocabularyList(req.vocabularyText);
  const batchSizes = computeBatchSizes(totalRequested);
  const needsCustomUiStrings = !hasBuiltinUiTranslation(req.speakingLanguage);

  const inlinedRequests: InlinedRequest[] = batchSizes.map((size, index) => {
    const scenario = BATCH_SCENARIOS[index % BATCH_SCENARIOS.length];
    const includeUiStrings = needsCustomUiStrings && index === 0;
    const includeRuleSummaries = index === 0;
    const systemInstruction = buildSystemInstruction(
      req,
      vocabList,
      size,
      scenario,
      includeUiStrings,
      includeRuleSummaries
    );
    const rulesHint =
      req.selectedGrammarRules && req.selectedGrammarRules.length > 0
        ? ` Strictly target ONLY these selected grammar rules: ${req.selectedGrammarRules.join('; ')}.`
        : '';
    const userPrompt = `Generate exactly ${size} unique fill-in-the-blank grammar questions for "${req.subject}" (${req.learningLanguage} for ${req.speakingLanguage} speakers, CEFR ${req.level}).${rulesHint} Batch ${index + 1} of ${batchSizes.length}. Focus on ${scenario}.`;

    return {
      contents: userPrompt,
      config: buildRequestConfig(model, systemInstruction, includeUiStrings, includeRuleSummaries),
    };
  });

  const jobId = `batch_${crypto.randomBytes(5).toString('hex')}`;
  const createdJob = await ai.batches.create({
    model,
    src: inlinedRequests,
    config: {
      displayName: `grammalab-${jobId}`,
    },
  });

  if (!createdJob.name) {
    throw new Error('Gemini Batch API did not return a batch job resource name.');
  }

  const now = new Date().toISOString();
  const record: BatchJobRecord = {
    id: jobId,
    batchName: createdJob.name,
    state: createdJob.state ?? JobState.JOB_STATE_PENDING,
    modelUsed: model,
    subject: req.subject.trim(),
    learningLanguage: req.learningLanguage.trim(),
    speakingLanguage: req.speakingLanguage.trim(),
    level: req.level,
    totalQuestions: totalRequested,
    defaultViewCount: defaultView,
    includeExceptions: Boolean(req.includeExceptions),
    request: {
      ...req,
      totalQuestions: totalRequested,
      defaultViewCount: defaultView,
      geminiModel: model,
      generationMode: 'batch',
    },
    createdAt: now,
    updatedAt: now,
  };

  await saveBatchJobToDisk(record);
  return record;
}

/**
 * Poll a Google Gemini Batch API job and materialize the shareable GrammarTest when succeeded
 */
export async function pollGrammarTestBatch(
  record: BatchJobRecord
): Promise<{ batchJob: BatchJobRecord; test: GrammarTest | null }> {
  const ai = getGeminiClient();
  const remoteJob = await ai.batches.get({ name: record.batchName });
  const state = remoteJob.state ?? record.state;
  const now = new Date().toISOString();

  if (state === JobState.JOB_STATE_SUCCEEDED) {
    const inlinedResponses = remoteJob.dest?.inlinedResponses;
    if (!Array.isArray(inlinedResponses) || inlinedResponses.length === 0) {
      const failedRecord: BatchJobRecord = {
        ...record,
        state: JobState.JOB_STATE_FAILED,
        updatedAt: now,
        error: 'Batch job completed but returned no inline responses.',
      };
      await saveBatchJobToDisk(failedRecord);
      return { batchJob: failedRecord, test: null };
    }

    const parsedBatches: RawGeneratedBatch[] = [];
    for (const item of inlinedResponses) {
      if (item.error?.message) {
        throw new Error(`Batch sub-request error: ${item.error.message}`);
      }
      const text = extractTextFromInlinedResponse(item);
      if (text) {
        parsedBatches.push(extractJsonObject(text));
      }
    }

    const test = assembleGrammarTest(
      record.request,
      parsedBatches,
      record.modelUsed,
      'gemini-batch'
    );
    await saveTestToDisk(test);

    const completedRecord: BatchJobRecord = {
      ...record,
      state: JobState.JOB_STATE_SUCCEEDED,
      updatedAt: now,
      testId: test.id,
      error: undefined,
    };
    await saveBatchJobToDisk(completedRecord);
    return { batchJob: completedRecord, test };
  }

  if (
    state === JobState.JOB_STATE_FAILED ||
    state === JobState.JOB_STATE_CANCELLED ||
    state === JobState.JOB_STATE_EXPIRED
  ) {
    const failedRecord: BatchJobRecord = {
      ...record,
      state,
      updatedAt: now,
      error: remoteJob.error?.message || `Batch job ended with state ${state}.`,
    };
    await saveBatchJobToDisk(failedRecord);
    return { batchJob: failedRecord, test: null };
  }

  const updatedRecord: BatchJobRecord = {
    ...record,
    state,
    updatedAt: now,
  };
  await saveBatchJobToDisk(updatedRecord);
  return { batchJob: updatedRecord, test: null };
}

export async function cancelGrammarTestBatch(record: BatchJobRecord): Promise<BatchJobRecord> {
  const ai = getGeminiClient();
  await ai.batches.cancel({ name: record.batchName });
  const updated: BatchJobRecord = {
    ...record,
    state: JobState.JOB_STATE_CANCELLED,
    updatedAt: new Date().toISOString(),
  };
  await saveBatchJobToDisk(updated);
  return updated;
}
