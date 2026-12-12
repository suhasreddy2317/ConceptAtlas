import {
  DocumentFormat,
  KnowledgeBase,
  KnowledgeNode,
  KnowledgeTriple,
  NodeCategory,
  ProductionRule,
  TriplePattern,
} from '../types/kb';
import { runForwardChaining } from './inferenceEngine';

export function normalizeKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/^(the|a|an)\s+/i, '')
    .replace(/[^a-z0-9\s\-_/+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanLabel(text: string): string {
  return text
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/^(the|a|an)\s+/i, '')
    .replace(/[.?!;:,]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeTripleId(s: string, p: string, o: string): string {
  return `${s}::${p}::${o}`;
}

interface RelationGrammarRule {
  regex: RegExp;
  predicate: string;
  invert?: boolean;
  splitObjectList?: boolean;
}

const GRAMMAR_RULES: RelationGrammarRule[] = [
  { regex: /^(.+?)\s+is\s+a\s+subclass\s+of\s+(.+)$/i, predicate: 'is_a' },
  { regex: /^(.+?)\s+is\s+a\s+type\s+of\s+(.+)$/i, predicate: 'is_a' },
  { regex: /^(.+?)\s+are\s+types\s+of\s+(.+)$/i, predicate: 'is_a' },
  { regex: /^(.+?)\s+inherits\s+from\s+(.+)$/i, predicate: 'is_a' },
  { regex: /^(.+?)\s+is\s+(?:a|an)\s+(.+)$/i, predicate: 'is_a' },

  { regex: /^(.+?)\s+consists\s+of\s+(.+)$/i, predicate: 'has_part', splitObjectList: true },
  { regex: /^(.+?)\s+comprises\s+(.+)$/i, predicate: 'has_part', splitObjectList: true },
  { regex: /^(.+?)\s+includes\s+(.+)$/i, predicate: 'includes', splitObjectList: true },
  { regex: /^(.+?)\s+contains\s+(.+)$/i, predicate: 'contains', splitObjectList: true },
  { regex: /^(.+?)\s+is\s+part\s+of\s+(.+)$/i, predicate: 'part_of' },

  { regex: /^(.+?)\s+requires\s+(.+)$/i, predicate: 'requires', splitObjectList: true },
  { regex: /^(.+?)\s+depends\s+on\s+(.+)$/i, predicate: 'requires', splitObjectList: true },
  { regex: /^(.+?)\s+needs\s+(.+)$/i, predicate: 'requires', splitObjectList: true },
  { regex: /^(.+?)\s+is\s+required\s+for\s+(.+)$/i, predicate: 'requires', invert: true },

  { regex: /^(.+?)\s+triggers\s+(.+)$/i, predicate: 'triggers', splitObjectList: true },
  { regex: /^(.+?)\s+causes\s+(.+)$/i, predicate: 'causes', splitObjectList: true },
  { regex: /^(.+?)\s+leads\s+to\s+(.+)$/i, predicate: 'causes', splitObjectList: true },
  { regex: /^(.+?)\s+results\s+in\s+(.+)$/i, predicate: 'causes', splitObjectList: true },

  { regex: /^(.+?)\s+guarantees\s+(.+)$/i, predicate: 'guarantees', splitObjectList: true },
  { regex: /^(.+?)\s+provides\s+(.+)$/i, predicate: 'provides', splitObjectList: true },
  { regex: /^(.+?)\s+maintains\s+(.+)$/i, predicate: 'maintains', splitObjectList: true },
  { regex: /^(.+?)\s+emits\s+(.+)$/i, predicate: 'emits', splitObjectList: true },
  { regex: /^(.+?)\s+processes\s+(.+)$/i, predicate: 'processes', splitObjectList: true },
  { regex: /^(.+?)\s+violates\s+(.+)$/i, predicate: 'violates', splitObjectList: true },
  { regex: /^(.+?)\s+reduces\s+(.+)$/i, predicate: 'reduces', splitObjectList: true },
  { regex: /^(.+?)\s+prevents\s+(.+)$/i, predicate: 'prevents', splitObjectList: true },
  { regex: /^(.+?)\s+enables\s+(.+)$/i, predicate: 'enables', splitObjectList: true },
  { regex: /^(.+?)\s+mitigates\s+(.+)$/i, predicate: 'mitigates', splitObjectList: true },
  { regex: /^(.+?)\s+produces\s+(.+)$/i, predicate: 'produces', splitObjectList: true },
  { regex: /^(.+?)\s+uses\s+(.+)$/i, predicate: 'uses', splitObjectList: true },
  { regex: /^(.+?)\s+stores\s+(.+)$/i, predicate: 'stores', splitObjectList: true },
  { regex: /^(.+?)\s+powers\s+(.+)$/i, predicate: 'powers', splitObjectList: true },
  { regex: /^(.+?)\s+cools\s+(.+)$/i, predicate: 'cools', splitObjectList: true },
  { regex: /^(.+?)\s+feeds\s+(.+)$/i, predicate: 'feeds', splitObjectList: true },
  { regex: /^(.+?)\s+charges\s+(.+)$/i, predicate: 'charges', splitObjectList: true },
  { regex: /^(.+?)\s+executes\s+(.+)$/i, predicate: 'executes', splitObjectList: true },
  { regex: /^(.+?)\s+located\s+in\s+(.+)$/i, predicate: 'located_in' },
  { regex: /^(.+?)\s+created\s+by\s+(.+)$/i, predicate: 'created_by' },
  { regex: /^(.+?)\s+invented\s+(.+)$/i, predicate: 'invented' },
  { regex: /^(.+?)\s+transitions\s+to\s+(.+)$/i, predicate: 'transitions_to' },
  { regex: /^(.+?)\s+becomes\s+(.+)$/i, predicate: 'becomes' },
  { regex: /^(.+?)\s+enters\s+(.+)$/i, predicate: 'enters' },
  { regex: /^(.+?)\s+falls\s+below\s+(.+)$/i, predicate: 'falls_below' },
  { regex: /^(.+?)\s+exceeds\s+(.+)$/i, predicate: 'exceeds' },
  { regex: /^(.+?)\s+has\s+(.+)$/i, predicate: 'has', splitObjectList: true },
];

function splitListItems(raw: string): string[] {
  // Splits "Leader Node, Follower Node, and Candidate Node" deterministically
  const normalized = raw.replace(/,\s+and\s+/gi, ', ').replace(/\s+and\s+/gi, ', ');
  return normalized
    .split(',')
    .map((part) => cleanLabel(part))
    .filter((part) => part.length > 0 && part.length < 80);
}

export function parseClauseToPattern(clause: string): TriplePattern | null {
  const cleaned = cleanLabel(clause);
  if (!cleaned) return null;

  for (const rule of GRAMMAR_RULES) {
    const m = cleaned.match(rule.regex);
    if (m) {
      const subj = cleanLabel(rule.invert ? m[2] : m[1]);
      const obj = cleanLabel(rule.invert ? m[1] : m[2]);
      if (subj && obj) {
        return {
          subject: normalizeKey(subj),
          predicate: rule.predicate,
          object: normalizeKey(obj),
        };
      }
    }
  }

  // Fallback for compact state predicates like "Heartbeat Timeout occurs", "Sepsis Alert activates", "Blood Culture ordered"
  const stateVerbs = [
    'occurs',
    'activates',
    'triggers',
    'halts',
    'halt',
    'ordered',
    'administered',
    'confirmed',
    'initiated',
    'diagnosed',
    'completed',
    'awarded',
    'granted',
    'satisfied',
    'met',
    'continues',
    'present',
    'stalled',
    'active',
  ];

  // Pattern: "<Entity> is <state>"
  const isStateMatch = cleaned.match(/^(.+?)\s+(?:is|are)\s+([a-zA-Z0-9\s\-]+)$/i);
  if (isStateMatch) {
    return {
      subject: normalizeKey(cleanLabel(isStateMatch[1])),
      predicate: 'status',
      object: normalizeKey(cleanLabel(isStateMatch[2])),
    };
  }

  // Pattern: "<Entity> <single-state-verb>"
  const words = cleaned.split(/\s+/);
  const lastWord = words[words.length - 1]?.toLowerCase() ?? '';
  if (words.length >= 2 && stateVerbs.includes(lastWord)) {
    const subj = words.slice(0, -1).join(' ');
    return {
      subject: normalizeKey(cleanLabel(subj)),
      predicate: 'state',
      object: normalizeKey(lastWord),
    };
  }

  // Pattern: "<Subject> <verb> <Object>" generic 3+ token clause
  const genericVerbMatch = cleaned.match(
    /^([A-Z0-9][A-Za-z0-9\-\s]{1,40}?)\s+(is|are|has|receives|experiences|becomes|enters|orders|triggers|activates|causes|requires)\s+(.+)$/i
  );
  if (genericVerbMatch) {
    return {
      subject: normalizeKey(cleanLabel(genericVerbMatch[1])),
      predicate: normalizeKey(genericVerbMatch[2]).replace(/\s+/g, '_'),
      object: normalizeKey(cleanLabel(genericVerbMatch[3])),
    };
  }

  // Single event/condition fallback
  return {
    subject: normalizeKey(cleaned),
    predicate: 'state',
    object: 'active',
  };
}

class KBBuilder {
  private nodesMap = new Map<string, KnowledgeNode>();
  private triplesMap = new Map<string, KnowledgeTriple>();
  private rules: ProductionRule[] = [];
  private labelRegistry = new Map<string, string>();

  ensureNode(
    rawLabel: string,
    category: NodeCategory = 'entity',
    sectionTitle?: string
  ): KnowledgeNode {
    const label = cleanLabel(rawLabel);
    const key = normalizeKey(label) || label.toLowerCase();
    const existing = this.nodesMap.get(key);
    if (existing) {
      if (sectionTitle && !existing.sourceSections.includes(sectionTitle)) {
        existing.sourceSections.push(sectionTitle);
      }
      if (category === 'concept' && existing.category === 'entity') {
        existing.category = 'concept';
      }
      return existing;
    }

    const displayLabel = this.labelRegistry.get(key) ?? label;
    this.labelRegistry.set(key, displayLabel);

    const node: KnowledgeNode = {
      id: key,
      label: displayLabel,
      normalizedKey: key,
      category,
      attributes: {},
      sourceSections: sectionTitle ? [sectionTitle] : [],
    };
    this.nodesMap.set(key, node);
    return node;
  }

  addAttribute(rawEntity: string, attrName: string, attrValue: string, sectionTitle?: string) {
    const node = this.ensureNode(rawEntity, 'entity', sectionTitle);
    const key = cleanLabel(attrName);
    const val = attrValue.trim();
    if (!key || !val) return;
    if (!node.attributes[key]) {
      node.attributes[key] = [];
    }
    if (!node.attributes[key].includes(val)) {
      node.attributes[key].push(val);
    }
  }

  addTriple(
    subjectRaw: string,
    predicateRaw: string,
    objectRaw: string,
    sourceSentence: string,
    sectionTitle?: string
  ) {
    const subjLabel = cleanLabel(subjectRaw);
    const objLabel = cleanLabel(objectRaw);
    const predicate = predicateRaw.toLowerCase().replace(/\s+/g, '_');
    if (!subjLabel || !objLabel || subjLabel.length > 90 || objLabel.length > 90) return;

    const subjCategory: NodeCategory = predicate === 'is_a' ? 'entity' : 'entity';
    const objCategory: NodeCategory = predicate === 'is_a' ? 'concept' : 'entity';

    const sNode = this.ensureNode(subjLabel, subjCategory, sectionTitle);
    const oNode = this.ensureNode(objLabel, objCategory, sectionTitle);

    const id = makeTripleId(sNode.id, predicate, oNode.id);
    if (!this.triplesMap.has(id)) {
      this.triplesMap.set(id, {
        id,
        subjectId: sNode.id,
        subjectLabel: sNode.label,
        predicate,
        objectId: oNode.id,
        objectLabel: oNode.label,
        isInferred: false,
        confidence: 1.0,
        hopDepth: 0,
        sourceSentence: sourceSentence.trim(),
        sectionTitle,
      });
    }
  }

  addRule(rule: ProductionRule) {
    this.rules.push(rule);
    // Ensure referenced nodes exist for clean graph connectivity
    for (const ant of rule.antecedents) {
      if (!ant.subject.startsWith('?')) this.ensureNode(ant.subject, 'entity');
      if (!ant.object.startsWith('?') && ant.predicate !== 'state' && ant.predicate !== 'status') {
        this.ensureNode(ant.object, 'entity');
      }
    }
    if (!rule.consequent.subject.startsWith('?')) {
      this.ensureNode(rule.consequent.subject, 'entity');
    }
    if (
      !rule.consequent.object.startsWith('?') &&
      rule.consequent.predicate !== 'state' &&
      rule.consequent.predicate !== 'status'
    ) {
      this.ensureNode(rule.consequent.object, 'entity');
    }
  }

  buildBase(): { nodes: KnowledgeNode[]; triples: KnowledgeTriple[]; rules: ProductionRule[] } {
    return {
      nodes: Array.from(this.nodesMap.values()),
      triples: Array.from(this.triplesMap.values()),
      rules: this.rules,
    };
  }
}

function parseJsonDocument(rawContent: string, builder: KBBuilder) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    // Fallback to text parsing if invalid JSON
    parseProseDocument(rawContent, builder);
    return;
  }

  if (typeof parsed !== 'object' || parsed === null) return;
  const root = parsed as Record<string, unknown>;

  // Support structured entity/relation/rule manifests
  if (Array.isArray(root.entities)) {
    for (const ent of root.entities) {
      if (typeof ent !== 'object' || ent === null) continue;
      const e = ent as Record<string, unknown>;
      const name = String(e.name ?? e.id ?? e.title ?? '').trim();
      if (!name) continue;

      builder.ensureNode(name, 'entity', 'JSON Entities');

      if (typeof e.type === 'string' && e.type.trim()) {
        builder.addTriple(
          name,
          'is_a',
          e.type.trim(),
          `${name} is a ${e.type.trim()} (JSON entity type)`,
          'JSON Entities'
        );
      }

      if (typeof e.attributes === 'object' && e.attributes !== null) {
        for (const [k, v] of Object.entries(e.attributes as Record<string, unknown>)) {
          builder.addAttribute(name, k, String(v), 'JSON Attributes');
        }
      }

      if (Array.isArray(e.relations)) {
        for (const rel of e.relations) {
          if (typeof rel !== 'object' || rel === null) continue;
          const r = rel as Record<string, unknown>;
          const pred = String(r.predicate ?? r.relation ?? 'relates_to').trim();
          const target = String(r.target ?? r.object ?? '').trim();
          if (pred && target) {
            builder.addTriple(
              name,
              pred,
              target,
              `${name} ${pred} ${target} (JSON relation)`,
              'JSON Relations'
            );
          }
        }
      }
    }
  }

  if (Array.isArray(root.rules)) {
    root.rules.forEach((rawRule, idx) => {
      if (typeof rawRule !== 'object' || rawRule === null) return;
      const rr = rawRule as Record<string, unknown>;
      const name = String(rr.name ?? `JSON Rule ${idx + 1}`);
      const antecedents: TriplePattern[] = [];
      const rawIf = Array.isArray(rr.if) ? rr.if : rr.if ? [rr.if] : [];
      for (const ant of rawIf) {
        if (typeof ant === 'object' && ant !== null) {
          const a = ant as Record<string, unknown>;
          antecedents.push({
            subject: normalizeKey(String(a.subject ?? '')),
            predicate: normalizeKey(String(a.predicate ?? 'state')).replace(/\s+/g, '_'),
            object: normalizeKey(String(a.object ?? 'active')),
          });
        }
      }
      if (typeof rr.then === 'object' && rr.then !== null && antecedents.length > 0) {
        const t = rr.then as Record<string, unknown>;
        const consequent: TriplePattern = {
          subject: normalizeKey(String(t.subject ?? '')),
          predicate: normalizeKey(String(t.predicate ?? 'state')).replace(/\s+/g, '_'),
          object: normalizeKey(String(t.object ?? 'active')),
        };
        builder.addRule({
          id: `rule-json-${idx + 1}`,
          name,
          antecedents,
          consequent,
          sourceSentence: `IF ${antecedents
            .map((a) => `${a.subject} ${a.predicate} ${a.object}`)
            .join(' AND ')} THEN ${consequent.subject} ${consequent.predicate} ${consequent.object}`,
        });
      }
    });
  }

  // Also walk arbitrary JSON properties so any uploaded JSON works seamlessly
  function walkGenericJson(obj: Record<string, unknown>, parentLabel: string) {
    for (const [key, value] of Object.entries(obj)) {
      if (['entities', 'rules', 'documentTitle'].includes(key)) continue;
      if (value === null || value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'object' && item !== null) {
            const childObj = item as Record<string, unknown>;
            const childName = String(
              childObj.name ?? childObj.title ?? childObj.id ?? `${key} Item`
            );
            builder.addTriple(
              parentLabel,
              key,
              childName,
              `${parentLabel} ${key} ${childName}`,
              'JSON Structure'
            );
            walkGenericJson(childObj, childName);
          } else {
            builder.addTriple(
              parentLabel,
              key,
              String(item),
              `${parentLabel} ${key} ${String(item)}`,
              'JSON Structure'
            );
          }
        }
      } else if (typeof value === 'object') {
        const subObj = value as Record<string, unknown>;
        const subName = String(subObj.name ?? subObj.title ?? key);
        builder.addTriple(
          parentLabel,
          'has_component',
          subName,
          `${parentLabel} has_component ${subName}`,
          'JSON Structure'
        );
        walkGenericJson(subObj, subName);
      } else {
        builder.addAttribute(parentLabel, key, String(value), 'JSON Properties');
      }
    }
  }

  const rootTitle = String(root.documentTitle ?? root.title ?? root.name ?? 'JSON Document');
  walkGenericJson(root, rootTitle);
}

function parseProseDocument(rawContent: string, builder: KBBuilder) {
  const lines = rawContent.split(/\r?\n/);
  let currentSection = 'General';
  let ruleCounter = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Detect Markdown or Section headings
    const mdHeading = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (mdHeading) {
      currentSection = cleanLabel(mdHeading[1]);
      continue;
    }

    const sectionHeading = trimmed.match(/^Section\s+\d+\s*:\s*(.+)$/i);
    if (sectionHeading) {
      currentSection = cleanLabel(sectionHeading[1]);
      continue;
    }

    // Split multi-sentence lines cleanly on period followed by space/EOL (while preserving decimals like 3.7 or 4.0)
    const sentences = trimmed
      .split(/(?<!\d)\.(?!\d)(?:\s+|$)/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      // 1. Explicit Production Rule: IF <ant1> [AND <ant2>] THEN <cons>
      const ruleMatch = sentence.match(/^IF\s+(.+?)\s+THEN\s+(.+)$/i);
      if (ruleMatch) {
        const antClauses = ruleMatch[1].split(/\s+AND\s+/i);
        const antecedents = antClauses
          .map((c) => parseClauseToPattern(c))
          .filter((p): p is TriplePattern => p !== null);
        const consequent = parseClauseToPattern(ruleMatch[2]);

        if (antecedents.length > 0 && consequent) {
          ruleCounter++;
          builder.addRule({
            id: `rule-doc-${ruleCounter}`,
            name: `Rule R${ruleCounter} (${currentSection})`,
            antecedents,
            consequent,
            sourceSentence: sentence,
          });
          continue;
        }
      }

      // 2. When-clause rule: WHEN <cond>, <cons>
      const whenMatch = sentence.match(/^WHEN\s+(.+?),\s+(.+)$/i);
      if (whenMatch) {
        const ant = parseClauseToPattern(whenMatch[1]);
        const cons = parseClauseToPattern(whenMatch[2]);
        if (ant && cons) {
          ruleCounter++;
          builder.addRule({
            id: `rule-doc-${ruleCounter}`,
            name: `Rule R${ruleCounter} (${currentSection})`,
            antecedents: [ant],
            consequent: cons,
            sourceSentence: sentence,
          });
          continue;
        }
      }

      // 3. Entity — Attribute: Value frame slot
      const entityAttrMatch = sentence.match(/^(.+?)\s+[—–-]{1,2}\s+([^:]+):\s*(.+)$/);
      if (entityAttrMatch) {
        builder.addAttribute(
          entityAttrMatch[1],
          entityAttrMatch[2],
          entityAttrMatch[3],
          currentSection
        );
        builder.addTriple(
          entityAttrMatch[1],
          `has_${normalizeKey(entityAttrMatch[2]).replace(/\s+/g, '_')}`,
          entityAttrMatch[3],
          sentence,
          currentSection
        );
        continue;
      }

      // 4. Generic Key: Value inside a section
      const kvMatch = sentence.match(/^([A-Za-z0-9\s\-/]{2,40}):\s+(.+)$/);
      if (kvMatch && !/^http/i.test(kvMatch[1])) {
        const subject = currentSection !== 'General' ? currentSection : kvMatch[1];
        builder.addAttribute(subject, kvMatch[1], kvMatch[2], currentSection);
        continue;
      }

      // 5. Propositional Triple Grammar Matching
      let matched = false;
      const candidateClause = sentence.replace(/^[-*•]\s+/, '').trim();
      for (const rule of GRAMMAR_RULES) {
        const m = candidateClause.match(rule.regex);
        if (m) {
          const rawSubj = rule.invert ? m[2] : m[1];
          const rawObj = rule.invert ? m[1] : m[2];
          if (rule.splitObjectList) {
            const items = splitListItems(rawObj);
            for (const item of items) {
              builder.addTriple(rawSubj, rule.predicate, item, sentence, currentSection);
            }
          } else {
            builder.addTriple(rawSubj, rule.predicate, rawObj, sentence, currentSection);
          }
          matched = true;
          break;
        }
      }

      // 6. Bullet-point shorthand inheriting section subject
      if (!matched && /^[-*•]\s+/.test(sentence) && currentSection !== 'General') {
        const bulletText = cleanLabel(sentence);
        if (bulletText) {
          builder.addTriple(currentSection, 'includes', bulletText, sentence, currentSection);
        }
      }
    }
  }
}

export function constructKnowledgeBase(params: {
  documentId: string;
  documentTitle: string;
  format: DocumentFormat;
  rawContent: string;
  customTriples?: Array<{ subject: string; predicate: string; object: string }>;
  customRules?: ProductionRule[];
}): KnowledgeBase {
  const startTime = performance.now();
  const builder = new KBBuilder();

  if (params.format === 'json') {
    parseJsonDocument(params.rawContent, builder);
  } else {
    parseProseDocument(params.rawContent, builder);
  }

  // Merge user-defined axioms if present
  if (params.customTriples) {
    for (const ct of params.customTriples) {
      builder.addTriple(
        ct.subject,
        ct.predicate,
        ct.object,
        `User Axiom: ${ct.subject} ${ct.predicate} ${ct.object}`,
        'User Axioms'
      );
    }
  }

  if (params.customRules) {
    for (const cr of params.customRules) {
      builder.addRule(cr);
    }
  }

  const base = builder.buildBase();

  // Execute Forward-Chaining Fixpoint Saturation
  const { allTriples, inferenceSteps, rulesFired, saturationPasses } = runForwardChaining(
    base.triples,
    base.rules
  );

  // Sync any newly referenced inferred nodes
  const nodeMap = new Map<string, KnowledgeNode>(base.nodes.map((n) => [n.id, n]));
  for (const t of allTriples) {
    if (!nodeMap.has(t.subjectId)) {
      nodeMap.set(t.subjectId, {
        id: t.subjectId,
        label: t.subjectLabel,
        normalizedKey: t.subjectId,
        category: 'entity',
        attributes: {},
        sourceSections: ['Inferred'],
        isInferredOnly: true,
      });
    }
    if (!nodeMap.has(t.objectId)) {
      nodeMap.set(t.objectId, {
        id: t.objectId,
        label: t.objectLabel,
        normalizedKey: t.objectId,
        category: t.predicate === 'is_a' ? 'concept' : 'entity',
        attributes: {},
        sourceSections: ['Inferred'],
        isInferredOnly: true,
      });
    }
  }

  const explicitCount = allTriples.filter((t) => !t.isInferred).length;
  const inferredCount = allTriples.filter((t) => t.isInferred).length;

  return {
    documentId: params.documentId,
    documentTitle: params.documentTitle,
    format: params.format,
    rawContent: params.rawContent,
    nodes: Array.from(nodeMap.values()),
    triples: allTriples,
    rules: base.rules,
    inferenceSteps,
    stats: {
      explicitTriples: explicitCount,
      inferredTriples: inferredCount,
      totalNodes: nodeMap.size,
      totalRules: base.rules.length,
      rulesFired,
      saturationPasses,
      constructionTimeMs: Number((performance.now() - startTime).toFixed(2)),
    },
  };
}
