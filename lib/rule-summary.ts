import { GrammarQuestion, GrammarRuleSummary } from './types';

export interface CanonicalRuleGroup {
  id: string;
  label: string;
}

/**
 * Collapses fine-grained selected leaf paths (e.g. "Cases › Genitive › Masculine"
 * and "Cases › Genitive › Plural") into distinct parent grammar rules so the AI
 * generates one concise, reusable summary per rule across all parallel batches.
 */
export function deriveCanonicalRuleGroups(selectedGrammarRules?: string[]): CanonicalRuleGroup[] {
  if (!Array.isArray(selectedGrammarRules) || selectedGrammarRules.length === 0) {
    return [];
  }

  const seenLabels = new Map<string, string>();
  for (const rawPath of selectedGrammarRules) {
    const parts = rawPath
      .split(' › ')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) continue;

    // Strip the deepest leaf (e.g. gender/number/person) when path depth >= 3 so
    // sibling sub-rules share one parent rule summary (e.g. "Genitive Case" or "Pa'al › Present Tense").
    const groupLabel =
      parts.length >= 3 ? parts.slice(1, -1).join(' — ') : parts.join(' — ');

    const normalizedKey = groupLabel.toLowerCase();
    if (!seenLabels.has(normalizedKey)) {
      seenLabels.set(normalizedKey, groupLabel);
    }
  }

  return Array.from(seenLabels.values())
    .slice(0, 8)
    .map((label, idx) => ({
      id: `rule_${idx + 1}`,
      label,
    }));
}

function tokenizeForMatch(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff]+/i)
      .filter((tok) => tok.length >= 3)
  );
}

/**
 * Finds the best matching test-level GrammarRuleSummary for a given question.
 * Reuses the summaries written once for the test without duplicating data per question.
 */
export function findRuleSummaryForQuestion(
  summaries: GrammarRuleSummary[] | undefined,
  question: GrammarQuestion
): GrammarRuleSummary | null {
  if (!Array.isArray(summaries) || summaries.length === 0) {
    return null;
  }

  if (summaries.length === 1) {
    return summaries[0];
  }

  const qRuleId = (question.ruleId ?? '').trim().toLowerCase();
  if (qRuleId) {
    const exact = summaries.find((s) => s.id.trim().toLowerCase() === qRuleId);
    if (exact) return exact;
  }

  // Fallback: token overlap between question ruleId / grammarNote and summary id / title
  const needleTokens = tokenizeForMatch(`${question.ruleId ?? ''} ${question.grammarNote ?? ''}`);
  if (needleTokens.size > 0) {
    let best: GrammarRuleSummary | null = null;
    let bestScore = 0;
    for (const summary of summaries) {
      const hayTokens = tokenizeForMatch(`${summary.id} ${summary.title}`);
      let overlap = 0;
      for (const tok of needleTokens) {
        if (hayTokens.has(tok)) overlap += 1;
      }
      if (overlap > bestScore) {
        bestScore = overlap;
        best = summary;
      }
    }
    if (best && bestScore > 0) {
      return best;
    }
  }

  return summaries[0];
}
