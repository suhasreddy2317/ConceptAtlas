import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Menu, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AskReasonConsole } from './components/AskReasonConsole';
import { DocumentIngestionModal } from './components/DocumentIngestionModal';
import { EvaluationPanel } from './components/EvaluationPanel';
import { JustificationPanel } from './components/JustificationPanel';
import { KnowledgeBaseConsole } from './components/KnowledgeBaseConsole';
import { KnowledgeGraph3D } from './components/KnowledgeGraph3D';
import { LandingPage } from './components/LandingPage';
import { ThemeToggle } from './components/ThemeToggle';
import { SAMPLE_DOCUMENTS } from './data/sampleDocuments';
import { runEvaluationSuite } from './engine/evaluationEngine';
import { answerQuestion } from './engine/queryEngine';
import { constructKnowledgeBase } from './engine/symbolicParser';
import {
  BenchmarkQuestion,
  DocumentFormat,
  ProductionRule,
  QueryResult,
  SampleDocument,
  SavedDocumentEntry,
  StoredDocumentState,
} from './types/kb';

type WorkspaceView = 'home' | 'kb' | 'ask' | 'evaluation' | 'justification';

const STORAGE_KEY = 'axiomgraph_active_doc_v1';
const SAVED_DOCS_STORAGE_KEY = 'axiomgraph_saved_docs_v1';
const THEME_STORAGE_KEY = 'axiomgraph_theme_v1';
const MAX_SAVED_DOCS = 20;

const NAV_ITEMS: ReadonlyArray<readonly [WorkspaceView, string]> = [
  ['home', 'Overview'],
  ['kb', 'Knowledge Base'],
  ['ask', 'Ask & Reason'],
  ['evaluation', 'Evaluation'],
  ['justification', 'Justification'],
];

function createInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

function createInitialState(): StoredDocumentState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as StoredDocumentState;
      if (parsed && parsed.content && parsed.title) {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed localStorage
  }

  const def = SAMPLE_DOCUMENTS[0];
  return {
    id: def.id,
    title: def.title,
    format: def.format,
    content: def.content,
    sampleQuestions: def.sampleQuestions,
    benchmarkSuite: def.benchmarkSuite,
    customTriples: [],
    customRules: [],
  };
}

function isBuiltInSampleId(id: string): boolean {
  return SAMPLE_DOCUMENTS.some((s) => s.id === id);
}

function buildSavedEntry(
  doc: StoredDocumentState,
  existingSavedAt?: number
): SavedDocumentEntry {
  const parsed = constructKnowledgeBase({
    documentId: doc.id,
    documentTitle: doc.title,
    format: doc.format,
    rawContent: doc.content,
    customTriples: doc.customTriples,
    customRules: doc.customRules,
  });
  const now = Date.now();
  return {
    ...doc,
    savedAt: existingSavedAt ?? now,
    updatedAt: now,
    nodeCount: parsed.stats.totalNodes,
    tripleCount: parsed.triples.length,
    ruleCount: parsed.stats.totalRules,
  };
}

function createInitialSavedDocs(activeDoc: StoredDocumentState): SavedDocumentEntry[] {
  let stored: SavedDocumentEntry[] = [];
  try {
    const raw = localStorage.getItem(SAVED_DOCS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedDocumentEntry[];
      if (Array.isArray(parsed)) {
        stored = parsed.filter(
          (item) => item && typeof item.id === 'string' && typeof item.content === 'string'
        );
      }
    }
  } catch {
    // Ignore malformed localStorage
  }

  // Auto-preserve currently active custom document if not yet in saved library
  if (!isBuiltInSampleId(activeDoc.id) && !stored.some((d) => d.id === activeDoc.id)) {
    stored = [buildSavedEntry(activeDoc), ...stored].slice(0, MAX_SAVED_DOCS);
  }

  return stored;
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(createInitialTheme);
  const [view, setView] = useState<WorkspaceView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [docState, setDocState] = useState<StoredDocumentState>(createInitialState);
  const [savedDocs, setSavedDocs] = useState<SavedDocumentEntry[]>(() =>
    createInitialSavedDocs(createInitialState())
  );
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [currentQueryResult, setCurrentQueryResult] = useState<QueryResult | null>(null);
  const [queryHistory, setQueryHistory] = useState<QueryResult[]>([]);
  const [pulseTrigger, setPulseTrigger] = useState(0);

  // Sync .dark class & localStorage whenever theme changes
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota issues
    }
  }, [theme]);

  const handleToggleTheme = (origin: { x: number; y: number }) => {
    const nextTheme: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const docWithTransition = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (!prefersReduced && typeof docWithTransition.startViewTransition === 'function') {
      const maxRadius = Math.hypot(
        Math.max(origin.x, window.innerWidth - origin.x),
        Math.max(origin.y, window.innerHeight - origin.y)
      );
      root.style.setProperty('--theme-x', `${origin.x}px`);
      root.style.setProperty('--theme-y', `${origin.y}px`);
      root.style.setProperty('--theme-r', `${maxRadius}px`);

      docWithTransition.startViewTransition(() => {
        flushSync(() => {
          setTheme(nextTheme);
          root.classList.toggle('dark', nextTheme === 'dark');
        });
      });
    } else {
      setTheme(nextTheme);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(docState));
    } catch {
      // Ignore storage quota issues
    }
  }, [docState]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_DOCS_STORAGE_KEY, JSON.stringify(savedDocs));
    } catch {
      // If storage quota is tight, trim oldest entries and retry
      try {
        localStorage.setItem(
          SAVED_DOCS_STORAGE_KEY,
          JSON.stringify(savedDocs.slice(0, 5))
        );
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [savedDocs]);

  const kb = useMemo(
    () =>
      constructKnowledgeBase({
        documentId: docState.id,
        documentTitle: docState.title,
        format: docState.format,
        rawContent: docState.content,
        customTriples: docState.customTriples,
        customRules: docState.customRules,
      }),
    [docState]
  );

  const [manualEvalTick, setManualEvalTick] = useState(0);
  const evaluationRun = useMemo(() => {
    void manualEvalTick;
    return runEvaluationSuite(kb, docState.benchmarkSuite);
  }, [kb, docState.benchmarkSuite, manualEvalTick]);

  const navigateTo = (nextView: WorkspaceView) => {
    setView(nextView);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSample = (sample: SampleDocument) => {
    setDocState({
      id: sample.id,
      title: sample.title,
      format: sample.format,
      content: sample.content,
      sampleQuestions: sample.sampleQuestions,
      benchmarkSuite: sample.benchmarkSuite,
      customTriples: [],
      customRules: [],
    });
    setSelectedNodeId(null);
    setCurrentQueryResult(null);
    setQueryHistory([]);
  };

  const handleSelectSampleAndExplore = (sample: SampleDocument) => {
    handleSelectSample(sample);
    navigateTo('kb');
  };

  const upsertSavedDocument = (doc: StoredDocumentState) => {
    setSavedDocs((prev) => {
      const existing = prev.find((item) => item.id === doc.id);
      const entry = buildSavedEntry(doc, existing?.savedAt);
      return [entry, ...prev.filter((item) => item.id !== doc.id)].slice(0, MAX_SAVED_DOCS);
    });
  };

  const handleLoadCustomDocument = (params: {
    id?: string;
    title: string;
    format: DocumentFormat;
    content: string;
    sampleQuestions?: string[];
    benchmarkSuite?: BenchmarkQuestion[];
    customTriples?: Array<{ subject: string; predicate: string; object: string }>;
    customRules?: ProductionRule[];
  }) => {
    const nextDoc: StoredDocumentState = {
      id: params.id || `custom-doc-${Date.now()}`,
      title: params.title,
      format: params.format,
      content: params.content,
      sampleQuestions: params.sampleQuestions ?? [],
      benchmarkSuite: params.benchmarkSuite ?? [],
      customTriples: params.customTriples ?? [],
      customRules: params.customRules ?? [],
    };
    setDocState(nextDoc);
    upsertSavedDocument(nextDoc);
    setSelectedNodeId(null);
    setCurrentQueryResult(null);
    setQueryHistory([]);
    navigateTo('kb');
  };

  const handleSelectSavedDocument = (entry: SavedDocumentEntry) => {
    setDocState({
      id: entry.id,
      title: entry.title,
      format: entry.format,
      content: entry.content,
      sampleQuestions: entry.sampleQuestions ?? [],
      benchmarkSuite: entry.benchmarkSuite ?? [],
      customTriples: entry.customTriples ?? [],
      customRules: entry.customRules ?? [],
    });
    setSelectedNodeId(null);
    setCurrentQueryResult(null);
    setQueryHistory([]);
    navigateTo('kb');
  };

  const handleDeleteSavedDocument = (docId: string) => {
    setSavedDocs((prev) => prev.filter((item) => item.id !== docId));
  };

  const handleAddCustomTriple = (triple: {
    subject: string;
    predicate: string;
    object: string;
  }) => {
    setDocState((prev) => {
      const next: StoredDocumentState = {
        ...prev,
        customTriples: [...prev.customTriples, triple],
      };
      if (!isBuiltInSampleId(next.id)) {
        upsertSavedDocument(next);
      }
      return next;
    });
  };

  const handleAddCustomRule = (rule: ProductionRule) => {
    setDocState((prev) => {
      const next: StoredDocumentState = {
        ...prev,
        customRules: [...prev.customRules, rule],
      };
      if (!isBuiltInSampleId(next.id)) {
        upsertSavedDocument(next);
      }
      return next;
    });
  };

  const handleAskQuestion = (question: string) => {
    const result = answerQuestion(question, kb);
    setCurrentQueryResult(result);
    setQueryHistory((prev) => [result, ...prev.slice(0, 14)]);
    setSelectedNodeId(null);
    setPulseTrigger((n) => n + 1);
  };

  const handleSelectHistoryItem = (result: QueryResult) => {
    setCurrentQueryResult(result);
    setSelectedNodeId(null);
    setPulseTrigger((n) => n + 1);
  };

  const handleInspectIn3D = (result: QueryResult) => {
    setCurrentQueryResult(result);
    setSelectedNodeId(null);
    navigateTo('ask');
    setPulseTrigger((n) => n + 1);
  };

  const handleAddCustomBenchmark = (q: BenchmarkQuestion) => {
    setDocState((prev) => ({
      ...prev,
      benchmarkSuite: [...prev.benchmarkSuite, q],
    }));
  };

  const activeNodeIds =
    view === 'ask' && currentQueryResult ? currentQueryResult.activeNodeIds : [];
  const activeTripleIds =
    view === 'ask' && currentQueryResult ? currentQueryResult.activeTripleIds : [];

  return (
    <div className="min-h-screen flex flex-col ambient-canvas text-[#10243A] dark:text-slate-100">
      {/* Strict 3-Zone Responsive Glassmorphic Top Navigation Bar */}
      <header className="sticky top-0 h-14 px-4 sm:px-6 glass-nav flex items-center justify-between gap-4 lg:gap-8 shrink-0 z-30">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="text-lg font-bold tracking-tight text-[#10243A] dark:text-slate-100 whitespace-nowrap shrink-0 font-[family-name:var(--font-display)] cursor-pointer"
        >
          Concept Atlas
        </button>

        {/* Zone 2: Concise Single-line Navigation Links (Desktop / Tablet) */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map(([id, label]) => {
            const isActive = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0891B2] dark:text-cyan-300 font-semibold'
                    : 'text-[#526B80] dark:text-slate-400 hover:text-[#10243A] dark:hover:text-slate-100'
                }`}
              >
                {label}
                {isActive && (
                  <motion.span
                    layoutId="active-nav-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-[#08BFD2] dark:bg-cyan-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Primary Action (on sub-views) + Mobile Drawer Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <ThemeToggle theme={theme} onToggle={handleToggleTheme} />
          {view !== 'home' && (
            <button
              type="button"
              onClick={() => setIsDocModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl text-xs font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 shadow-md shadow-cyan-500/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Load Document</span>
              <span className="xs:hidden sm:hidden">Load</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-xl glass-card text-[#10243A] dark:text-slate-200 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Collapsible Glass Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Mobile Navigation"
            className="md:hidden fixed top-14 left-0 right-0 z-20 px-4 py-3 glass-nav flex flex-wrap gap-2"
          >
            {NAV_ITEMS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  view === id
                    ? 'bg-cyan-500/15 text-[#0891B2] dark:text-cyan-300 border border-[#08BFD2]/45 dark:border-cyan-500/40'
                    : 'glass-card text-[#526B80] dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Main Content Stage */}
      <main className="flex-1 flex flex-col min-h-0">
        {view === 'home' && (
          <motion.div
            key="home-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
            className="flex-1"
          >
            <LandingPage
              theme={theme}
              activeKb={kb}
              onEnterWorkbench={() => navigateTo('kb')}
              onOpenAskReason={() => navigateTo('ask')}
              onOpenDocumentModal={() => setIsDocModalOpen(true)}
              onSelectSampleAndExplore={handleSelectSampleAndExplore}
              onNavigateEvaluation={() => navigateTo('evaluation')}
            />
          </motion.div>
        )}

        {(view === 'kb' || view === 'ask') && (
          <div className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-3.5rem)]">
            {/* Left Asymmetric Glass Console */}
            <aside className="w-full lg:w-[440px] xl:w-[480px] shrink-0 border-b lg:border-b-0 lg:border-r border-[rgba(65,150,180,0.24)] dark:border-white/10 h-[460px] sm:h-[500px] lg:h-[calc(100vh-3.5rem)] overflow-hidden z-10">
              <AnimatePresence mode="wait" initial={false}>
                {view === 'kb' ? (
                  <motion.div
                    key="kb-pane"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 8 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full"
                  >
                    <KnowledgeBaseConsole
                      docState={docState}
                      kb={kb}
                      selectedNodeId={selectedNodeId}
                      onSelectNode={setSelectedNodeId}
                      onAddCustomTriple={handleAddCustomTriple}
                      onAddCustomRule={handleAddCustomRule}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="ask-pane"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 8 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full"
                  >
                    <AskReasonConsole
                      kb={kb}
                      suggestedQuestions={docState.sampleQuestions}
                      currentResult={currentQueryResult}
                      history={queryHistory}
                      onAskQuestion={handleAskQuestion}
                      onSelectHistoryItem={handleSelectHistoryItem}
                      onFocusNode={(nodeId) => setSelectedNodeId(nodeId)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </aside>

            {/* Right 3D Knowledge Graph Constellation Stage */}
            <section
              aria-label="3D Knowledge Graph Constellation"
              className="flex-1 min-h-[420px] lg:h-[calc(100vh-3.5rem)] relative"
            >
              <KnowledgeGraph3D
                kb={kb}
                theme={theme}
                selectedNodeId={selectedNodeId}
                onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
                activeNodeIds={activeNodeIds}
                activeTripleIds={activeTripleIds}
                pulseTrigger={pulseTrigger}
                onAskAboutNode={(nodeLabel) => {
                  const q = `What is ${nodeLabel}?`;
                  setView('ask');
                  handleAskQuestion(q);
                }}
              />
            </section>
          </div>
        )}

        {view === 'evaluation' && (
          <motion.div
            key="eval-view"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 overflow-y-auto"
          >
            <EvaluationPanel
              kb={kb}
              questions={docState.benchmarkSuite}
              evaluationRun={evaluationRun}
              onRunEvaluation={() => setManualEvalTick((t) => t + 1)}
              onAddCustomBenchmark={handleAddCustomBenchmark}
              onInspectIn3D={handleInspectIn3D}
            />
          </motion.div>
        )}

        {view === 'justification' && (
          <motion.div
            key="just-view"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 overflow-y-auto"
          >
            <JustificationPanel kb={kb} />
          </motion.div>
        )}
      </main>

      {/* Document Upload, Saved Library & Sample Switcher Modal */}
      <DocumentIngestionModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        activeDocId={docState.id}
        activeDocState={docState}
        activeKb={kb}
        savedDocs={savedDocs}
        onSelectSample={handleSelectSample}
        onSelectSavedDocument={handleSelectSavedDocument}
        onDeleteSavedDocument={handleDeleteSavedDocument}
        onLoadCustomDocument={handleLoadCustomDocument}
      />
    </div>
  );
}
