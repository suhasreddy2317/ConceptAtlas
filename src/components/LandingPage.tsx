import React, { useMemo } from 'react';
import {
  ArrowRight,
  Compass,
  FileText,
  GitBranch,
  Layers,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SAMPLE_DOCUMENTS } from '../data/sampleDocuments';
import { runEvaluationSuite } from '../engine/evaluationEngine';
import { constructKnowledgeBase } from '../engine/symbolicParser';
import { KnowledgeBase, SampleDocument } from '../types/kb';
import { GlassTiltCard } from './GlassTiltCard';
import { HeroConstellation3D } from './HeroConstellation3D';
import { LandingBackdrop3D } from './LandingBackdrop3D';

interface LandingPageProps {
  theme: 'dark' | 'light';
  activeKb: KnowledgeBase;
  onEnterWorkbench: () => void;
  onOpenAskReason: () => void;
  onOpenDocumentModal: () => void;
  onSelectSampleAndExplore: (doc: SampleDocument) => void;
  onNavigateEvaluation: () => void;
}

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Document Ingestion',
    detail: 'TXT · MD · JSON · PDF',
    accent: 'text-[#0891B2] dark:text-cyan-400',
    lightBorder: 'border-l-[3px] border-l-[#08BFD2]/70 dark:border-l-[rgba(148,163,184,0.13)]',
  },
  {
    step: '02',
    title: 'Knowledge Graph',
    detail: 'SPO Triples & Entity Frames',
    accent: 'text-sky-700 dark:text-sky-400',
    lightBorder: 'border-l-[3px] border-l-sky-500/65 dark:border-l-[rgba(148,163,184,0.13)]',
  },
  {
    step: '03',
    title: 'Forward Chaining',
    detail: 'Fixpoint Rule Saturation',
    accent: 'text-[#B45309] dark:text-amber-400',
    lightBorder: 'border-l-[3px] border-l-[#E9B83F]/80 dark:border-l-[rgba(148,163,184,0.13)]',
  },
  {
    step: '04',
    title: 'BFS Proof Search',
    detail: 'Multi-Hop Grounded Answers',
    accent: 'text-[#047857] dark:text-emerald-400',
    lightBorder: 'border-l-[3px] border-l-[#10B981]/70 dark:border-l-[rgba(148,163,184,0.13)]',
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  activeKb,
  onEnterWorkbench,
  onOpenAskReason,
  onOpenDocumentModal,
  onSelectSampleAndExplore,
  onNavigateEvaluation,
}) => {
  // Real benchmark summaries computed directly from the symbolic engine
  const corpusBenchmarks = useMemo(() => {
    return SAMPLE_DOCUMENTS.map((doc) => {
      const kb = constructKnowledgeBase({
        documentId: doc.id,
        documentTitle: doc.title,
        format: doc.format,
        rawContent: doc.content,
      });
      const evalRun = runEvaluationSuite(kb, doc.benchmarkSuite);
      return {
        doc,
        nodes: kb.stats.totalNodes,
        triples: kb.stats.explicitTriples + kb.stats.inferredTriples,
        rules: kb.stats.totalRules,
        accuracy: Math.round(evalRun.accuracy * 100),
        f1: Math.round(evalRun.meanF1 * 100),
        traceability: Math.round(evalRun.traceabilityRate * 100),
      };
    });
  }, []);

  return (
    <div className="relative overflow-x-hidden">
      {/* Full-Viewport 3D Spatial Horizon & Floating Geometric Depth Field */}
      <LandingBackdrop3D theme={theme} />

      {/* Soft atmospheric radial lighting orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/5 w-[540px] h-[540px] rounded-full bg-[#08BFD2]/20 dark:bg-cyan-500/14 blur-3xl animate-ambient-float"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-44 right-1/12 w-[440px] h-[440px] rounded-full bg-[#E9B83F]/18 dark:bg-amber-500/10 blur-3xl animate-ambient-float"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[520px] left-1/3 w-[380px] h-[380px] rounded-full bg-[#42DCCB]/18 dark:bg-transparent blur-3xl animate-ambient-float"
      />

      {/* 1. HERO SECTION */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
          {/* Left Hero Copy & Actions */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="text-xs font-medium text-[#0891B2] dark:text-cyan-400 tracking-wide">
              Symbolic AI · Knowledge Graphs · Forward-Chaining Inference
            </div>

            <h1 className="text-[clamp(2.25rem,4.1vw,3.75rem)] font-bold leading-[1.07] text-[#10243A] dark:text-slate-50">
              Deterministic Document Reasoning Without Guesswork
            </h1>

            <p className="text-base sm:text-[17px] text-[#526B80] dark:text-slate-300 leading-relaxed max-w-xl">
              Concept Atlas converts Text, Markdown, JSON, and PDF documents into a formal Semantic Knowledge Graph and Production Rule Base—answering multi-hop questions via forward chaining and graph search with zero NLP or RAG.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onEnterWorkbench}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 active:scale-[0.98] shadow-lg shadow-cyan-500/22 transition-all cursor-pointer"
              >
                Open 3D Workbench
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenDocumentModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-[#10243A] dark:text-slate-100 glass-card hover:border-[#08BFD2]/55 transition-all cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#0891B2] dark:text-cyan-400" />
                Load Document
              </button>

              <button
                type="button"
                onClick={onOpenAskReason}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#526B80] dark:text-slate-300 hover:text-[#0891B2] dark:hover:text-cyan-300 underline underline-offset-4 transition-colors cursor-pointer"
              >
                Ask a Question
              </button>
            </div>

            {/* Live Active KB Summary */}
            <div className="pt-3 grid grid-cols-3 gap-3 max-w-lg">
              <div className="p-3.5 rounded-xl glass-elevated border-t-2 border-t-[#08BFD2]/65 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 hover:border-[#08BFD2]/55">
                <div className="flex items-center justify-between gap-1 text-[11px] text-[#526B80] dark:text-slate-400">
                  <span>Active Graph</span>
                  <span className="w-2 h-2 rounded-full bg-[#08BFD2] dark:bg-cyan-400 shadow-xs shadow-[#08BFD2]/50" />
                </div>
                <div className="mt-1 text-xl font-mono font-semibold text-[#10243A] dark:text-slate-100 tabular-nums">
                  {activeKb.stats.totalNodes}
                </div>
                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                  nodes indexed
                </div>
              </div>

              <div className="p-3.5 rounded-xl glass-elevated border-t-2 border-t-[#E9B83F]/80 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 hover:border-[#E9B83F]/60">
                <div className="flex items-center justify-between gap-1 text-[11px] text-[#526B80] dark:text-slate-400">
                  <span>Inferred Facts</span>
                  <span className="w-2 h-2 rounded-full bg-[#D97706] dark:bg-amber-400 shadow-xs shadow-amber-500/50" />
                </div>
                <div className="mt-1 text-xl font-mono font-semibold text-[#D97706] dark:text-amber-400 tabular-nums">
                  +{activeKb.stats.inferredTriples}
                </div>
                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                  forward-chained
                </div>
              </div>

              <div className="p-3.5 rounded-xl glass-elevated border-t-2 border-t-[#10B981]/70 dark:border-t-[rgba(56,189,248,0.12)] hover:-translate-y-0.5 hover:border-[#10B981]/55">
                <div className="flex items-center justify-between gap-1 text-[11px] text-[#526B80] dark:text-slate-400">
                  <span>NLP / RAG Calls</span>
                  <span className="w-2 h-2 rounded-full bg-[#10B981] dark:bg-emerald-400 shadow-xs shadow-emerald-500/50" />
                </div>
                <div className="mt-1 text-xl font-mono font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                  0
                </div>
                <div className="text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                  100% symbolic
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right 3D Hero Stage — Seamless & Borderless directly over 3D Landing Backdrop */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="relative lg:col-span-6 flex flex-col items-center"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-8 rounded-full bg-[#42DCCB]/22 dark:bg-cyan-500/10 blur-3xl"
            />
            <div className="relative w-full h-[420px] sm:h-[490px] lg:h-[540px]">
              <HeroConstellation3D theme={theme} />
            </div>
            <div className="pointer-events-none -mt-3 flex items-center justify-center gap-3 text-xs text-[#526B80] dark:text-slate-400">
              <span className="font-medium text-[#10243A] dark:text-slate-200 truncate max-w-[260px] sm:max-w-xs">
                {activeKb.documentTitle}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] text-[#0891B2] dark:text-cyan-400 shrink-0 tabular-nums">
                {activeKb.stats.explicitTriples + activeKb.stats.inferredTriples} triples ·{' '}
                {activeKb.stats.totalRules} rules
              </span>
            </div>
          </motion.div>
        </div>

        {/* Symbolic Pipeline Overview Strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {PIPELINE_STEPS.map((item, idx) => (
            <div
              key={item.step}
              className={`relative p-4 rounded-2xl glass-card ${item.lightBorder} hover:-translate-y-0.5 transition-all flex items-center justify-between gap-3`}
            >
              <div>
                <div className={`text-[11px] font-mono font-semibold ${item.accent}`}>
                  Stage {item.step}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[#10243A] dark:text-slate-100">
                  {item.title}
                </div>
                <div className="mt-0.5 text-xs text-[#526B80] dark:text-slate-400">
                  {item.detail}
                </div>
              </div>
              {idx < PIPELINE_STEPS.length - 1 && (
                <ArrowRight className="hidden lg:block w-4 h-4 text-[#0891B2]/65 dark:text-slate-400/70 shrink-0" />
              )}
            </div>
          ))}
        </motion.div>
      </section>

      {/* 2. CAPABILITIES BENTO GRID */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-14 border-t border-[rgba(65,150,180,0.22)] dark:border-white/10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8"
        >
          <div>
            <div className="text-xs font-medium text-[#0891B2] dark:text-cyan-400">
              01. Symbolic Architecture
            </div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#10243A] dark:text-slate-50">
              Four Deterministic Stages From Document To Proof
            </h2>
          </div>
          <p className="text-sm text-[#526B80] dark:text-slate-400 max-w-md">
            Every stage operates on explicit symbolic structures, giving you complete auditability from raw sentences to multi-hop answers.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Card 1 */}
          <GlassTiltCard
            onClick={onOpenDocumentModal}
            className="md:col-span-7 p-6 hover:border-[#08BFD2]/55"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#0891B2] dark:text-cyan-400">
                  <span className="p-1.5 rounded-lg bg-[#08BFD2]/14 border border-[#08BFD2]/25 dark:bg-transparent dark:border-transparent dark:p-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <span>Stage 01 · Ingestion &amp; Grammar Extraction</span>
                </div>
                <h3 className="text-lg font-semibold text-[#10243A] dark:text-slate-100">
                  Multi-Format Structural Parser
                </h3>
                <p className="text-sm text-[#526B80] dark:text-slate-300 leading-relaxed max-w-xl">
                  Extracts entities, attribute frames, taxonomic hierarchies, causal links, and IF–THEN production rules directly from TXT, Markdown, JSON, and PDF files without vector embeddings or statistical models.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0891B2] dark:text-slate-400 shrink-0 mt-1" />
            </div>
          </GlassTiltCard>

          {/* Card 2 */}
          <GlassTiltCard
            onClick={onEnterWorkbench}
            className="md:col-span-5 p-6 hover:border-amber-500/45"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#B45309] dark:text-amber-400">
                  <span className="p-1.5 rounded-lg bg-[#E9B83F]/18 border border-[#E9B83F]/35 dark:bg-transparent dark:border-transparent dark:p-0">
                    <Layers className="w-4 h-4" />
                  </span>
                  <span>Stage 02 · Fixpoint Saturation</span>
                </div>
                <h3 className="text-lg font-semibold text-[#10243A] dark:text-slate-100">
                  Forward-Chaining Rule Engine
                </h3>
                <p className="text-sm text-[#526B80] dark:text-slate-300 leading-relaxed">
                  Applies taxonomic property inheritance, transitive closure, and document production rules until fixpoint, logging every premise and derived triple.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#B45309] dark:text-slate-400 shrink-0 mt-1" />
            </div>
          </GlassTiltCard>

          {/* Card 3 */}
          <GlassTiltCard
            onClick={onOpenAskReason}
            className="md:col-span-5 p-6 hover:border-[#08BFD2]/55"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#0891B2] dark:text-cyan-400">
                  <span className="p-1.5 rounded-lg bg-[#42DCCB]/18 border border-[#08BFD2]/25 dark:bg-transparent dark:border-transparent dark:p-0">
                    <GitBranch className="w-4 h-4" />
                  </span>
                  <span>Stage 03 · Symbolic Query Solver</span>
                </div>
                <h3 className="text-lg font-semibold text-[#10243A] dark:text-slate-100">
                  BFS Graph Search &amp; 3D Path Pulses
                </h3>
                <p className="text-sm text-[#526B80] dark:text-slate-300 leading-relaxed">
                  Maps questions to goal predicates, runs Breadth-First Shortest-Path Search and What-If simulations, and animates signal pulses along the exact 3D proof trajectory.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0891B2] dark:text-slate-400 shrink-0 mt-1" />
            </div>
          </GlassTiltCard>

          {/* Card 4 */}
          <GlassTiltCard
            onClick={onNavigateEvaluation}
            className="md:col-span-7 p-6 hover:border-emerald-500/45"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#047857] dark:text-emerald-400">
                  <span className="p-1.5 rounded-lg bg-[#10B981]/14 border border-[#10B981]/28 dark:bg-transparent dark:border-transparent dark:p-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span>Stage 04 · Ground-Truth Auditing</span>
                </div>
                <h3 className="text-lg font-semibold text-[#10243A] dark:text-slate-100">
                  Quantitative Precision, Recall &amp; Proof Traceability
                </h3>
                <p className="text-sm text-[#526B80] dark:text-slate-300 leading-relaxed max-w-xl">
                  Evaluates multi-hop benchmarks automatically with tabular Precision, Recall, F1, Inference Depth, and closed-world provenance—plus custom test-case authoring for uploaded files.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#047857] dark:text-slate-400 shrink-0 mt-1" />
            </div>
          </GlassTiltCard>
        </div>
      </section>

      {/* 3. BENCHMARK CORPORA SHOWCASE */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-14 border-t border-[rgba(65,150,180,0.22)] dark:border-white/10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8"
        >
          <div>
            <div className="text-xs font-medium text-[#B45309] dark:text-amber-400">
              02. Verified Domain Benchmarks
            </div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#10243A] dark:text-slate-50">
              Load Any Built-In Knowledge Corpus
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateEvaluation}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0891B2] dark:text-cyan-400 hover:underline cursor-pointer self-start md:self-auto"
          >
            View Full Evaluation Suite
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {corpusBenchmarks.map(({ doc, nodes, triples, rules, accuracy, f1, traceability }) => (
            <GlassTiltCard key={doc.id} className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#526B80] dark:text-slate-400">
                  <span>{doc.domain}</span>
                  <span className="font-mono text-[#0891B2] dark:text-cyan-400">
                    {doc.format.toUpperCase()}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#10243A] dark:text-slate-100">
                  {doc.title}
                </h3>
                <p className="text-xs text-[#526B80] dark:text-slate-300 leading-relaxed">
                  {doc.description}
                </p>

                {/* Live Accuracy & F1 Meter */}
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-[#526B80] dark:text-slate-400">
                      Benchmark Pass · Mean F1 {f1}%
                    </span>
                    <span className="text-[#047857] dark:text-emerald-400 font-semibold">
                      {accuracy}% ({traceability}% traced)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#DCEFF8] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#08BFD2] to-[#10B981]"
                      style={{ width: `${accuracy}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[rgba(65,150,180,0.2)] dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs font-mono text-[#526B80] dark:text-slate-400 tabular-nums">
                  <span>{nodes} nodes</span>
                  <span aria-hidden="true">·</span>
                  <span>{triples} triples</span>
                  <span aria-hidden="true">·</span>
                  <span>{rules} rules</span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectSampleAndExplore(doc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0891B2] dark:text-cyan-300 glass-elevated hover:border-[#08BFD2]/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Explore in 3D
                </button>
              </div>
            </GlassTiltCard>
          ))}
        </div>
      </section>

      {/* 4. QUIET FOOTER */}
      <footer className="relative z-10 max-w-7xl mx-auto px-6 py-8 border-t border-[rgba(65,150,180,0.22)] dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#526B80] dark:text-slate-400">
        <div className="font-semibold text-[#10243A] dark:text-slate-200 font-[family-name:var(--font-display)]">
          Concept Atlas
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={onEnterWorkbench}
            className="hover:text-[#10243A] dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            Knowledge Base
          </button>
          <button
            type="button"
            onClick={onOpenAskReason}
            className="hover:text-[#10243A] dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            Ask &amp; Reason
          </button>
          <button
            type="button"
            onClick={onNavigateEvaluation}
            className="hover:text-[#10243A] dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            Evaluation
          </button>
        </div>
        <div>Pure Symbolic Document QA · No NLP or RAG</div>
      </footer>
    </div>
  );
};
