import {
  InferenceStep,
  KnowledgeTriple,
  ProductionRule,
  TriplePattern,
} from '../types/kb';

const INHERITABLE_PREDICATES = new Set([
  'requires',
  'maintains',
  'provides',
  'guarantees',
  'has_part',
  'includes',
  'contains',
  'uses',
  'located_in',
  'enables',
  'cools',
  'powers',
  'executes',
]);

const TRANSITIVE_PREDICATES = new Set([
  'is_a',
  'part_of',
  'requires',
  'causes',
  'triggers',
]);

function formatDisplayLabel(normalized: string): string {
  return normalized
    .split(' ')
    .map((w) => (w.length <= 3 && w.toUpperCase() === w ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function makeTripleId(s: string, p: string, o: string): string {
  return `${s}::${p}::${o}`;
}

function patternMatchesTriple(
  pattern: TriplePattern,
  triple: KnowledgeTriple
): boolean {
  const subjMatch =
    pattern.subject.startsWith('?') ||
    triple.subjectId === pattern.subject ||
    triple.subjectId.includes(pattern.subject) ||
    pattern.subject.includes(triple.subjectId);

  const predMatch =
    pattern.predicate.startsWith('?') ||
    triple.predicate === pattern.predicate ||
    (pattern.predicate === 'state' && triple.predicate === 'status') ||
    (pattern.predicate === 'status' && triple.predicate === 'state');

  const objMatch =
    pattern.object.startsWith('?') ||
    triple.objectId === pattern.object ||
    triple.objectId.includes(pattern.object) ||
    pattern.object.includes(triple.objectId);

  return subjMatch && predMatch && objMatch;
}

export interface ForwardChainResult {
  allTriples: KnowledgeTriple[];
  inferenceSteps: InferenceStep[];
  rulesFired: number;
  saturationPasses: number;
}

export function runForwardChaining(
  baseTriples: KnowledgeTriple[],
  rules: ProductionRule[],
  maxPasses = 6
): ForwardChainResult {
  const tripleMap = new Map<string, KnowledgeTriple>();
  const labelMap = new Map<string, string>();

  for (const t of baseTriples) {
    tripleMap.set(t.id, t);
    labelMap.set(t.subjectId, t.subjectLabel);
    labelMap.set(t.objectId, t.objectLabel);
  }

  const inferenceSteps: InferenceStep[] = [];
  let stepCounter = 0;
  let pass = 0;
  let changed = true;

  while (changed && pass < maxPasses) {
    changed = false;
    pass++;
    const currentSnapshot = Array.from(tripleMap.values());

    // 1. Axiom A1: Taxonomic Inheritance: (?x is_a ?c) AND (?c ?p ?o) => (?x ?p ?o)
    const isATriples = currentSnapshot.filter((t) => t.predicate === 'is_a');
    for (const isa of isATriples) {
      for (const parentFact of currentSnapshot) {
        if (
          parentFact.subjectId === isa.objectId &&
          INHERITABLE_PREDICATES.has(parentFact.predicate)
        ) {
          const newId = makeTripleId(isa.subjectId, parentFact.predicate, parentFact.objectId);
          if (!tripleMap.has(newId)) {
            const derived: KnowledgeTriple = {
              id: newId,
              subjectId: isa.subjectId,
              subjectLabel: isa.subjectLabel,
              predicate: parentFact.predicate,
              objectId: parentFact.objectId,
              objectLabel: parentFact.objectLabel,
              isInferred: true,
              confidence: 0.95,
              ruleId: 'axiom-taxonomic-inheritance',
              ruleName: 'Axiom: Taxonomic Property Inheritance',
              parentTripleIds: [isa.id, parentFact.id],
              hopDepth: Math.max(isa.hopDepth, parentFact.hopDepth) + 1,
              sourceSentence: `Inferred: ${isa.subjectLabel} inherits ${parentFact.predicate.replace(/_/g, ' ')} ${parentFact.objectLabel} from ${isa.objectLabel}`,
              sectionTitle: 'Forward-Chaining Axiom',
            };
            tripleMap.set(newId, derived);
            stepCounter++;
            inferenceSteps.push({
              stepNumber: stepCounter,
              ruleId: 'axiom-taxonomic-inheritance',
              ruleName: 'Axiom: Taxonomic Property Inheritance',
              matchedPremises: [isa, parentFact],
              derivedTriple: derived,
            });
            changed = true;
          }
        }
      }
    }

    // 2. Axiom A2: Transitive Closure: (?a ?p ?b) AND (?b ?p ?c) => (?a ?p ?c)
    for (const t1 of currentSnapshot) {
      if (!TRANSITIVE_PREDICATES.has(t1.predicate)) continue;
      for (const t2 of currentSnapshot) {
        if (
          t2.predicate === t1.predicate &&
          t1.objectId === t2.subjectId &&
          t1.subjectId !== t2.objectId
        ) {
          const newId = makeTripleId(t1.subjectId, t1.predicate, t2.objectId);
          if (!tripleMap.has(newId)) {
            const derived: KnowledgeTriple = {
              id: newId,
              subjectId: t1.subjectId,
              subjectLabel: t1.subjectLabel,
              predicate: t1.predicate,
              objectId: t2.objectId,
              objectLabel: t2.objectLabel,
              isInferred: true,
              confidence: 0.92,
              ruleId: 'axiom-transitivity',
              ruleName: `Axiom: Transitive ${t1.predicate.replace(/_/g, ' ')}`,
              parentTripleIds: [t1.id, t2.id],
              hopDepth: t1.hopDepth + t2.hopDepth + 1,
              sourceSentence: `Inferred: ${t1.subjectLabel} ${t1.predicate.replace(/_/g, ' ')} ${t2.objectLabel} via ${t1.objectLabel}`,
              sectionTitle: 'Forward-Chaining Axiom',
            };
            tripleMap.set(newId, derived);
            stepCounter++;
            inferenceSteps.push({
              stepNumber: stepCounter,
              ruleId: 'axiom-transitivity',
              ruleName: `Axiom: Transitive ${t1.predicate.replace(/_/g, ' ')}`,
              matchedPremises: [t1, t2],
              derivedTriple: derived,
            });
            changed = true;
          }
        }
      }
    }

    // 3. Document Production Rules: IF antecedents THEN consequent
    for (const rule of rules) {
      const matchedPremises: KnowledgeTriple[] = [];
      let allMatched = true;

      for (const ant of rule.antecedents) {
        const hit = currentSnapshot.find((t) => patternMatchesTriple(ant, t));
        if (hit) {
          matchedPremises.push(hit);
        } else {
          allMatched = false;
          break;
        }
      }

      if (allMatched && matchedPremises.length > 0) {
        const cons = rule.consequent;
        const newId = makeTripleId(cons.subject, cons.predicate, cons.object);
        if (!tripleMap.has(newId)) {
          const sLabel = labelMap.get(cons.subject) ?? formatDisplayLabel(cons.subject);
          const oLabel = labelMap.get(cons.object) ?? formatDisplayLabel(cons.object);
          const maxParentDepth = Math.max(...matchedPremises.map((p) => p.hopDepth));

          const derived: KnowledgeTriple = {
            id: newId,
            subjectId: cons.subject,
            subjectLabel: sLabel,
            predicate: cons.predicate,
            objectId: cons.object,
            objectLabel: oLabel,
            isInferred: true,
            confidence: 0.98,
            ruleId: rule.id,
            ruleName: rule.name,
            parentTripleIds: matchedPremises.map((p) => p.id),
            hopDepth: maxParentDepth + 1,
            sourceSentence: rule.sourceSentence,
            sectionTitle: 'Production Rule Deduction',
          };
          tripleMap.set(newId, derived);
          labelMap.set(cons.subject, sLabel);
          labelMap.set(cons.object, oLabel);
          stepCounter++;
          inferenceSteps.push({
            stepNumber: stepCounter,
            ruleId: rule.id,
            ruleName: rule.name,
            matchedPremises,
            derivedTriple: derived,
          });
          changed = true;
        }
      }
    }
  }

  return {
    allTriples: Array.from(tripleMap.values()),
    inferenceSteps,
    rulesFired: stepCounter,
    saturationPasses: pass,
  };
}
