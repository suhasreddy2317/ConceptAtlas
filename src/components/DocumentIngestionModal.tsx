import React, { useRef, useState } from 'react';
import { Clock, FileCode2, FileText, History, Trash2, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SAMPLE_DOCUMENTS } from '../data/sampleDocuments';
import { parseAxiomGraphSnapshot } from '../engine/kbExporter';
import { extractTextFromPdf } from '../engine/pdfExtractor';
import {
  BenchmarkQuestion,
  DocumentFormat,
  KnowledgeBase,
  ProductionRule,
  SampleDocument,
  SavedDocumentEntry,
  StoredDocumentState,
} from '../types/kb';
import { ExportMenu } from './ExportMenu';

interface DocumentIngestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDocId: string;
  activeDocState: StoredDocumentState;
  activeKb: KnowledgeBase;
  savedDocs: SavedDocumentEntry[];
  onSelectSample: (doc: SampleDocument) => void;
  onSelectSavedDocument: (doc: SavedDocumentEntry) => void;
  onDeleteSavedDocument: (docId: string) => void;
  onLoadCustomDocument: (params: {
    id?: string;
    title: string;
    format: DocumentFormat;
    content: string;
    sampleQuestions?: string[];
    benchmarkSuite?: BenchmarkQuestion[];
    customTriples?: Array<{ subject: string; predicate: string; object: string }>;
    customRules?: ProductionRule[];
  }) => void;
}

function formatSavedTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'Saved recently';
  }
}

export const DocumentIngestionModal: React.FC<DocumentIngestionModalProps> = ({
  isOpen,
  onClose,
  activeDocId,
  activeDocState,
  activeKb,
  savedDocs,
  onSelectSample,
  onSelectSavedDocument,
  onDeleteSavedDocument,
  onLoadCustomDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('Custom Knowledge Document');
  const [format, setFormat] = useState<DocumentFormat>('markdown');
  const [content, setContent] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    setTitle(baseName || 'Uploaded Document');

    try {
      if (ext === 'pdf') {
        setIsExtractingPdf(true);
        const extracted = await extractTextFromPdf(file);
        setIsExtractingPdf(false);
        if (!extracted.trim()) {
          setErrorMsg('No selectable text found in PDF. Please paste text or upload a text-based PDF.');
          return;
        }
        setFormat('pdf');
        setContent(extracted);
      } else if (ext === 'json') {
        const text = await file.text();
        const snapshot = parseAxiomGraphSnapshot(text);
        if (snapshot) {
          onLoadCustomDocument({
            id: snapshot.id,
            title: snapshot.title,
            format: snapshot.format,
            content: snapshot.content,
            sampleQuestions: snapshot.sampleQuestions,
            benchmarkSuite: snapshot.benchmarkSuite,
            customTriples: snapshot.customTriples,
            customRules: snapshot.customRules,
          });
          onClose();
          return;
        }
        setFormat('json');
        setContent(text);
      } else if (ext === 'md' || ext === 'markdown') {
        const text = await file.text();
        setFormat('markdown');
        setContent(text);
      } else {
        const text = await file.text();
        setFormat('text');
        setContent(text);
      }
    } catch (err) {
      setIsExtractingPdf(false);
      setErrorMsg(
        err instanceof Error ? `Failed to read file: ${err.message}` : 'Failed to parse uploaded file.'
      );
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleBuildCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setErrorMsg('Please upload a file or paste document content before constructing the Knowledge Base.');
      return;
    }
    onLoadCustomDocument({
      title: title.trim() || 'Custom Knowledge Document',
      format,
      content,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#10243A]/35 dark:bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl glass-elevated shadow-2xl text-[#10243A] dark:text-slate-100"
          >
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[rgba(65,150,180,0.22)] dark:border-white/10">
          <div className="min-w-0">
            <h2 id="doc-modal-title" className="text-lg font-semibold text-[#10243A] dark:text-slate-100">
              Document Ingestion &amp; Knowledge Base Builder
            </h2>
            <p className="text-xs text-[#526B80] dark:text-slate-400 mt-0.5">
              Accepts .txt, .md, .json (including Concept Atlas snapshots), or .pdf files
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ExportMenu docState={activeDocState} kb={activeKb} align="right" />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#526B80] dark:text-slate-400 hover:text-[#10243A] dark:hover:text-slate-100 hover:bg-[#DCEFF8]/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close document loader"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Your Saved / Previously Uploaded Documents */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526B80] dark:text-slate-400">
                <History className="w-3.5 h-3.5 text-[#0891B2] dark:text-cyan-400" />
                <span>Your Saved Documents ({savedDocs.length})</span>
              </div>
              <span className="text-[11px] text-[#526B80] dark:text-slate-500">
                Auto-saved locally on upload
              </span>
            </div>

            {savedDocs.length === 0 ? (
              <div className="p-4 rounded-xl glass-card text-xs text-[#526B80] dark:text-slate-400 flex items-center justify-between gap-3">
                <span>
                  Custom files you upload below will appear here automatically so you can switch back to them anytime.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedDocs.map((doc) => {
                  const isActive = doc.id === activeDocId;
                  const customAxiomCount =
                    (doc.customTriples?.length ?? 0) + (doc.customRules?.length ?? 0);
                  return (
                    <div
                      key={doc.id}
                      onClick={() => {
                        onSelectSavedDocument(doc);
                        onClose();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectSavedDocument(doc);
                          onClose();
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      className={`group text-left p-4 rounded-xl glass-card transition-all cursor-pointer ${
                        isActive
                          ? 'border-[#08BFD2]/75 ring-1 ring-[#08BFD2]/35'
                          : 'hover:border-[#08BFD2]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#10243A] dark:text-slate-100 line-clamp-1">
                          {doc.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#08BFD2]/15 text-[#0891B2] dark:text-cyan-300">
                              Active
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#DCEFF8]/80 dark:bg-white/10 text-[#526B80] dark:text-slate-300">
                            {doc.format.toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSavedDocument(doc.id);
                            }}
                            aria-label={`Remove ${doc.title} from saved documents`}
                            title="Remove from saved documents"
                            className="p-1 rounded-md text-[#526B80] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                        <span>{doc.nodeCount} nodes</span>
                        <span>·</span>
                        <span>{doc.tripleCount} triples</span>
                        <span>·</span>
                        <span>{doc.ruleCount} rules</span>
                        {customAxiomCount > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[#B45309] dark:text-amber-300">
                              +{customAxiomCount} added
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-2 flex items-center gap-1 text-[11px] text-[#526B80] dark:text-slate-400">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>Updated {formatSavedTime(doc.updatedAt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Curated Domain Sample Documents */}
          <div className="border-t border-[rgba(65,150,180,0.22)] dark:border-white/10 pt-6">
            <div className="text-xs font-medium text-[#526B80] dark:text-slate-400 mb-3">
              Curated Benchmark Documents
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SAMPLE_DOCUMENTS.map((doc) => {
                const isActive = doc.id === activeDocId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      onSelectSample(doc);
                      onClose();
                    }}
                    className={`text-left p-4 rounded-xl glass-card transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#08BFD2]/75 ring-1 ring-[#08BFD2]/35'
                        : 'hover:border-[#08BFD2]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#10243A] dark:text-slate-100 line-clamp-1">
                        {doc.title}
                      </span>
                      {doc.format === 'json' ? (
                        <FileCode2 className="w-4 h-4 text-[#D97706] dark:text-amber-400 shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#0891B2] dark:text-cyan-400 shrink-0" />
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#526B80] dark:text-slate-400">
                      {doc.domain} · {doc.format.toUpperCase()} · {doc.benchmarkSuite.length} benchmark cases
                    </div>
                    <p className="mt-2 text-xs text-[#526B80] dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {doc.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[rgba(65,150,180,0.22)] dark:border-white/10 pt-6">
            <div className="text-xs font-medium text-[#526B80] dark:text-slate-400 mb-3">
              Upload File or Paste Custom Document
            </div>

            {/* Drag-and-Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
                isDragging
                  ? 'border-[#08BFD2] bg-cyan-500/12'
                  : 'border-[rgba(65,150,180,0.34)] dark:border-white/15 bg-[#DCEFF8]/55 dark:bg-black/25 hover:border-[#08BFD2]/65'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.markdown,.json,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
              <Upload className="w-6 h-6 text-[#0891B2] dark:text-cyan-400 mx-auto mb-2" />
              <div className="text-sm text-[#10243A] dark:text-slate-200 font-medium">
                {isExtractingPdf
                  ? 'Extracting PDF text structure…'
                  : 'Drop a .txt, .md, .json, or .pdf document here'}
              </div>
              <div className="text-xs text-[#526B80] dark:text-slate-400 mt-1">
                or{' '}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[#0891B2] dark:text-cyan-400 hover:underline font-medium cursor-pointer"
                >
                  browse local files
                </button>
              </div>
            </div>

            {/* Custom Document Editor */}
            <form onSubmit={handleBuildCustom} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#526B80] dark:text-slate-400 mb-1.5">
                    Document Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg glass-input text-sm text-[#10243A] dark:text-slate-100"
                    placeholder="e.g., Network Security Policy"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B80] dark:text-slate-400 mb-1.5">
                    Parser Format
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as DocumentFormat)}
                    className="w-full px-3 py-2 rounded-lg glass-input text-sm text-[#10243A] dark:text-slate-100"
                  >
                    <option value="markdown">Markdown (.md)</option>
                    <option value="text">Plain Text (.txt)</option>
                    <option value="json">Structured JSON (.json)</option>
                    <option value="pdf">Extracted PDF Text</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#526B80] dark:text-slate-400">
                    Document Content
                  </label>
                  <span className="text-[11px] font-mono text-[#526B80] dark:text-slate-400">
                    Supports facts (X is a Y, X requires Y) &amp; rules (IF P THEN Q)
                  </span>
                </div>
                <textarea
                  rows={7}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg glass-input text-xs font-mono text-[#10243A] dark:text-slate-200 leading-relaxed"
                  placeholder={`# Example Symbolic Document\nFirewall is a Security Appliance.\nSecurity Appliance requires Packet Inspection.\nIF Intrusion Detected THEN Firewall triggers Port Isolation.`}
                />
              </div>

              {errorMsg && (
                <div className="text-xs text-rose-700 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[#526B80] dark:text-slate-300 glass-card hover:text-[#10243A] dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
                >
                  Construct Knowledge Base
                </button>
              </div>
            </form>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
