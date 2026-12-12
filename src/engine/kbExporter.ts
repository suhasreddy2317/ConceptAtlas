import {
  ExportFormat,
  KnowledgeBase,
  StoredDocumentState,
} from '../types/kb';

export interface AxiomGraphSnapshot {
  axiomgraphVersion: 1;
  exportedAt: string;
  document: StoredDocumentState;
  knowledgeBase: {
    stats: KnowledgeBase['stats'];
    nodes: KnowledgeBase['nodes'];
    triples: KnowledgeBase['triples'];
    rules: KnowledgeBase['rules'];
    inferenceSteps: KnowledgeBase['inferenceSteps'];
  };
}

export interface ExportFormatOption {
  format: ExportFormat;
  label: string;
  extension: string;
  badge: string;
  description: string;
}

export const EXPORT_FORMAT_OPTIONS: ExportFormatOption[] = [
  {
    format: 'markdown',
    label: 'Markdown Report',
    extension: 'md',
    badge: '.MD',
    description: 'Readable document, facts & rules',
  },
  {
    format: 'text',
    label: 'Plain Text',
    extension: 'txt',
    badge: '.TXT',
    description: 'Symbolic facts & IF-THEN rules',
  },
  {
    format: 'json',
    label: 'JSON Snapshot',
    extension: 'json',
    badge: '.JSON',
    description: 'Full lossless KB & re-import backup',
  },
  {
    format: 'csv',
    label: 'Triples CSV',
    extension: 'csv',
    badge: '.CSV',
    description: 'Spreadsheet table of all triples',
  },
  {
    format: 'turtle',
    label: 'RDF Turtle',
    extension: 'ttl',
    badge: '.TTL',
    description: 'Semantic Web graph triples',
  },
];

function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'concept_atlas_knowledge_base';
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toTurtleIri(prefix: string, raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${prefix}:${slug || 'item'}`;
}

function escapeTurtleLiteral(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n');
}

export function buildExportPayload(
  docState: StoredDocumentState,
  kb: KnowledgeBase,
  format: ExportFormat
): { filename: string; mimeType: string; content: string } {
  const baseName = sanitizeFilename(kb.documentTitle || docState.title);
  const explicitTriples = kb.triples.filter((t) => !t.isInferred);
  const inferredTriples = kb.triples.filter((t) => t.isInferred);

  switch (format) {
    case 'json': {
      const snapshot: AxiomGraphSnapshot = {
        axiomgraphVersion: 1,
        exportedAt: new Date().toISOString(),
        document: docState,
        knowledgeBase: {
          stats: kb.stats,
          nodes: kb.nodes,
          triples: kb.triples,
          rules: kb.rules,
          inferenceSteps: kb.inferenceSteps,
        },
      };
      return {
        filename: `${baseName}.json`,
        mimeType: 'application/json;charset=utf-8',
        content: JSON.stringify(snapshot, null, 2),
      };
    }

    case 'markdown': {
      const lines: string[] = [
        `# ${kb.documentTitle}`,
        '',
        `> Exported from Concept Atlas (${kb.format.toUpperCase()} source) · ${kb.stats.totalNodes} nodes · ${kb.stats.explicitTriples} explicit facts · +${kb.stats.inferredTriples} inferred facts · ${kb.stats.totalRules} rules`,
        '',
        '## Source Document',
        '',
        docState.content.trim(),
        '',
      ];

      if (docState.customTriples.length > 0 || docState.customRules.length > 0) {
        lines.push('## User-Added Axioms', '');
        for (const ct of docState.customTriples) {
          lines.push(`- ${ct.subject} ${ct.predicate} ${ct.object}.`);
        }
        for (const cr of docState.customRules) {
          lines.push(`- ${cr.sourceSentence}.`);
        }
        lines.push('');
      }

      lines.push('## Extracted Explicit Facts', '');
      for (const t of explicitTriples) {
        lines.push(`- **${t.subjectLabel}** \`${t.predicate}\` **${t.objectLabel}**`);
      }

      if (inferredTriples.length > 0) {
        lines.push('', '## Inferred Facts (Forward Chaining)', '');
        for (const t of inferredTriples) {
          lines.push(
            `- **${t.subjectLabel}** \`${t.predicate}\` **${t.objectLabel}** _(Depth ${t.hopDepth}${
              t.ruleName ? ` · via ${t.ruleName}` : ''
            })_`
          );
        }
      }

      if (kb.rules.length > 0) {
        lines.push('', '## Production Rules', '');
        for (const r of kb.rules) {
          lines.push(`- **${r.name}**: ${r.sourceSentence}`);
        }
      }

      return {
        filename: `${baseName}.md`,
        mimeType: 'text/markdown;charset=utf-8',
        content: lines.join('\n'),
      };
    }

    case 'text': {
      const lines: string[] = [
        `DOCUMENT: ${kb.documentTitle}`,
        `SUMMARY: ${kb.stats.totalNodes} nodes | ${kb.stats.explicitTriples} explicit facts | +${kb.stats.inferredTriples} inferred facts | ${kb.stats.totalRules} rules`,
        '',
        '=== SOURCE CONTENT ===',
        docState.content.trim(),
        '',
      ];

      if (docState.customTriples.length > 0 || docState.customRules.length > 0) {
        lines.push('=== USER-ADDED AXIOMS ===');
        for (const ct of docState.customTriples) {
          lines.push(`${ct.subject} ${ct.predicate} ${ct.object}.`);
        }
        for (const cr of docState.customRules) {
          lines.push(`${cr.sourceSentence}.`);
        }
        lines.push('');
      }

      lines.push('=== EXPLICIT FACTS ===');
      for (const t of explicitTriples) {
        lines.push(`${t.subjectLabel} -> ${t.predicate} -> ${t.objectLabel}`);
      }

      if (inferredTriples.length > 0) {
        lines.push('', '=== INFERRED FACTS ===');
        for (const t of inferredTriples) {
          lines.push(
            `${t.subjectLabel} -> ${t.predicate} -> ${t.objectLabel} [Depth ${t.hopDepth}${
              t.ruleName ? `, via ${t.ruleName}` : ''
            }]`
          );
        }
      }

      if (kb.rules.length > 0) {
        lines.push('', '=== PRODUCTION RULES ===');
        for (const r of kb.rules) {
          lines.push(`${r.name}: ${r.sourceSentence}`);
        }
      }

      return {
        filename: `${baseName}.txt`,
        mimeType: 'text/plain;charset=utf-8',
        content: lines.join('\n'),
      };
    }

    case 'csv': {
      const header = [
        'Type',
        'Subject',
        'Predicate',
        'Object',
        'HopDepth',
        'Rule',
        'Section',
        'SourceClause',
      ].join(',');

      const rows = kb.triples.map((t) =>
        [
          escapeCsvCell(t.isInferred ? 'Inferred' : 'Explicit'),
          escapeCsvCell(t.subjectLabel),
          escapeCsvCell(t.predicate),
          escapeCsvCell(t.objectLabel),
          escapeCsvCell(t.hopDepth),
          escapeCsvCell(t.ruleName ?? ''),
          escapeCsvCell(t.sectionTitle ?? ''),
          escapeCsvCell(t.sourceSentence),
        ].join(',')
      );

      return {
        filename: `${baseName}_triples.csv`,
        mimeType: 'text/csv;charset=utf-8',
        content: [header, ...rows].join('\n'),
      };
    }

    case 'turtle': {
      const lines: string[] = [
        `@prefix ca: <http://conceptatlas.local/ontology/> .`,
        `@prefix res: <http://conceptatlas.local/resource/> .`,
        `@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .`,
        '',
        `# Concept Atlas RDF Turtle Export: ${kb.documentTitle}`,
        '',
      ];

      for (const node of kb.nodes) {
        const iri = toTurtleIri('res', node.normalizedKey || node.label);
        lines.push(`${iri} rdfs:label "${escapeTurtleLiteral(node.label)}" .`);
      }

      lines.push('');

      for (const t of kb.triples) {
        const subjIri = toTurtleIri('res', t.subjectId || t.subjectLabel);
        const predIri =
          t.predicate === 'is_a'
            ? 'rdfs:subClassOf'
            : toTurtleIri('ca', t.predicate);
        const objIri = toTurtleIri('res', t.objectId || t.objectLabel);
        lines.push(
          `${subjIri} ${predIri} ${objIri} . # ${t.isInferred ? `inferred (depth ${t.hopDepth})` : 'explicit'}`
        );
      }

      return {
        filename: `${baseName}.ttl`,
        mimeType: 'text/turtle;charset=utf-8',
        content: lines.join('\n'),
      };
    }
  }
}

export function triggerKnowledgeBaseExport(
  docState: StoredDocumentState,
  kb: KnowledgeBase,
  format: ExportFormat
): void {
  const { filename, mimeType, content } = buildExportPayload(docState, kb, format);
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAxiomGraphSnapshot(rawText: string): StoredDocumentState | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<AxiomGraphSnapshot>;
    if (
      parsed &&
      parsed.axiomgraphVersion === 1 &&
      parsed.document &&
      typeof parsed.document.title === 'string' &&
      typeof parsed.document.content === 'string' &&
      typeof parsed.document.format === 'string'
    ) {
      return {
        id: parsed.document.id || `imported-snapshot-${Date.now()}`,
        title: parsed.document.title,
        format: parsed.document.format,
        content: parsed.document.content,
        sampleQuestions: Array.isArray(parsed.document.sampleQuestions)
          ? parsed.document.sampleQuestions
          : [],
        benchmarkSuite: Array.isArray(parsed.document.benchmarkSuite)
          ? parsed.document.benchmarkSuite
          : [],
        customTriples: Array.isArray(parsed.document.customTriples)
          ? parsed.document.customTriples
          : [],
        customRules: Array.isArray(parsed.document.customRules)
          ? parsed.document.customRules
          : [],
      };
    }
  } catch {
    // Not an AxiomGraph JSON snapshot
  }
  return null;
}
