import {
  GoalQuery,
  InferenceStep,
  KnowledgeBase,
  KnowledgeNode,
  KnowledgeTriple,
  QueryIntentType,
  QueryResult,
  ReasoningPath,
} from '../types/kb';
import { runForwardChaining } from './inferenceEngine';
import { cleanLabel, normalizeKey, parseClauseToPattern } from './symbolicParser';

function resolveEntityFromText(
  text: string,
  nodes: KnowledgeNode[]
): KnowledgeNode | null {
  const norm = normalizeKey(text);
  if (!norm) return null;

  // 1. Exact normalized key match
  const exact = nodes.find((n) => n.normalizedKey === norm);
  if (exact) return exact;

  // 2. Substring match favoring longest matching node key
  const candidates = nodes
    .filter((n) => norm.includes(n.normalizedKey) || n.normalizedKey.includes(norm))
    .sort((a, b) => b.normalizedKey.length - a.normalizedKey.length);

  if (candidates.length > 0) return candidates[0];

  // 3. Token overlap scoring (deterministic set intersection)
  const qTokens = new Set(norm.split(' ').filter((w) => w.length > 1));
  let bestNode: KnowledgeNode | null = null;
  let bestScore = 0;

  for (const node of nodes) {
    const nTokens = node.normalizedKey.split(' ').filter((w) => w.length > 1);
    const hits = nTokens.filter((t) => qTokens.has(t)).length;
    const score = hits / Math.max(nTokens.length, 1);
    if (hits > 0 && score > bestScore && score >= 0.5) {
      bestScore = score;
      bestNode = node;
    }
  }

  return bestNode;
}

function findAllEntitiesInText(
  text: string,
  nodes: KnowledgeNode[]
): KnowledgeNode[] {
  const norm = normalizeKey(text);
  // Sort longest keys first so "Raft Consensus" matches before "Raft"
  const sorted = [...nodes].sort(
    (a, b) => b.normalizedKey.length - a.normalizedKey.length
  );
  const found: KnowledgeNode[] = [];
  let remaining = norm;

  for (const node of sorted) {
    if (node.normalizedKey.length < 2) continue;
    if (remaining.includes(node.normalizedKey)) {
      found.push(node);
      remaining = remaining.replace(node.normalizedKey, ' ');
    }
  }

  return found;
}

export function classifyAndParseQuestion(
  question: string,
  nodes: KnowledgeNode[]
): GoalQuery {
  const trimmed = question.trim().replace(/[?]+$/, '');

  // 1. Conditional What-If: "What happens if X..." or "If X, what..."
  const whatIfMatch =
    trimmed.match(/^(?:what\s+happens\s+)?if\s+(.+?)(?:,\s*what.*)?$/i) ??
    trimmed.match(/^when\s+(.+?)(?:,\s*what.*)?$/i);
  if (whatIfMatch) {
    const condRaw = whatIfMatch[1];
    const conditionTerms = condRaw
      .split(/\s+and\s+/i)
      .map((c) => cleanLabel(c))
      .filter(Boolean);
    return {
      intent: 'conditional_what_if',
      conditionTerms,
    };
  }

  // 2. Relationship / Path between two entities: "How does X relate to Y" / "How does X affect Y" / "How does X lead to Y"
  const relationMatch = trimmed.match(
    /^how\s+(?:does|do|is)\s+(.+?)\s+(?:relate\s+to|relates\s+to|affect|lead\s+to|connect\s+to|impact|cause)\s+(.+)$/i
  );
  if (relationMatch) {
    return {
      intent: 'relation_between',
      subjectTerm: cleanLabel(relationMatch[1]),
      objectTerm: cleanLabel(relationMatch[2]),
    };
  }

  // 3. Yes/No verification: "Does X <verb> Y?" or "Is X a Y?"
  const doesVerify = trimmed.match(
    /^(?:does|do)\s+(.+?)\s+(require|requires|maintain|maintains|have|has|use|uses|cause|causes|trigger|triggers|provide|provides|guarantee|guarantees|contain|contains|include|includes|cool|cools|power|powers|feed|feeds)\s+(.+)$/i
  );
  if (doesVerify) {
    const rawVerb = normalizeKey(doesVerify[2]);
    const verbNorm = rawVerb.endsWith('s') && !rawVerb.endsWith('ss') ? rawVerb.slice(0, -1) : rawVerb;
    const predMap: Record<string, string> = {
      require: 'requires',
      maintain: 'maintains',
      use: 'uses',
      cause: 'causes',
      trigger: 'triggers',
      provide: 'provides',
      guarantee: 'guarantees',
      contain: 'contains',
      include: 'includes',
      cool: 'cools',
      power: 'powers',
      feed: 'feeds',
      have: 'has',
    };
    return {
      intent: 'yes_no_verify',
      subjectTerm: cleanLabel(doesVerify[1]),
      predicateHint: predMap[verbNorm] ?? verbNorm,
      objectTerm: cleanLabel(doesVerify[3]),
    };
  }

  const isVerify = trimmed.match(/^(?:is|are)\s+(.+?)\s+(?:a|an|part\s+of)\s+(.+)$/i);
  if (isVerify) {
    return {
      intent: 'yes_no_verify',
      subjectTerm: cleanLabel(isVerify[1]),
      predicateHint: 'is_a',
      objectTerm: cleanLabel(isVerify[2]),
    };
  }

  // 4. List parts / children: "What are the parts of X?" / "What does X consist of / contain / include?"
  const partsOfMatch = trimmed.match(
    /^what\s+(?:are\s+the\s+(?:parts|components|elements|criteria)\s+of|does)\s+(.+?)(?:\s+(?:consist\s+of|contain|include))?$/i
  );
  if (
    partsOfMatch &&
    /(?:parts|components|elements|criteria|consist|contain|include)/i.test(trimmed)
  ) {
    return {
      intent: 'list_children',
      subjectTerm: cleanLabel(partsOfMatch[1]),
    };
  }

  // 5. Attribute lookup: "What are the attributes/properties of X?"
  const attrMatch = trimmed.match(
    /^what\s+are\s+the\s+(?:attributes|properties|specs|specifications|thresholds)\s+of\s+(.+)$/i
  );
  if (attrMatch) {
    return {
      intent: 'attribute_lookup',
      subjectTerm: cleanLabel(attrMatch[1]),
    };
  }

  // 6. Outgoing predicate query: "What does X require/cause/trigger/provide/maintain?"
  const whatDoesMatch = trimmed.match(
    /^what\s+(?:does|do)\s+(.+?)\s+(require|cause|trigger|provide|guarantee|maintain|use|feed|power|cool|emit|process|violate|reduce|produce|enable|prevent|mitigate)$/i
  );
  if (whatDoesMatch) {
    const rawVerb = normalizeKey(whatDoesMatch[2]);
    const predMap: Record<string, string> = {
      require: 'requires',
      cause: 'causes',
      trigger: 'triggers',
      provide: 'provides',
      guarantee: 'guarantees',
      maintain: 'maintains',
      use: 'uses',
      feed: 'feeds',
      power: 'powers',
      cool: 'cools',
      emit: 'emits',
      process: 'processes',
      violate: 'violates',
      reduce: 'reduces',
      produce: 'produces',
      enable: 'enables',
      prevent: 'prevents',
      mitigate: 'mitigates',
    };
    return {
      intent: 'causal_effect',
      subjectTerm: cleanLabel(whatDoesMatch[1]),
      predicateHint: predMap[rawVerb] ?? rawVerb,
    };
  }

  // 7. Incoming causal / trigger query: "What triggers X?" / "What causes X?"
  const whatTriggersMatch = trimmed.match(
    /^what\s+(triggers|causes|requires|cools|powers|feeds|provides|guarantees)\s+(.+)$/i
  );
  if (whatTriggersMatch) {
    return {
      intent: 'causal_why',
      predicateHint: normalizeKey(whatTriggersMatch[1]),
      objectTerm: cleanLabel(whatTriggersMatch[2]),
    };
  }

  // 8. Definition: "What is X?"
  const defMatch = trimmed.match(/^(?:what\s+is|define|explain)\s+(.+)$/i);
  if (defMatch) {
    return {
      intent: 'definition',
      subjectTerm: cleanLabel(defMatch[1]),
    };
  }

  // 9. Fallback: check entities present in question
  const entities = findAllEntitiesInText(trimmed, nodes);
  if (entities.length >= 2) {
    return {
      intent: 'relation_between',
      subjectTerm: entities[0].label,
      objectTerm: entities[1].label,
    };
  }
  if (entities.length === 1) {
    return {
      intent: 'general_entity_search',
      subjectTerm: entities[0].label,
    };
  }

  return {
    intent: 'general_entity_search',
    subjectTerm: cleanLabel(trimmed),
  };
}

/**
 * Breadth-First Search (BFS) over the Semantic Knowledge Graph
 * Finds shortest reasoning path between startNodeId and targetNodeId.
 */
function bfsShortestPath(
  startNodeId: string,
  targetNodeId: string,
  triples: KnowledgeTriple[],
  nodesMap: Map<string, KnowledgeNode>,
  allowedPredicates?: Set<string>,
  directedOnly = true
): ReasoningPath | null {
  if (startNodeId === targetNodeId) return null;

  interface QueueItem {
    nodeId: string;
    pathTriples: KnowledgeTriple[];
    visited: Set<string>;
  }

  const queue: QueueItem[] = [
    {
      nodeId: startNodeId,
      pathTriples: [],
      visited: new Set([startNodeId]),
    },
  ];

  // Prioritize explicit triples over inferred shortcuts so multi-hop proofs show clear intermediate steps
  const sortedTriples = [...triples].sort((a, b) => {
    if (a.isInferred !== b.isInferred) return a.isInferred ? 1 : -1;
    return a.hopDepth - b.hopDepth;
  });

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.pathTriples.length >= 6) continue;

    for (const edge of sortedTriples) {
      if (allowedPredicates && !allowedPredicates.has(edge.predicate)) continue;

      let nextNodeId: string | null = null;
      if (edge.subjectId === current.nodeId) {
        nextNodeId = edge.objectId;
      } else if (!directedOnly && edge.objectId === current.nodeId) {
        nextNodeId = edge.subjectId;
      }

      if (!nextNodeId || current.visited.has(nextNodeId)) continue;

      const nextTriples = [...current.pathTriples, edge];
      if (nextNodeId === targetNodeId) {
        const pathNodes: KnowledgeNode[] = [];
        const startNode = nodesMap.get(startNodeId);
        if (startNode) pathNodes.push(startNode);
        for (const t of nextTriples) {
          const targetId = t.subjectId === pathNodes[pathNodes.length - 1]?.id ? t.objectId : t.subjectId;
          const n = nodesMap.get(targetId);
          if (n) pathNodes.push(n);
        }
        return {
          nodes: pathNodes,
          triples: nextTriples,
          hopCount: nextTriples.length,
          score: nextTriples.reduce((acc, t) => acc + t.confidence, 0) / nextTriples.length,
        };
      }

      const nextVisited = new Set(current.visited);
      nextVisited.add(nextNodeId);
      queue.push({
        nodeId: nextNodeId,
        pathTriples: nextTriples,
        visited: nextVisited,
      });
    }
  }

  return null;
}

function formatTripleProse(t: KnowledgeTriple): string {
  return `${t.subjectLabel} ${t.predicate.replace(/_/g, ' ')} ${t.objectLabel}`;
}

export function answerQuestion(
  rawQuestion: string,
  kb: KnowledgeBase
): QueryResult {
  const startTime = performance.now();
  const nodesMap = new Map(kb.nodes.map((n) => [n.id, n]));
  const goalQuery = classifyAndParseQuestion(rawQuestion, kb.nodes);

  const matchedTriples: KnowledgeTriple[] = [];
  const reasoningPaths: ReasoningPath[] = [];
  const proofSteps: InferenceStep[] = [];
  let status: QueryResult['status'] = 'not_found';
  let answerText = '';

  const collectProvenanceSteps = (triple: KnowledgeTriple) => {
    if (!triple.isInferred) return;
    const step = kb.inferenceSteps.find((s) => s.derivedTriple.id === triple.id);
    if (step && !proofSteps.some((p) => p.stepNumber === step.stepNumber)) {
      proofSteps.push(step);
    }
  };

  // CASE 1: Conditional What-If Simulation using Forward-Chaining Saturation
  if (goalQuery.intent === 'conditional_what_if' && goalQuery.conditionTerms) {
    const hypotheticalTriples: KnowledgeTriple[] = [];
    const directTriggeredTriples: KnowledgeTriple[] = [];

    for (const term of goalQuery.conditionTerms) {
      const pattern = parseClauseToPattern(term);
      if (pattern) {
        hypotheticalTriples.push({
          id: `hyp::${pattern.subject}::${pattern.predicate}::${pattern.object}`,
          subjectId: pattern.subject,
          subjectLabel: cleanLabel(term),
          predicate: pattern.predicate,
          objectId: pattern.object,
          objectLabel: pattern.object,
          isInferred: false,
          confidence: 1.0,
          hopDepth: 0,
          sourceSentence: `Hypothetical premise: ${term}`,
        });
      }

      // Also check direct graph causal links (triggers / causes) from any entity mentioned in condition
      const condNode = resolveEntityFromText(term, kb.nodes);
      if (condNode) {
        const directLinks = kb.triples.filter(
          (t) =>
            t.subjectId === condNode.id &&
            ['triggers', 'causes', 'leads_to'].includes(t.predicate)
        );
        directTriggeredTriples.push(...directLinks);
      }
    }

    const existingIds = new Set(kb.triples.map((t) => t.id));
    const simResult = runForwardChaining(
      [...kb.triples, ...hypotheticalTriples],
      kb.rules
    );

    // Newly derived triples that were not in static KB
    const newlyDerived = simResult.allTriples.filter(
      (t) => t.isInferred && !existingIds.has(t.id)
    );

    const relevantSteps = simResult.inferenceSteps.filter((step) =>
      newlyDerived.some((d) => d.id === step.derivedTriple.id)
    );

    matchedTriples.push(...directTriggeredTriples, ...newlyDerived);
    proofSteps.push(...relevantSteps);

    if (matchedTriples.length > 0) {
      status = 'inferred';
      const statements = matchedTriples.map((t) => formatTripleProse(t));
      answerText = `Under the condition (${goalQuery.conditionTerms.join(' AND ')}), forward-chaining inference derives: ${statements.join('; ')}.`;
    }
  }

  // CASE 2: Relation / Multi-Hop Path Between Two Entities (BFS Graph Search)
  else if (
    goalQuery.intent === 'relation_between' &&
    goalQuery.subjectTerm &&
    goalQuery.objectTerm
  ) {
    const startNode = resolveEntityFromText(goalQuery.subjectTerm, kb.nodes);
    const endNode = resolveEntityFromText(goalQuery.objectTerm, kb.nodes);

    if (startNode && endNode) {
      // Search explicit graph first for full intermediate multi-hop explanation
      const explicitOnly = kb.triples.filter((t) => !t.isInferred);
      const path =
        bfsShortestPath(startNode.id, endNode.id, explicitOnly, nodesMap, undefined, true) ??
        bfsShortestPath(startNode.id, endNode.id, kb.triples, nodesMap, undefined, true) ??
        bfsShortestPath(startNode.id, endNode.id, kb.triples, nodesMap, undefined, false);

      if (path) {
        reasoningPaths.push(path);
        matchedTriples.push(...path.triples);
        path.triples.forEach(collectProvenanceSteps);
        status = path.triples.length > 1 || path.triples.some((t) => t.isInferred)
          ? 'inferred'
          : 'answered';
        const chain = path.triples.map((t) => formatTripleProse(t)).join(' -> ');
        answerText = `${startNode.label} connects to ${endNode.label} across ${path.hopCount} ${
          path.hopCount === 1 ? 'hop' : 'hops'
        }: ${chain}.`;
      }
    }
  }

  // CASE 3: Yes/No Fact Verification via Direct Lookup, Inheritance, or Transitive BFS
  else if (
    goalQuery.intent === 'yes_no_verify' &&
    goalQuery.subjectTerm &&
    goalQuery.objectTerm
  ) {
    const subjNode = resolveEntityFromText(goalQuery.subjectTerm, kb.nodes);
    const objNode = resolveEntityFromText(goalQuery.objectTerm, kb.nodes);

    if (subjNode && objNode) {
      const directHit = kb.triples.find(
        (t) =>
          t.subjectId === subjNode.id &&
          t.objectId === objNode.id &&
          (!goalQuery.predicateHint || t.predicate === goalQuery.predicateHint)
      );

      if (directHit) {
        matchedTriples.push(directHit);
        collectProvenanceSteps(directHit);
        status = directHit.isInferred ? 'inferred' : 'answered';
        answerText = `Yes. ${formatTripleProse(directHit)}${
          directHit.isInferred
            ? ` (inferred via ${directHit.ruleName ?? 'symbolic rule'}).`
            : '.'
        }`;
      } else {
        const path = bfsShortestPath(
          subjNode.id,
          objNode.id,
          kb.triples,
          nodesMap,
          undefined,
          true
        );
        if (path) {
          reasoningPaths.push(path);
          matchedTriples.push(...path.triples);
          path.triples.forEach(collectProvenanceSteps);
          status = 'inferred';
          const chain = path.triples.map((t) => formatTripleProse(t)).join(' -> ');
          answerText = `Yes, by ${path.hopCount}-hop symbolic derivation: ${chain}.`;
        } else {
          status = 'not_found';
          answerText = `No derivation found in the Knowledge Base confirming that ${subjNode.label} ${
            goalQuery.predicateHint?.replace(/_/g, ' ') ?? 'relates to'
          } ${objNode.label}.`;
        }
      }
    }
  }

  // CASE 4: List Parts / Components / Children
  else if (goalQuery.intent === 'list_children' && goalQuery.subjectTerm) {
    const subjNode = resolveEntityFromText(goalQuery.subjectTerm, kb.nodes);
    if (subjNode) {
      const childTriples = kb.triples.filter(
        (t) =>
          t.subjectId === subjNode.id &&
          ['has_part', 'includes', 'contains'].includes(t.predicate)
      );
      if (childTriples.length > 0) {
        matchedTriples.push(...childTriples);
        childTriples.forEach(collectProvenanceSteps);
        status = childTriples.some((t) => t.isInferred) ? 'inferred' : 'answered';
        const items = childTriples.map((t) => t.objectLabel);
        answerText = `${subjNode.label} includes: ${items.join(', ')}.`;
      }
    }
  }

  // CASE 5: Attribute / Frame Lookup
  else if (goalQuery.intent === 'attribute_lookup' && goalQuery.subjectTerm) {
    const subjNode = resolveEntityFromText(goalQuery.subjectTerm, kb.nodes);
    if (subjNode) {
      const attrs = Object.entries(subjNode.attributes);
      if (attrs.length > 0) {
        status = 'answered';
        const formatted = attrs.map(([k, vals]) => `${k}: ${vals.join(', ')}`).join('; ');
        answerText = `${subjNode.label} attributes — ${formatted}.`;
      }
      const attrTriples = kb.triples.filter(
        (t) => t.subjectId === subjNode.id && t.predicate.startsWith('has_')
      );
      matchedTriples.push(...attrTriples);
    }
  }

  // CASE 6: Outgoing Predicate Lookup ("What does X require/cause/trigger?")
  else if (goalQuery.intent === 'causal_effect' && goalQuery.subjectTerm) {
    const subjNode = resolveEntityFromText(goalQuery.subjectTerm, kb.nodes);
    if (subjNode) {
      const hits = kb.triples.filter(
        (t) =>
          t.subjectId === subjNode.id &&
          (!goalQuery.predicateHint || t.predicate === goalQuery.predicateHint)
      );
      if (hits.length > 0) {
        matchedTriples.push(...hits);
        hits.forEach(collectProvenanceSteps);
        status = hits.some((t) => t.isInferred) ? 'inferred' : 'answered';
        const targets = hits.map((t) => t.objectLabel);
        answerText = `${subjNode.label} ${
          goalQuery.predicateHint?.replace(/_/g, ' ') ?? 'relates to'
        } ${targets.join(', ')}.`;
      }
    }
  }

  // CASE 7: Incoming Causal / Trigger Lookup ("What triggers X?")
  else if (goalQuery.intent === 'causal_why' && goalQuery.objectTerm) {
    const objNode = resolveEntityFromText(goalQuery.objectTerm, kb.nodes);
    if (objNode) {
      const hits = kb.triples.filter(
        (t) =>
          t.objectId === objNode.id &&
          (!goalQuery.predicateHint || t.predicate === goalQuery.predicateHint)
      );
      // Also check production rules whose consequent targets objNode
      const ruleHits = kb.rules.filter(
        (r) =>
          r.consequent.object === objNode.id ||
          r.consequent.subject === objNode.id
      );

      if (hits.length > 0) {
        matchedTriples.push(...hits);
        hits.forEach(collectProvenanceSteps);
        status = hits.some((t) => t.isInferred) ? 'inferred' : 'answered';
        const sources = hits.map((t) => `${t.subjectLabel} (${t.predicate.replace(/_/g, ' ')})`);
        answerText = `${objNode.label} is triggered/caused by: ${sources.join('; ')}.`;
      } else if (ruleHits.length > 0) {
        status = 'inferred';
        const ruleDescs = ruleHits.map((r) => r.sourceSentence);
        answerText = `According to extracted production rules: ${ruleDescs.join('; ')}.`;
      }
    }
  }

  // CASE 8: Definition ("What is X?")
  else if (goalQuery.intent === 'definition' && goalQuery.subjectTerm) {
    const subjNode = resolveEntityFromText(goalQuery.subjectTerm, kb.nodes);
    if (subjNode) {
      const isAFacts = kb.triples.filter(
        (t) => t.subjectId === subjNode.id && t.predicate === 'is_a'
      );
      const otherFacts = kb.triples
        .filter((t) => t.subjectId === subjNode.id && t.predicate !== 'is_a')
        .slice(0, 4);

      const combined = [...isAFacts, ...otherFacts];
      if (combined.length > 0) {
        matchedTriples.push(...combined);
        combined.forEach(collectProvenanceSteps);
        status = combined.every((t) => !t.isInferred) ? 'answered' : 'inferred';
        const lines = combined.map((t) => formatTripleProse(t));
        answerText = `${lines.join('. ')}.`;
      } else if (Object.keys(subjNode.attributes).length > 0) {
        status = 'answered';
        const attrs = Object.entries(subjNode.attributes)
          .map(([k, v]) => `${k}: ${v.join(', ')}`)
          .join('; ');
        answerText = `${subjNode.label} is defined with properties: ${attrs}.`;
      }
    }
  }

  // CASE 9: General Symbolic Entity Search Fallback
  if (status === 'not_found' && !answerText) {
    const fallbackNode = goalQuery.subjectTerm
      ? resolveEntityFromText(goalQuery.subjectTerm, kb.nodes)
      : null;

    if (fallbackNode) {
      const related = kb.triples
        .filter((t) => t.subjectId === fallbackNode.id || t.objectId === fallbackNode.id)
        .slice(0, 5);
      if (related.length > 0) {
        matchedTriples.push(...related);
        related.forEach(collectProvenanceSteps);
        status = related.some((t) => t.isInferred) ? 'inferred' : 'answered';
        answerText = `Knowledge Base facts for ${fallbackNode.label}: ${related
          .map((t) => formatTripleProse(t))
          .join('; ')}.`;
      } else if (Object.keys(fallbackNode.attributes).length > 0) {
        status = 'answered';
        const attrs = Object.entries(fallbackNode.attributes)
          .map(([k, v]) => `${k}: ${v.join(', ')}`)
          .join('; ');
        answerText = `${fallbackNode.label} frame attributes: ${attrs}.`;
      }
    }
  }

  if (!answerText) {
    status = 'not_found';
    answerText =
      'Insufficient knowledge in Knowledge Base. No explicit fact, taxonomic inheritance, or forward-chaining rule satisfies this query.';
  }

  const activeNodeSet = new Set<string>();
  const activeTripleSet = new Set<string>();
  for (const t of matchedTriples) {
    activeNodeSet.add(t.subjectId);
    activeNodeSet.add(t.objectId);
    activeTripleSet.add(t.id);
  }
  for (const step of proofSteps) {
    for (const p of step.matchedPremises) {
      activeNodeSet.add(p.subjectId);
      activeNodeSet.add(p.objectId);
      activeTripleSet.add(p.id);
    }
  }

  const sourceClauses = Array.from(
    new Set(
      [
        ...matchedTriples.map((t) => t.sourceSentence),
        ...proofSteps.flatMap((s) => [
          s.derivedTriple.sourceSentence,
          ...s.matchedPremises.map((p) => p.sourceSentence),
        ]),
      ].filter(Boolean)
    )
  );

  const maxHop = Math.max(
    1,
    ...matchedTriples.map((t) => t.hopDepth),
    ...reasoningPaths.map((p) => p.hopCount)
  );

  return {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    rawQuestion,
    goalQuery,
    status,
    answerText,
    matchedTriples,
    reasoningPaths,
    proofSteps,
    sourceClauses,
    activeNodeIds: Array.from(activeNodeSet),
    activeTripleIds: Array.from(activeTripleSet),
    hopDepth: status === 'not_found' ? 0 : maxHop,
    latencyMs: Number((performance.now() - startTime).toFixed(2)),
  };
}
