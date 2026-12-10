import { NextRequest, NextResponse } from 'next/server';
import {
  generateGrammarTestInstant,
  generateGrammarTestOpenRouter,
  isBatchUnavailableError,
  resolveGeminiModel,
  resolveOpenRouterModel,
  submitGrammarTestBatch,
} from '@/lib/ai-generator';
import { saveTestToDisk } from '@/lib/storage';
import { AiProvider, CEFRLevel, GenerateTestRequest, GenerationMode } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const VALID_LEVELS = new Set<CEFRLevel>(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<GenerateTestRequest>;

    const subject = String(body.subject ?? '').trim();
    const prompt = String(body.prompt ?? '').trim();
    const learningLanguage = String(body.learningLanguage ?? '').trim();
    const speakingLanguage = String(body.speakingLanguage ?? '').trim();
    const level = (VALID_LEVELS.has(body.level as CEFRLevel) ? body.level : 'A1') as CEFRLevel;
    const totalQuestions = Number(body.totalQuestions ?? 15);
    const defaultViewCount = Number(body.defaultViewCount ?? Math.min(10, totalQuestions));
    const vocabularyText = String(body.vocabularyText ?? '').slice(0, 2000);
    const includeExceptions = Boolean(body.includeExceptions);
    const selectedGrammarRules = Array.isArray(body.selectedGrammarRules)
      ? body.selectedGrammarRules
          .map((item) => String(item ?? '').trim())
          .filter(Boolean)
          .slice(0, 60)
      : [];
    const aiProvider: AiProvider = body.aiProvider === 'openrouter' ? 'openrouter' : 'gemini';
    const geminiModel = resolveGeminiModel(body.geminiModel);
    const openrouterModel = resolveOpenRouterModel(body.openrouterModel);
    const generationMode: GenerationMode =
      body.generationMode === 'batch' ? 'batch' : 'instant';

    if (!subject && !prompt && selectedGrammarRules.length === 0) {
      return NextResponse.json(
        {
          error:
            'Please select at least one grammar rule from the tree or provide a subject / prompt.',
        },
        { status: 400 }
      );
    }
    if (!learningLanguage || !speakingLanguage) {
      return NextResponse.json(
        { error: 'Please select both a learning language and a speaking language.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(totalQuestions) || totalQuestions < 3 || totalQuestions > 200) {
      return NextResponse.json(
        { error: 'Total questions must be between 3 and 200.' },
        { status: 400 }
      );
    }
    if (
      !Number.isFinite(defaultViewCount) ||
      defaultViewCount < 1 ||
      defaultViewCount > totalQuestions
    ) {
      return NextResponse.json(
        { error: 'Default questions to view must be between 1 and total questions.' },
        { status: 400 }
      );
    }

    const derivedSubjectFromRules =
      selectedGrammarRules.length > 0
        ? selectedGrammarRules.length <= 2
          ? selectedGrammarRules
              .map((rule) => rule.split(' › ').slice(-2).join(' — '))
              .join(' & ')
          : `${selectedGrammarRules[0].split(' › ').slice(-2).join(' — ')} + ${
              selectedGrammarRules.length - 1
            } more rules`
        : '';

    const finalSubject = subject || derivedSubjectFromRules || prompt.slice(0, 60);
    const finalPrompt =
      prompt ||
      (selectedGrammarRules.length > 0
        ? `Generate targeted grammar exercises covering these exact ${learningLanguage} rules: ${selectedGrammarRules.join('; ')}.`
        : finalSubject);

    const requestPayload: GenerateTestRequest = {
      subject: finalSubject,
      prompt: finalPrompt,
      learningLanguage,
      speakingLanguage,
      level,
      totalQuestions,
      defaultViewCount,
      vocabularyText,
      includeExceptions,
      selectedGrammarRules: selectedGrammarRules.length > 0 ? selectedGrammarRules : undefined,
      aiProvider,
      geminiModel,
      openrouterModel,
      generationMode,
    };

    if (aiProvider === 'openrouter') {
      const test = await generateGrammarTestOpenRouter(requestPayload);
      await saveTestToDisk(test);

      return NextResponse.json({
        mode: 'instant',
        test,
        sharePath: `/test/${test.id}`,
      });
    }

    if (generationMode === 'batch') {
      try {
        const batchJob = await submitGrammarTestBatch(requestPayload);
        return NextResponse.json({
          mode: 'batch',
          batchJob,
        });
      } catch (batchErr) {
        if (isBatchUnavailableError(batchErr)) {
          console.warn(
            'Gemini Batch API unavailable for this key; falling back to Instant mode:',
            batchErr instanceof Error ? batchErr.message : batchErr
          );
          const fallbackTest = await generateGrammarTestInstant({
            ...requestPayload,
            generationMode: 'instant',
          });
          await saveTestToDisk(fallbackTest);
          return NextResponse.json({
            mode: 'instant',
            test: fallbackTest,
            sharePath: `/test/${fallbackTest.id}`,
            fallbackNotice:
              'Gemini Batch API requires a billed Google Cloud project for this API key, so this test was generated using Instant mode instead.',
          });
        }
        throw batchErr;
      }
    }

    const test = await generateGrammarTestInstant(requestPayload);
    await saveTestToDisk(test);

    return NextResponse.json({
      mode: 'instant',
      test,
      sharePath: `/test/${test.id}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate grammar test.';
    console.error('Error generating grammar test:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
