import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  GitBranch,
  Layers,
  Network,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { KnowledgeBase } from '../types/kb';

interface JustificationPanelProps {
  kb: KnowledgeBase;
}

export const JustificationPanel: React.FC<JustificationPanelProps> = ({ kb }) => {
  const sectionCount = new Set(kb.nodes.flatMap((n) => n.sourceSections)).size;
  const pipelineStages = [
    {
      icon: FileText,
      label: 'Raw Document',
      value: `${kb.format.toUpperCase()}`,
      sub: `${sectionCount} sections parsed`,
      accent: 'text-slate-700 dark:text-slate-300',
    },
    {
      icon: Layers,
      label: 'Symbolic Parser',
      value: `${kb.stats.explicitTriples}`,
      sub: 'explicit SPO triples',
      accent: 'text-cyan-700 dark:text-cyan-400',
    },
    {
      icon: Zap,
      label: 'Forward Chainer',
      value: `+${kb.stats.inferredTriples}`,
      sub: `${kb.stats.saturationPasses} fixpoint passes`,
      accent: 'text-amber-700 dark:text-amber-400',
    },
    {
      icon: GitBranch,
      label: 'BFS Graph Search',
      value: `${kb.stats.totalNodes}`,
      sub: `${kb.stats.totalRules} active rules`,
      accent: 'text-sky-700 dark:text-sky-400',
    },
    {
      icon: ShieldCheck,
      label: 'Grounded Answer',
      value: '0 NLP',
      sub: '100% deterministic',
      accent: 'text-emerald-700 dark:text-emerald-400',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 pb-6">
        <h1 className="text-2xl font-semibold text-[#10243A] dark:text-slate-50">
          AI Technique Justification &amp; Symbolic Architecture
        </h1>
        <p className="text-sm text-[#526B80] dark:text-slate-400 mt-1.5 max-w-3xl leading-relaxed">
          Why Concept Atlas employs a Semantic Knowledge Graph, Forward-Chaining Production Rules, and Breadth-First Graph Search rather than Natural Language Processing (NLP) or Retrieval-Augmented Generation (RAG).
        </p>
      </div>

      {/* Visual Live Symbolic Architecture Pipeline */}
      <div className="p-5 rounded-2xl glass-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-[#10243A] dark:text-slate-100">
            Live Symbolic Inference Pipeline · {kb.documentTitle}
          </div>
          <div className="text-[11px] font-mono text-[#047857] dark:text-emerald-400">
            Constructed in {kb.stats.constructionTimeMs} ms · Zero Embeddings
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {pipelineStages.map((stage, idx) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.label}
                className="relative p-3.5 rounded-xl glass-card flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${stage.accent}`}>
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{stage.label}</span>
                  </div>
                  <div className="mt-1 text-lg font-mono font-semibold text-[#10243A] dark:text-slate-50 tabular-nums">
                    {stage.value}
                  </div>
                  <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400 truncate">
                    {stage.sub}
                  </div>
                </div>
                {idx < pipelineStages.length - 1 && (
                  <ArrowRight className="hidden lg:block w-4 h-4 text-[#0891B2]/55 dark:text-slate-400/70 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Compliance Telemetry from Active KB */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#08BFD2]/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5">
          <div className="text-xs text-[#526B80] dark:text-slate-400">
            Symbolic Facts &amp; Rules
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-[#0891B2] dark:text-cyan-400 tabular-nums">
            {kb.stats.explicitTriples + kb.stats.inferredTriples}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
            {kb.stats.explicitTriples} explicit · {kb.stats.inferredTriples} inferred
          </div>
        </div>

        <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#E9B83F]/75 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5">
          <div className="text-xs text-[#526B80] dark:text-slate-400">
            Forward-Chaining Passes
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-[#D97706] dark:text-amber-400 tabular-nums">
            {kb.stats.saturationPasses}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
            {kb.stats.rulesFired} derivations logged
          </div>
        </div>

        <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-[#10B981]/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5">
          <div className="text-xs text-[#526B80] dark:text-slate-400">
            NLP / Vector Embeddings
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
            0
          </div>
          <div className="mt-1 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
            Strictly symbolic pipeline
          </div>
        </div>

        <div className="p-4 rounded-2xl glass-elevated border-t-2 border-t-sky-500/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5">
          <div className="text-xs text-[#526B80] dark:text-slate-400">
            KB Construction Latency
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-[#10243A] dark:text-slate-100 tabular-nums">
            {kb.stats.constructionTimeMs} ms
          </div>
          <div className="mt-1 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
            Deterministic fixpoint
          </div>
        </div>
      </div>

      {/* Three Core Tasks Justification */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-2xl glass-surface space-y-3">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#0891B2] dark:text-cyan-300">
            <Layers className="w-4 h-4" />
            1. Knowledge Representation
          </div>
          <div className="text-xs font-medium text-[#10243A] dark:text-slate-200">
            Semantic Knowledge Graph + Entity Frames
          </div>
          <p className="text-xs text-[#526B80] dark:text-slate-400 leading-relaxed">
            Documents are deterministically parsed via syntactic propositional patterns and JSON schema rules into a typed directed multigraph of Subject–Predicate–Object triples alongside structured entity attribute frames. Unlike flat text chunks in RAG, explicit graph topology preserves taxonomic hierarchies (is_a), compositional structure (has_part), and causal chains.
          </p>
        </div>

        <div className="p-5 rounded-2xl glass-surface space-y-3">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#B45309] dark:text-amber-300">
            <Network className="w-4 h-4" />
            2. Inference &amp; Graph Search
          </div>
          <div className="text-xs font-medium text-[#10243A] dark:text-slate-200">
            Forward-Chaining Saturation + BFS Path Search
          </div>
          <p className="text-xs text-[#526B80] dark:text-slate-400 leading-relaxed">
            A fixpoint forward-chaining engine applies taxonomic inheritance, transitive closure, and extracted IF–THEN production rules to materialize implicit consequences before queries run. User questions are mapped via interrogative templates to Breadth-First Shortest-Path Search and hypothetical Working Memory simulation.
          </p>
        </div>

        <div className="p-5 rounded-2xl glass-surface space-y-3">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#047857] dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4" />
            3. Grounded Answer Synthesis
          </div>
          <div className="text-xs font-medium text-[#10243A] dark:text-slate-200">
            Closed-World Proof Provenance
          </div>
          <p className="text-xs text-[#526B80] dark:text-slate-400 leading-relaxed">
            Answers are synthesized strictly from verified triple bindings and derivation paths rather than probabilistic token generation. Every claim exposes the exact fired rules and source document sentences, and unprovable questions explicitly report insufficient knowledge rather than fabricating plausible text.
          </p>
        </div>
      </div>

      {/* Comparative Analysis Table */}
      <div className="rounded-2xl glass-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10">
          <h2 className="text-sm font-semibold text-[#10243A] dark:text-slate-100">
            Comparative Evaluation: Symbolic AI vs. Statistical NLP / Vector RAG
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#DCEFF8]/80 dark:bg-black/25 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10 font-mono text-[11px] text-[#526B80] dark:text-slate-400">
                <th className="py-3 px-5">Evaluation Dimension</th>
                <th className="py-3 px-5">Concept Atlas (Symbolic KG + Forward Chaining)</th>
                <th className="py-3 px-5">NLP / Vector RAG Baseline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(65,150,180,0.18)] dark:divide-white/10">
              <tr className="hover:bg-cyan-500/6 dark:hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-5 font-medium text-[#10243A] dark:text-slate-200">
                  Explainability &amp; Auditability
                </td>
                <td className="py-3.5 px-5 text-[#047857] dark:text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Complete formal proof trace (premises, rule IDs, BFS path)
                  </span>
                </td>
                <td className="py-3.5 px-5 text-[#526B80] dark:text-slate-400">
                  Opaque cosine similarity scores + black-box neural decoding
                </td>
              </tr>
              <tr className="hover:bg-cyan-500/6 dark:hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-5 font-medium text-[#10243A] dark:text-slate-200">
                  Multi-Hop Deductive Reasoning
                </td>
                <td className="py-3.5 px-5 text-[#047857] dark:text-emerald-300">
                  Native multi-hop chaining across taxonomic &amp; causal links
                </td>
                <td className="py-3.5 px-5 text-[#526B80] dark:text-slate-400">
                  Often misses bridge entities scattered across distant passages
                </td>
              </tr>
              <tr className="hover:bg-cyan-500/6 dark:hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-5 font-medium text-[#10243A] dark:text-slate-200">
                  Hallucination &amp; Determinism
                </td>
                <td className="py-3.5 px-5 text-[#047857] dark:text-emerald-300">
                  100% deterministic; zero hallucination under closed-world semantics
                </td>
                <td className="py-3.5 px-5 text-[#526B80] dark:text-slate-400">
                  Stochastic outputs prone to unsupported extrapolation
                </td>
              </tr>
              <tr className="hover:bg-cyan-500/6 dark:hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-5 font-medium text-[#10243A] dark:text-slate-200">
                  What-If Rule Simulation
                </td>
                <td className="py-3.5 px-5 text-[#047857] dark:text-emerald-300">
                  Executes hypothetical assertions through IF–THEN production rules
                </td>
                <td className="py-3.5 px-5 text-[#526B80] dark:text-slate-400">
                  Cannot formally execute rule chains without external solvers
                </td>
              </tr>
              <tr className="hover:bg-cyan-500/6 dark:hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-5 font-medium text-[#10243A] dark:text-slate-200">
                  Computational Footprint
                </td>
                <td className="py-3.5 px-5 text-[#047857] dark:text-emerald-300">
                  Sub-10ms local execution without GPU weights or API dependencies
                </td>
                <td className="py-3.5 px-5 text-[#526B80] dark:text-slate-400">
                  Requires embedding models, vector indices, and LLM inference
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
