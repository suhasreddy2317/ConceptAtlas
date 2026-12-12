import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Download } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  EXPORT_FORMAT_OPTIONS,
  triggerKnowledgeBaseExport,
} from '../engine/kbExporter';
import { ExportFormat, KnowledgeBase, StoredDocumentState } from '../types/kb';

interface ExportMenuProps {
  docState: StoredDocumentState;
  kb: KnowledgeBase;
  compact?: boolean;
  align?: 'left' | 'right';
}

export const ExportMenu: React.FC<ExportMenuProps> = ({
  docState,
  kb,
  compact = false,
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const [exportedBadge, setExportedBadge] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelectFormat = (format: ExportFormat, badge: string) => {
    triggerKnowledgeBaseExport(docState, kb, format);
    setOpen(false);
    setExportedBadge(badge);
    window.setTimeout(() => setExportedBadge(null), 1800);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Export Knowledge Base in Markdown, Text, JSON Snapshot, CSV, or RDF Turtle"
        className={`inline-flex items-center gap-1.5 rounded-lg font-medium glass-card hover:border-[#08BFD2]/60 text-[#10243A] dark:text-slate-100 transition-all cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        {exportedBadge ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-emerald-700 dark:text-emerald-300">
              Saved {exportedBadge}
            </span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5 text-[#0891B2] dark:text-cyan-400 shrink-0" />
            <span>Export</span>
            <ChevronDown
              className={`w-3 h-3 text-[#526B80] dark:text-slate-400 transition-transform ${
                open ? 'rotate-180' : ''
              }`}
            />
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            role="menu"
            className={`absolute ${
              align === 'right' ? 'right-0' : 'left-0'
            } mt-2 w-64 rounded-xl glass-elevated shadow-xl border border-[rgba(65,150,180,0.28)] dark:border-white/15 p-1.5 z-50`}
          >
            <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#526B80] dark:text-slate-400">
              Export Knowledge Base As
            </div>
            <div className="space-y-0.5">
              {EXPORT_FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.format}
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelectFormat(opt.format, opt.badge)}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#08BFD2]/12 dark:hover:bg-cyan-500/15 transition-colors flex items-start justify-between gap-2 cursor-pointer group"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#10243A] dark:text-slate-100 group-hover:text-[#0891B2] dark:group-hover:text-cyan-300 transition-colors">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-[#526B80] dark:text-slate-400 truncate">
                      {opt.description}
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#DCEFF8] dark:bg-white/10 text-[#0891B2] dark:text-cyan-300 shrink-0">
                    {opt.badge}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
