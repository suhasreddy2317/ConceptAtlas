import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Send,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { KnowledgeBase, QueryResult } from '../types/kb';

interface AskReasonConsoleProps {
  kb: KnowledgeBase;
  suggestedQuestions: string[];
  currentResult: QueryResult | null;
  history: QueryResult[];
  onAskQuestion: (question: string) => void;
  onSelectHistoryItem: (result: QueryResult) => void;
  onFocusNode: (nodeId: string) => void;
}

export const AskReasonConsole: React.FC<AskReasonConsoleProps> = ({
  kb,
  suggestedQuestions,
  currentResult,
  history,
  onAskQuestion,
  onSelectHistoryItem,
  onFocusNode,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onAskQuestion(input.trim());
  };

  const renderStatusBadge = (status: QueryResult['status']) => {
    if (status === 'answered') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Direct Knowledge Graph Match
        </span>
      );
    }
    if (status === 'inferred') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <Zap className="w-3.5 h-3.5" />
          Forward-Chaining &amp; Multi-Hop Inference
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
        <AlertTriangle className="w-3.5 h-3.5" />
        Insufficient Knowledge in KB
      </span>
    );
  };

  return (
    <div className="flex flex-col h-full glass-surface text-[#10243A] dark:text-slate-100">
      {/* Question Composer */}
      <div className="px-5 py-4 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 space-y-3">
        <div>
          <div className="text-sm font-semibold text-[#10243A] dark:text-slate-50">
            Symbolic Question Processing &amp; Reasoning
          </div>
          <div className="text-xs text-[#526B80] dark:text-slate-400 mt-0.5">
            {kb.documentTitle} · Deterministic query parser + BFS path &amp; rule search
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question (e.g., What happens if… / How does X relate to Y?)"
            className="flex-1 px-3.5 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100 placeholder:text-[#526B80]/70 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 shadow-md shadow-cyan-500/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Reason
          </button>
        </form>

        {/* Suggested Queries */}
        {suggestedQuestions.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[#526B80] dark:text-slate-400">
              Sample Symbolic Queries
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setInput(q);
                    onAskQuestion(q);
                  }}
                  className="text-left px-2.5 py-1 rounded-lg glass-card hover:border-[#08BFD2]/60 hover:text-[#0891B2] dark:hover:text-cyan-300 text-[11px] text-[#10243A]/85 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Reasoning Output & Multi-Hop Proof Timeline */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {!currentResult ? (
          <div className="py-10 text-center space-y-2">
            <GitBranch className="w-7 h-7 text-[#0891B2]/75 dark:text-cyan-400/70 mx-auto" />
            <div className="text-sm font-medium text-[#10243A] dark:text-slate-200">
              Ready to reason over {kb.stats.totalNodes} Knowledge Graph nodes
            </div>
            <p className="text-xs text-[#526B80] dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
              Select a sample query above or enter any question to trace forward-chaining derivations directly on the 3D constellation.
            </p>
          </div>
        ) : (
          <motion.div
            key={currentResult.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {/* Synthesized Answer Card */}
            <div className="p-4 rounded-2xl glass-elevated space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                {renderStatusBadge(currentResult.status)}
                <span className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
                  {currentResult.hopDepth} {currentResult.hopDepth === 1 ? 'hop' : 'hops'} ·{' '}
                  {currentResult.latencyMs} ms
                </span>
              </div>

              <div className="text-xs font-medium text-[#526B80] dark:text-slate-400">
                Query: {currentResult.rawQuestion}
              </div>

              <div className="text-sm text-[#10243A] dark:text-slate-50 leading-relaxed font-medium">
                {currentResult.answerText}
              </div>

              <div className="pt-2 border-t border-[rgba(65,150,180,0.2)] dark:border-white/10 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                <span>Intent: {currentResult.goalQuery.intent}</span>
                {currentResult.goalQuery.subjectTerm && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Subject: {currentResult.goalQuery.subjectTerm}</span>
                  </>
                )}
                {currentResult.goalQuery.objectTerm && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Target: {currentResult.goalQuery.objectTerm}</span>
                  </>
                )}
              </div>
            </div>

            {/* Visual Multi-Hop Reasoning Timeline */}
            {currentResult.reasoningPaths.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#10243A] dark:text-slate-300">
                  Graph Search Path (BFS Shortest Derivation)
                </div>
                {currentResult.reasoningPaths.map((path, pIdx) => (
                  <div key={pIdx} className="p-4 rounded-2xl glass-card">
                    <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#08BFD2]/45 dark:before:bg-cyan-500/35">
                      {path.triples.map((t, idx) => (
                        <div key={t.id} className="relative">
                          <span className="absolute -left-5 top-1 w-3.5 h-3.5 rounded-full bg-cyan-500/18 border border-[#08BFD2] dark:border-cyan-400 flex items-center justify-center text-[9px] font-mono font-bold text-[#0891B2] dark:text-cyan-300">
                            {idx + 1}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                            <button
                              type="button"
                              onClick={() => onFocusNode(t.subjectId)}
                              className="px-2 py-0.5 rounded-md bg-cyan-500/14 text-[#0891B2] dark:text-cyan-300 hover:underline font-medium text-left cursor-pointer"
                            >
                              {t.subjectLabel}
                            </button>
                            <ArrowRight className="w-3 h-3 text-[#526B80] dark:text-slate-400 shrink-0" />
                            <span
                              className={
                                t.isInferred
                                  ? 'text-[#B45309] dark:text-amber-300'
                                  : 'text-[#526B80] dark:text-slate-400'
                              }
                            >
                              [{t.predicate}]
                            </span>
                            <ArrowRight className="w-3 h-3 text-[#526B80] dark:text-slate-400 shrink-0" />
                            <button
                              type="button"
                              onClick={() => onFocusNode(t.objectId)}
                              className="px-2 py-0.5 rounded-md bg-emerald-500/14 text-[#047857] dark:text-emerald-300 hover:underline font-medium text-left cursor-pointer"
                            >
                              {t.objectLabel}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Forward-Chaining Proof Steps */}
            {currentResult.proofSteps.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#B45309] dark:text-amber-300">
                  Forward-Chaining Proof Trace ({currentResult.proofSteps.length} rules fired)
                </div>
                <div className="space-y-2">
                  {currentResult.proofSteps.map((step, idx) => (
                    <div
                      key={`${step.ruleId}-${idx}`}
                      className="p-3.5 rounded-xl glass-card border-amber-500/35 space-y-1.5"
                    >
                      <div className="text-[11px] font-semibold text-[#B45309] dark:text-amber-300">
                        Step {idx + 1}: {step.ruleName}
                      </div>
                      <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 leading-relaxed">
                        Premises:{' '}
                        {step.matchedPremises
                          .map((p) => `(${p.subjectLabel} ${p.predicate} ${p.objectLabel})`)
                          .join(' ∧ ')}
                      </div>
                      <div className="text-xs font-mono text-[#047857] dark:text-emerald-300">
                        Derived: ({step.derivedTriple.subjectLabel}{' '}
                        {step.derivedTriple.predicate} {step.derivedTriple.objectLabel})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Source Document Provenance */}
            {currentResult.sourceClauses.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#10243A] dark:text-slate-300">
                  Source Document Provenance
                </div>
                <div className="p-3.5 rounded-xl glass-card space-y-1.5">
                  {currentResult.sourceClauses.map((clause, idx) => (
                    <div
                      key={idx}
                      className="text-xs font-mono text-[#526B80] dark:text-slate-400 leading-relaxed"
                    >
                      {idx + 1}. {clause}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Recent Queries */}
        {history.length > 1 && (
          <div className="pt-4 border-t border-[rgba(65,150,180,0.22)] dark:border-white/10 space-y-2">
            <div className="text-xs font-medium text-[#526B80] dark:text-slate-400">
              Recent Queries
            </div>
            <div className="space-y-1.5">
              {history.slice(1, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHistoryItem(item)}
                  className="w-full text-left px-3 py-2 rounded-xl glass-card hover:border-[#08BFD2]/50 text-xs text-[#10243A] dark:text-slate-300 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{item.rawQuestion}</span>
                  <span className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 shrink-0 tabular-nums">
                    {item.hopDepth}h
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
