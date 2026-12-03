import { NextRequest, NextResponse } from 'next/server';
import {
  generateGrammarTestInstant,
  resolveGeminiModel,
  submitGrammarTestBatch,
} from '@/lib/ai-generator';
import { saveTestToDisk } from '@/lib/storage';
import { CEFRLevel, GenerateTestRequest, GenerationMode } from '@/lib/types';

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
    const geminiModel = resolveGeminiModel(body.geminiModel);
    const generationMode: GenerationMode =
      body.generationMode === 'instant' ? 'instant' : 'batch';

    if (!subject && !prompt) {
      return NextResponse.json(
        { error: 'Please provide a grammar subject or prompt describing what to test.' },
        { status: 400 }
      );
    }
    if (!learningLanguage || !speakingLanguage) {
      return NextResponse.json(
        { error: 'Please select both a learning language and a speaking language.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(totalQuestions) || totalQuestions < 3 || totalQuestions > 40) {
      return NextResponse.json(
        { error: 'Total questions must be between 3 and 40.' },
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

    const requestPayload: GenerateTestRequest = {
      subject: subject || prompt.slice(0, 60),
      prompt: prompt || subject,
      learningLanguage,
      speakingLanguage,
      level,
      totalQuestions,
      defaultViewCount,
      vocabularyText,
      includeExceptions,
      geminiModel,
      generationMode,
    };

    if (generationMode === 'batch') {
      const batchJob = await submitGrammarTestBatch(requestPayload);
      return NextResponse.json({
        mode: 'batch',
        batchJob,
      });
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
