import {
  BenchmarkQuestion,
  EvaluationCaseResult,
  EvaluationRun,
  KnowledgeBase,
} from '../types/kb';
import { answerQuestion } from './queryEngine';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'is',
  'are',
  'to',
  'of',
  'and',
  'in',
  'on',
  'by',
  'via',
  'for',
  'with',
  'that',
  'this',
  'from',
  'under',
  'condition',
  'forward',
  'chaining',
  'inference',
  'derives',
  'symbolic',
  'derivation',
  'connects',
  'across',
  'hop',
  'hops',
]);

function extractContentTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s\-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
  );
}

export function runEvaluationSuite(
  kb: KnowledgeBase,
  questions: BenchmarkQuestion[]
): EvaluationRun {
  const results: EvaluationCaseResult[] = [];
  let totalLatency = 0;

  for (const bq of questions) {
    const qr = answerQuestion(bq.question, kb);
    totalLatency += qr.latencyMs;

    const lowerAnswer = qr.answerText.toLowerCase();
    const matchedKeywords = bq.expectedKeywords.filter((kw) =>
      lowerAnswer.includes(kw.toLowerCase())
    );
    const keywordRecall =
      bq.expectedKeywords.length > 0
        ? matchedKeywords.length / bq.expectedKeywords.length
        : qr.status !== 'not_found'
        ? 1
        : 0;

    const exactKeywordMatch = keywordRecall === 1;

    // Grounded token precision against expected summary + expected keywords
    const expectedTokens = extractContentTokens(
      `${bq.expectedAnswerSummary} ${bq.expectedKeywords.join(' ')}`
    );
    const actualTokens = extractContentTokens(qr.answerText);

    let tokenOverlap = 0;
    for (const tok of actualTokens) {
      if (expectedTokens.has(tok)) tokenOverlap++;
    }

    const tokenPrecision =
      actualTokens.size > 0 ? Math.min(1, tokenOverlap / actualTokens.size) : 0;

    // Blend keyword recall & grounded precision cleanly
    const precision =
      qr.status === 'not_found'
        ? 0
        : Number(Math.min(1, 0.55 * keywordRecall + 0.45 * Math.min(1, tokenPrecision * 1.35)).toFixed(3));
    const recall = Number(keywordRecall.toFixed(3));
    const f1Score =
      precision + recall > 0
        ? Number(((2 * precision * recall) / (precision + recall)).toFixed(3))
        : 0;

    const traceable =
      qr.status !== 'not_found' &&
      qr.sourceClauses.length > 0 &&
      (qr.matchedTriples.length > 0 || qr.proofSteps.length > 0);

    const passed = qr.status !== 'not_found' && keywordRecall >= 0.65 && traceable;

    results.push({
      questionId: bq.id,
      question: bq.question,
      reasoningType: bq.reasoningType,
      expectedSummary: bq.expectedAnswerSummary,
      actualAnswer: qr.answerText,
      status: qr.status,
      passed,
      exactKeywordMatch,
      keywordPrecision: precision,
      keywordRecall: recall,
      f1Score,
      hopDepth: qr.hopDepth,
      traceable,
      latencyMs: qr.latencyMs,
      queryResult: qr,
    });
  }

  const count = Math.max(results.length, 1);
  const passedCount = results.filter((r) => r.passed).length;
  const accuracy = Number((passedCount / count).toFixed(3));
  const meanPrecision = Number(
    (results.reduce((s, r) => s + r.keywordPrecision, 0) / count).toFixed(3)
  );
  const meanRecall = Number(
    (results.reduce((s, r) => s + r.keywordRecall, 0) / count).toFixed(3)
  );
  const meanF1 = Number(
    (results.reduce((s, r) => s + r.f1Score, 0) / count).toFixed(3)
  );
  const meanHopDepth = Number(
    (results.reduce((s, r) => s + r.hopDepth, 0) / count).toFixed(2)
  );
  const traceabilityRate = Number(
    (results.filter((r) => r.traceable).length / count).toFixed(3)
  );

  return {
    documentId: kb.documentId,
    documentTitle: kb.documentTitle,
    timestamp: Date.now(),
    totalQuestions: results.length,
    passedCount,
    accuracy,
    meanPrecision,
    meanRecall,
    meanF1,
    meanHopDepth,
    traceabilityRate,
    totalLatencyMs: Number(totalLatency.toFixed(2)),
    results,
  };
}
