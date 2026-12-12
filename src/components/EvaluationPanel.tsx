import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Play,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  BenchmarkQuestion,
  EvaluationRun,
  KnowledgeBase,
  QueryResult,
} from '../types/kb';

interface EvaluationPanelProps {
  kb: KnowledgeBase;
  questions: BenchmarkQuestion[];
  evaluationRun: EvaluationRun | null;
  onRunEvaluation: () => void;
  onAddCustomBenchmark: (q: BenchmarkQuestion) => void;
  onInspectIn3D: (result: QueryResult) => void;
}

export const EvaluationPanel: React.FC<EvaluationPanelProps> = ({
  kb,
  questions,
  evaluationRun,
  onRunEvaluation,
  onAddCustomBenchmark,
  onInspectIn3D,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newType, setNewType] =
    useState<BenchmarkQuestion['reasoningType']>('Forward-Chaining Rule');

  const categoryBreakdown = useMemo(() => {
    if (!evaluationRun || evaluationRun.results.length === 0) return [];
    const groups = new Map<
      BenchmarkQuestion['reasoningType'],
      { total: number; passed: number; f1Sum: number }
    >();
    for (const r of evaluationRun.results) {
      const entry = groups.get(r.reasoningType) ?? { total: 0, passed: 0, f1Sum: 0 };
      entry.total += 1;
      if (r.passed) entry.passed += 1;
      entry.f1Sum += r.f1Score;
      groups.set(r.reasoningType, entry);
    }
    return Array.from(groups.entries()).map(([type, stat]) => ({
      type,
      total: stat.total,
      passed: stat.passed,
      passRate: Math.round((stat.passed / stat.total) * 100),
      meanF1: Math.round((stat.f1Sum / stat.total) * 100),
    }));
  }, [evaluationRun]);

  const handleAddCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim() || !newKeywords.trim()) return;
    const keywords = newKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    onAddCustomBenchmark({
      id: `custom-bq-${Date.now()}`,
      question: newQuestion.trim(),
      expectedKeywords: keywords,
      expectedAnswerSummary: newSummary.trim() || keywords.join(', '),
      expectedStatus: 'inferred',
      reasoningType: newType,
      minExpectedHops: 1,
    });
    setNewQuestion('');
    setNewKeywords('');
    setNewSummary('');
    setShowAddForm(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#10243A] dark:text-slate-50">
            System Answer Generation &amp; Benchmark Evaluation
          </h1>
          <p className="text-sm text-[#526B80] dark:text-slate-400 mt-1">
            Automated evaluation over {kb.documentTitle} · {questions.length} benchmark cases · Zero-hallucination verification
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#10243A] dark:text-slate-200 glass-elevated hover:border-[#08BFD2]/55 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Test Case
          </button>
          <button
            type="button"
            onClick={onRunEvaluation}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 shadow-md shadow-cyan-500/20 transition-all whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Run Benchmark Suite
          </button>
        </div>
      </div>

      {/* Add Custom Benchmark Test Case */}
      {showAddForm && (
        <form onSubmit={handleAddCase} className="p-5 rounded-2xl glass-elevated space-y-4">
          <div className="text-sm font-semibold text-[#10243A] dark:text-slate-100">
            Add Custom Ground-Truth Evaluation Case
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1.5">
                Question
              </label>
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="e.g., Does Raft Consensus require Quorum Agreement?"
                className="w-full px-3 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1.5">
                Expected Keywords (comma-separated)
              </label>
              <input
                type="text"
                value={newKeywords}
                onChange={(e) => setNewKeywords(e.target.value)}
                placeholder="e.g., Quorum Agreement, Yes"
                className="w-full px-3 py-2 rounded-lg glass-input text-xs font-mono text-[#10243A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1.5">
                Expected Answer Summary
              </label>
              <input
                type="text"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="Optional reference answer text"
                className="w-full px-3 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1.5">
                Reasoning Category
              </label>
              <select
                value={newType}
                onChange={(e) =>
                  setNewType(e.target.value as BenchmarkQuestion['reasoningType'])
                }
                className="w-full px-3 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100"
              >
                <option value="Direct Lookup">Direct Lookup</option>
                <option value="Taxonomic Inheritance">Taxonomic Inheritance</option>
                <option value="Multi-Hop Search">Multi-Hop Search</option>
                <option value="Forward-Chaining Rule">Forward-Chaining Rule</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-[#526B80] dark:text-slate-400 hover:text-[#10243A] dark:hover:text-slate-200 glass-card cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-xs font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 cursor-pointer"
            >
              Save &amp; Evaluate
            </button>
          </div>
        </form>
      )}

      {/* Quantitative Metrics Row with Visual Progress Gauges */}
      {evaluationRun && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#10B981]/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs text-[#526B80] dark:text-slate-400">Pass Accuracy</div>
              <div className="mt-1.5 text-2xl font-mono font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                {(evaluationRun.accuracy * 100).toFixed(1)}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
                {evaluationRun.passedCount} / {evaluationRun.totalQuestions} passed
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#10B981]"
                style={{ width: `${Math.round(evaluationRun.accuracy * 100)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#08BFD2]/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs text-[#526B80] dark:text-slate-400">Mean Precision</div>
              <div className="mt-1.5 text-2xl font-mono font-semibold text-[#10243A] dark:text-slate-100 tabular-nums">
                {(evaluationRun.meanPrecision * 100).toFixed(1)}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                Grounded terms
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#08BFD2]"
                style={{ width: `${Math.round(evaluationRun.meanPrecision * 100)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-sky-500/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs text-[#526B80] dark:text-slate-400">Mean Recall</div>
              <div className="mt-1.5 text-2xl font-mono font-semibold text-[#10243A] dark:text-slate-100 tabular-nums">
                {(evaluationRun.meanRecall * 100).toFixed(1)}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                Expected facts hit
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500"
                style={{ width: `${Math.round(evaluationRun.meanRecall * 100)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#42DCCB]/75 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs text-[#526B80] dark:text-slate-400">Harmonic F1</div>
              <div className="mt-1.5 text-2xl font-mono font-semibold text-[#0891B2] dark:text-cyan-400 tabular-nums">
                {(evaluationRun.meanF1 * 100).toFixed(1)}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                Composite score
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#08BFD2] to-[#42DCCB]"
                style={{ width: `${Math.round(evaluationRun.meanF1 * 100)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#E9B83F]/75 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs text-[#526B80] dark:text-slate-400">
                Mean Inference Depth
              </div>
              <div className="mt-1.5 text-2xl font-mono font-semibold text-[#D97706] dark:text-amber-400 tabular-nums">
                {evaluationRun.meanHopDepth}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                Hops per query
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-500"
                style={{
                  width: `${Math.min(100, Math.round((evaluationRun.meanHopDepth / 4) * 100))}%`,
                }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#10B981]/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-xs text-[#526B80] dark:text-slate-400">Proof Traceability</div>
              <div className="mt-1.5 text-2xl font-mono font-semibold text-[#10243A] dark:text-slate-100 tabular-nums">
                {(evaluationRun.traceabilityRate * 100).toFixed(1)}%
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
                {evaluationRun.totalLatencyMs} ms total
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#10B981]"
                style={{ width: `${Math.round(evaluationRun.traceabilityRate * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Reasoning Category Breakdown */}
      {categoryBreakdown.length > 0 && (
        <div className="p-5 rounded-2xl glass-surface space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#10243A] dark:text-slate-100">
              Accuracy Breakdown by Symbolic Reasoning Technique
            </h2>
            <span className="text-[11px] font-mono text-[#526B80] dark:text-slate-400">
              Real-time per-category F1 &amp; pass rate
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {categoryBreakdown.map((item) => (
              <div key={item.type} className="p-3.5 rounded-xl glass-card space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#10243A] dark:text-slate-100">
                  <span className="truncate">{item.type}</span>
                  <span className="font-mono text-[#047857] dark:text-emerald-400 shrink-0 tabular-nums">
                    {item.passed}/{item.total}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#08BFD2] to-[#10B981]"
                    style={{ width: `${item.passRate}%` }}
                  />
                </div>
                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
                  Pass {item.passRate}% · Mean F1 {item.meanF1}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Evaluation Criteria Legend */}
      <div className="p-4 rounded-2xl glass-surface grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#526B80] dark:text-slate-300">
        <div>
          <span className="font-semibold text-[#10243A] dark:text-slate-100">
            Criterion 1 · Keyword Recall:
          </span>{' '}
          Measures whether every ground-truth entity or consequent required by the test prompt appears in the derived answer.
        </div>
        <div>
          <span className="font-semibold text-[#10243A] dark:text-slate-100">
            Criterion 2 · Grounded Precision &amp; F1:
          </span>{' '}
          Measures how tightly the synthesized answer stays grounded in expected KB propositions without extraneous noise.
        </div>
        <div>
          <span className="font-semibold text-[#10243A] dark:text-slate-100">
            Criterion 3 · Formal Traceability:
          </span>{' '}
          Verifies that each non-empty answer links back to explicit document clauses, graph paths, or fired forward-chaining rules.
        </div>
      </div>

      {/* Benchmark Results Audit Table */}
      {!evaluationRun || evaluationRun.results.length === 0 ? (
        <div className="p-10 rounded-2xl glass-surface text-center text-sm text-[#526B80] dark:text-slate-400">
          No benchmark questions are defined for this custom document yet. Click &ldquo;Add Test Case&rdquo; above to define ground-truth evaluation criteria.
        </div>
      ) : (
        <div className="rounded-2xl glass-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 text-[11px] font-mono text-[#526B80] dark:text-slate-400 bg-[#DCEFF8]/80 dark:bg-black/25">
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">Test Question</th>
                  <th className="py-3 px-4">Reasoning Technique</th>
                  <th className="py-3 px-4 text-right">Hops</th>
                  <th className="py-3 px-4 text-right">F1</th>
                  <th className="py-3 px-4 text-right">Time</th>
                  <th className="py-3 px-4 text-right">3D Trace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(65,150,180,0.18)] dark:divide-white/10 text-xs">
                {evaluationRun.results.map((row) => {
                  const isExpanded = expandedId === row.questionId;
                  return (
                    <React.Fragment key={row.questionId}>
                      <tr className="hover:bg-cyan-500/8 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {row.passed ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#047857] dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Pass
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-medium text-rose-700 dark:text-rose-400">
                              <XCircle className="w-3.5 h-3.5" />
                              Fail
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : row.questionId)
                            }
                            className="inline-flex items-center gap-1.5 text-left font-medium text-[#10243A] dark:text-slate-100 hover:text-[#0891B2] dark:hover:text-cyan-300 cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-[#526B80] dark:text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-[#526B80] dark:text-slate-400 shrink-0" />
                            )}
                            <span>{row.question}</span>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-[#526B80] dark:text-slate-300 whitespace-nowrap">
                          {row.reasoningType}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#B45309] dark:text-amber-300">
                          {row.hopDepth}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#10243A] dark:text-slate-200">
                          {(row.f1Score * 100).toFixed(0)}%
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#526B80] dark:text-slate-400">
                          {row.latencyMs}ms
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectIn3D(row.queryResult)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#0891B2] dark:text-cyan-300 glass-elevated hover:border-[#08BFD2]/60 transition-colors cursor-pointer"
                          >
                            <Compass className="w-3 h-3" />
                            Inspect
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#DCEFF8]/55 dark:bg-black/25">
                          <td colSpan={7} className="px-6 py-4 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 mb-1">
                                  Expected Reference
                                </div>
                                <div className="text-xs text-[#526B80] dark:text-slate-300 leading-relaxed">
                                  {row.expectedSummary}
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] font-mono text-[#0891B2] dark:text-cyan-400 mb-1">
                                  Derived System Answer
                                </div>
                                <div className="text-xs text-[#10243A] dark:text-slate-100 leading-relaxed">
                                  {row.actualAnswer}
                                </div>
                              </div>
                            </div>
                            {row.queryResult.sourceClauses.length > 0 && (
                              <div>
                                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 mb-1">
                                  Supporting KB Provenance
                                </div>
                                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 space-y-0.5">
                                  {row.queryResult.sourceClauses.map((c, idx) => (
                                    <div key={idx}>• {c}</div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
