import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { KnowledgeBase, ProductionRule, StoredDocumentState } from '../types/kb';
import { normalizeKey, parseClauseToPattern } from '../engine/symbolicParser';
import { ExportMenu } from './ExportMenu';

interface KnowledgeBaseConsoleProps {
  docState: StoredDocumentState;
  kb: KnowledgeBase;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onAddCustomTriple: (triple: { subject: string; predicate: string; object: string }) => void;
  onAddCustomRule: (rule: ProductionRule) => void;
}

type InspectorTab = 'triples' | 'entities' | 'rules' | 'axiom';
type TripleFilter = 'all' | 'explicit' | 'inferred';

export const KnowledgeBaseConsole: React.FC<KnowledgeBaseConsoleProps> = ({
  docState,
  kb,
  selectedNodeId,
  onSelectNode,
  onAddCustomTriple,
  onAddCustomRule,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('triples');
  const [tripleFilter, setTripleFilter] = useState<TripleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [axiomMode, setAxiomMode] = useState<'fact' | 'rule'>('fact');
  const [factSubject, setFactSubject] = useState('');
  const [factPredicate, setFactPredicate] = useState('requires');
  const [factObject, setFactObject] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [ruleIf, setRuleIf] = useState('');
  const [ruleThen, setRuleThen] = useState('');
  const [axiomError, setAxiomError] = useState<string | null>(null);

  const selectedNode = useMemo(
    () => kb.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [kb.nodes, selectedNodeId]
  );

  const filteredTriples = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return kb.triples.filter((t) => {
      if (tripleFilter === 'explicit' && t.isInferred) return false;
      if (tripleFilter === 'inferred' && !t.isInferred) return false;
      if (selectedNodeId && t.subjectId !== selectedNodeId && t.objectId !== selectedNodeId) {
        return false;
      }
      if (!q) return true;
      return (
        t.subjectLabel.toLowerCase().includes(q) ||
        t.predicate.toLowerCase().includes(q) ||
        t.objectLabel.toLowerCase().includes(q)
      );
    });
  }, [kb.triples, tripleFilter, searchQuery, selectedNodeId]);

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return kb.nodes.filter(
      (n) =>
        !q ||
        n.label.toLowerCase().includes(q) ||
        Object.keys(n.attributes).some((k) => k.toLowerCase().includes(q))
    );
  }, [kb.nodes, searchQuery]);

  const handleCreateAxiom = (e: React.FormEvent) => {
    e.preventDefault();
    setAxiomError(null);

    if (axiomMode === 'fact') {
      if (!factSubject.trim() || !factPredicate.trim() || !factObject.trim()) {
        setAxiomError('Please enter Subject, Predicate, and Object.');
        return;
      }
      onAddCustomTriple({
        subject: factSubject.trim(),
        predicate: factPredicate.trim(),
        object: factObject.trim(),
      });
      setFactSubject('');
      setFactObject('');
      setActiveTab('triples');
    } else {
      if (!ruleIf.trim() || !ruleThen.trim()) {
        setAxiomError('Please specify both IF antecedent and THEN consequent clauses.');
        return;
      }
      const antecedents = ruleIf
        .split(/\s+AND\s+/i)
        .map((c) => parseClauseToPattern(c))
        .filter((p): p is NonNullable<typeof p> => p !== null);
      const consequent = parseClauseToPattern(ruleThen);
      if (antecedents.length === 0 || !consequent) {
        setAxiomError(
          'Could not parse rule clauses. Use patterns like "X requires Y" or "Event occurs".'
        );
        return;
      }
      onAddCustomRule({
        id: `rule-user-${Date.now()}`,
        name: ruleName.trim() || `User Rule (${normalizeKey(ruleIf).slice(0, 18)})`,
        antecedents,
        consequent,
        sourceSentence: `IF ${ruleIf.trim()} THEN ${ruleThen.trim()}`,
      });
      setRuleName('');
      setRuleIf('');
      setRuleThen('');
      setActiveTab('rules');
    }
  };

  return (
    <div className="flex flex-col h-full glass-surface text-[#10243A] dark:text-slate-100">
      {/* Semantic Corpus Summary & Sub-Navigation */}
      <div className="px-5 py-4 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <div className="text-sm font-semibold text-[#10243A] dark:text-slate-50 truncate">
              {kb.documentTitle}
            </div>
            <span className="text-[10px] font-mono text-[#0891B2] dark:text-cyan-400 px-1.5 py-0.5 rounded bg-[#08BFD2]/10 shrink-0">
              {kb.format.toUpperCase()}
            </span>
          </div>
          <ExportMenu docState={docState} kb={kb} compact align="right" />
        </div>

        {/* Compact 2x2 Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
          <div className="px-3 py-2 rounded-xl glass-elevated flex items-center justify-between">
            <span className="text-[11px] text-[#526B80] dark:text-slate-400">Nodes</span>
            <span className="text-xs font-mono font-semibold text-[#10243A] dark:text-slate-100 tabular-nums">
              {kb.stats.totalNodes}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl glass-elevated flex items-center justify-between">
            <span className="text-[11px] text-[#526B80] dark:text-slate-400">Explicit</span>
            <span className="text-xs font-mono font-semibold text-[#0891B2] dark:text-cyan-400 tabular-nums">
              {kb.stats.explicitTriples}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl glass-elevated flex items-center justify-between">
            <span className="text-[11px] text-[#526B80] dark:text-slate-400">Inferred</span>
            <span className="text-xs font-mono font-semibold text-[#B45309] dark:text-amber-400 tabular-nums">
              +{kb.stats.inferredTriples}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl glass-elevated flex items-center justify-between">
            <span className="text-[11px] text-[#526B80] dark:text-slate-400">Rules</span>
            <span className="text-xs font-mono font-semibold text-[#047857] dark:text-emerald-400 tabular-nums">
              {kb.stats.totalRules}
            </span>
          </div>
        </div>

        {/* Animated Segmented Sub-Navigation */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#DCEFF8]/80 dark:bg-black/40 border border-[rgba(65,150,180,0.24)] dark:border-white/10">
          {(
            [
              ['triples', 'Triples'],
              ['entities', 'Entities'],
              ['rules', 'Rules'],
              ['axiom', 'Add Axiom'],
            ] as const
          ).map(([id, label]) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0891B2] dark:text-cyan-200 font-semibold'
                    : 'text-[#526B80] dark:text-slate-400 hover:text-[#10243A] dark:hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="kb-active-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg glass-elevated dark:bg-[#162033] shadow-sm border border-[rgba(65,150,180,0.32)] dark:border-white/15"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Node Focus Banner */}
      {selectedNode && (
        <div className="px-5 py-3 bg-[#08BFD2]/12 border-b border-[#08BFD2]/35 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-[#0891B2] dark:text-cyan-400">
              Filtered to Selected Node · {selectedNode.category}
            </div>
            <div className="text-sm font-semibold text-[#10243A] dark:text-slate-50 truncate">
              {selectedNode.label}
            </div>
            {Object.keys(selectedNode.attributes).length > 0 && (
              <div className="mt-1.5 space-y-0.5 text-[11px] font-mono text-[#10243A]/85 dark:text-slate-300">
                {Object.entries(selectedNode.attributes)
                  .slice(0, 3)
                  .map(([k, vals]) => (
                    <div key={k} className="truncate">
                      <span className="text-[#526B80] dark:text-slate-400">{k}:</span>{' '}
                      {vals.join(', ')}
                    </div>
                  ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectNode(null)}
            className="px-2.5 py-1 text-[11px] font-medium text-[#10243A] dark:text-slate-200 hover:border-[#08BFD2]/55 glass-elevated rounded-lg shrink-0 cursor-pointer"
          >
            Clear Filter
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      {(activeTab === 'triples' || activeTab === 'entities') && (
        <div className="px-5 py-3 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#526B80] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'triples'
                  ? 'Filter triples by subject, predicate, or object…'
                  : 'Filter entities and frame properties…'
              }
              className="w-full pl-8 pr-3 py-1.5 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100 placeholder:text-[#526B80]/70 dark:placeholder:text-slate-500"
            />
          </div>

          {activeTab === 'triples' && (
            <div className="flex items-center gap-1.5">
              {(['all', 'explicit', 'inferred'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTripleFilter(mode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                    tripleFilter === mode
                      ? mode === 'inferred'
                        ? 'bg-amber-500/15 text-[#B45309] dark:text-amber-300 border-amber-500/45'
                        : 'glass-elevated dark:bg-[#162033] text-[#0891B2] dark:text-cyan-300 border-[rgba(65,150,180,0.38)] dark:border-white/20 shadow-xs'
                      : 'text-[#526B80] dark:text-slate-400 border-transparent hover:text-[#10243A] dark:hover:text-slate-200'
                  }`}
                >
                  {mode === 'all'
                    ? `All (${kb.triples.length})`
                    : mode === 'explicit'
                    ? `Explicit (${kb.stats.explicitTriples})`
                    : `Inferred (${kb.stats.inferredTriples})`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Scrollable Explorer Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
        {activeTab === 'triples' && (
          <>
            {filteredTriples.length === 0 ? (
              <div className="text-xs text-[#526B80] dark:text-slate-400 py-8 text-center">
                No matching triples in the Knowledge Base.
              </div>
            ) : (
              filteredTriples.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectNode(t.subjectId)}
                  className="w-full text-left p-3.5 rounded-xl glass-card hover:border-[#08BFD2]/55 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-xs ${
                          t.isInferred
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-[#08BFD2] dark:bg-cyan-400'
                        }`}
                      />
                      <span
                        className={
                          t.isInferred
                            ? 'text-[#B45309] dark:text-amber-400 font-medium'
                            : 'text-[#0891B2] dark:text-cyan-400 font-medium'
                        }
                      >
                        {t.isInferred ? `Inferred · Depth ${t.hopDepth}` : 'Explicit Fact'}
                      </span>
                    </span>
                    <span className="text-[#526B80] dark:text-slate-400 truncate">
                      {t.sectionTitle ?? 'Document'}
                    </span>
                  </div>

                  {/* Distinct Subject -> Predicate -> Object Tokens */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-[#DCEFF8]/85 dark:bg-white/10 border border-[rgba(65,150,180,0.2)] dark:border-transparent font-semibold text-[#10243A] dark:text-slate-100">
                      {t.subjectLabel}
                    </span>
                    <ArrowRight className="w-3 h-3 text-[#526B80] dark:text-slate-400 shrink-0" />
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        t.isInferred
                          ? 'text-[#B45309] dark:text-amber-300'
                          : 'text-[#0891B2] dark:text-cyan-300'
                      }`}
                    >
                      {t.predicate}
                    </span>
                    <ArrowRight className="w-3 h-3 text-[#526B80] dark:text-slate-400 shrink-0" />
                    <span className="px-2 py-0.5 rounded-md bg-[#DCEFF8]/85 dark:bg-white/10 border border-[rgba(65,150,180,0.2)] dark:border-transparent font-semibold text-[#10243A] dark:text-slate-100">
                      {t.objectLabel}
                    </span>
                  </div>

                  {t.ruleName && (
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#B45309] dark:text-amber-300/90">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>Derived via {t.ruleName}</span>
                    </div>
                  )}
                </button>
              ))
            )}
          </>
        )}

        {activeTab === 'entities' && (
          <>
            {filteredNodes.map((node) => {
              const attrEntries = Object.entries(node.attributes);
              const isSelected = node.id === selectedNodeId;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  className={`w-full text-left p-3.5 rounded-xl glass-card transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#08BFD2]/75 ring-1 ring-[#08BFD2]/35'
                      : 'hover:border-[#08BFD2]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#10243A] dark:text-slate-100">
                      <span
                        className={`w-2 h-2 rounded-xs ${
                          node.category === 'concept' || node.isInferredOnly
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-[#08BFD2] dark:bg-cyan-400'
                        }`}
                      />
                      {node.label}
                    </span>
                    <span className="text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                      {node.category}
                    </span>
                  </div>
                  {attrEntries.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-[rgba(65,150,180,0.2)] dark:border-white/10 space-y-1 text-[11px] font-mono text-[#10243A]/85 dark:text-slate-300">
                      {attrEntries.map(([k, vals]) => (
                        <div key={k}>
                          <span className="text-[#526B80] dark:text-slate-400">{k}:</span>{' '}
                          {vals.join(', ')}
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </>
        )}

        {activeTab === 'rules' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl glass-elevated text-xs text-[#526B80] dark:text-slate-300">
              <div className="font-semibold text-[#B45309] dark:text-amber-300">
                Built-In Ontological Axioms
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-[#526B80] dark:text-slate-400 space-y-1">
                <div>A1: (?x is_a ?c) ∧ (?c ?p ?o) → (?x ?p ?o)</div>
                <div>A2: (?a ?p ?b) ∧ (?b ?p ?c) → (?a ?p ?c)</div>
              </div>
            </div>

            {kb.rules.length === 0 ? (
              <div className="text-xs text-[#526B80] dark:text-slate-400 py-6 text-center">
                No explicit IF-THEN production rules extracted from this document. Use Add Axiom to define custom rules.
              </div>
            ) : (
              kb.rules.map((rule) => (
                <div key={rule.id} className="p-3.5 rounded-xl glass-card space-y-1.5">
                  <div className="text-xs font-semibold text-[#10243A] dark:text-slate-100">
                    {rule.name}
                  </div>
                  <div className="text-[11px] font-mono text-[#0891B2] dark:text-cyan-300">
                    IF{' '}
                    {rule.antecedents
                      .map((a) => `(${a.subject} ${a.predicate} ${a.object})`)
                      .join(' AND ')}
                  </div>
                  <div className="text-[11px] font-mono text-[#B45309] dark:text-amber-300">
                    THEN ({rule.consequent.subject} {rule.consequent.predicate}{' '}
                    {rule.consequent.object})
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'axiom' && (
          <form onSubmit={handleCreateAxiom} className="space-y-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAxiomMode('fact')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  axiomMode === 'fact'
                    ? 'bg-cyan-500/15 text-[#0891B2] dark:text-cyan-300 border-[#08BFD2]/55 dark:border-cyan-500/50'
                    : 'glass-card text-[#526B80] dark:text-slate-400'
                }`}
              >
                Add Triple Fact
              </button>
              <button
                type="button"
                onClick={() => setAxiomMode('rule')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  axiomMode === 'rule'
                    ? 'bg-amber-500/15 text-[#B45309] dark:text-amber-300 border-amber-500/50'
                    : 'glass-card text-[#526B80] dark:text-slate-400'
                }`}
              >
                Add IF-THEN Rule
              </button>
            </div>

            {axiomMode === 'fact' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1">
                    Subject Entity
                  </label>
                  <input
                    type="text"
                    value={factSubject}
                    onChange={(e) => setFactSubject(e.target.value)}
                    placeholder="e.g., Witness Node"
                    className="w-full px-3 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1">
                    Predicate
                  </label>
                  <input
                    type="text"
                    value={factPredicate}
                    onChange={(e) => setFactPredicate(e.target.value)}
                    placeholder="e.g., is_a, requires, triggers"
                    className="w-full px-3 py-2 rounded-lg glass-input text-xs font-mono text-[#10243A] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1">
                    Object Entity
                  </label>
                  <input
                    type="text"
                    value={factObject}
                    onChange={(e) => setFactObject(e.target.value)}
                    placeholder="e.g., Cluster Node"
                    className="w-full px-3 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1">
                    Rule Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="e.g., Emergency Fallback Rule"
                    className="w-full px-3 py-2 rounded-lg glass-input text-xs text-[#10243A] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1">
                    IF Antecedent(s) (join with AND)
                  </label>
                  <input
                    type="text"
                    value={ruleIf}
                    onChange={(e) => setRuleIf(e.target.value)}
                    placeholder="e.g., Leader Node fails"
                    className="w-full px-3 py-2 rounded-lg glass-input text-xs font-mono text-[#10243A] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#526B80] dark:text-slate-400 mb-1">
                    THEN Consequent
                  </label>
                  <input
                    type="text"
                    value={ruleThen}
                    onChange={(e) => setRuleThen(e.target.value)}
                    placeholder="e.g., Cluster Node triggers Leader Election"
                    className="w-full px-3 py-2 rounded-lg glass-input text-xs font-mono text-[#10243A] dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {axiomError && (
              <div className="text-xs text-rose-700 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {axiomError}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Assert &amp; Re-Run Forward Chaining
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
