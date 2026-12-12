export type NodeCategory = 'entity' | 'concept' | 'attribute' | 'rule_hub';

export type DocumentFormat = 'markdown' | 'text' | 'json' | 'pdf';

export interface KnowledgeNode {
  id: string;
  label: string;
  normalizedKey: string;
  category: NodeCategory;
  attributes: Record<string, string[]>;
  sourceSections: string[];
  isInferredOnly?: boolean;
}

export interface KnowledgeTriple {
  id: string;
  subjectId: string;
  subjectLabel: string;
  predicate: string;
  objectId: string;
  objectLabel: string;
  isInferred: boolean;
  confidence: number;
  ruleId?: string;
  ruleName?: string;
  parentTripleIds?: string[];
  hopDepth: number;
  sourceSentence: string;
  sectionTitle?: string;
}

export interface TriplePattern {
  subject: string; // concrete normalized key or variable starting with '?' e.g. '?x'
  predicate: string;
  object: string; // concrete normalized key or variable starting with '?' e.g. '?y'
}

export interface ProductionRule {
  id: string;
  name: string;
  antecedents: TriplePattern[];
  consequent: TriplePattern;
  sourceSentence: string;
  isSystemAxiom?: boolean;
}

export interface InferenceStep {
  stepNumber: number;
  ruleId: string;
  ruleName: string;
  matchedPremises: KnowledgeTriple[];
  derivedTriple: KnowledgeTriple;
}

export interface KnowledgeBase {
  documentId: string;
  documentTitle: string;
  format: DocumentFormat;
  rawContent: string;
  nodes: KnowledgeNode[];
  triples: KnowledgeTriple[];
  rules: ProductionRule[];
  inferenceSteps: InferenceStep[];
  stats: {
    explicitTriples: number;
    inferredTriples: number;
    totalNodes: number;
    totalRules: number;
    rulesFired: number;
    saturationPasses: number;
    constructionTimeMs: number;
  };
}

export type QueryIntentType =
  | 'definition'
  | 'relation_between'
  | 'causal_why'
  | 'causal_effect'
  | 'conditional_what_if'
  | 'requirement_check'
  | 'list_children'
  | 'attribute_lookup'
  | 'yes_no_verify'
  | 'general_entity_search';

export interface GoalQuery {
  intent: QueryIntentType;
  subjectTerm?: string;
  objectTerm?: string;
  predicateHint?: string;
  conditionTerms?: string[];
}

export interface ReasoningPath {
  nodes: KnowledgeNode[];
  triples: KnowledgeTriple[];
  hopCount: number;
  score: number;
}

export interface QueryResult {
  id: string;
  rawQuestion: string;
  goalQuery: GoalQuery;
  status: 'answered' | 'inferred' | 'not_found';
  answerText: string;
  matchedTriples: KnowledgeTriple[];
  reasoningPaths: ReasoningPath[];
  proofSteps: InferenceStep[];
  sourceClauses: string[];
  activeNodeIds: string[];
  activeTripleIds: string[];
  hopDepth: number;
  latencyMs: number;
}

export interface BenchmarkQuestion {
  id: string;
  question: string;
  expectedKeywords: string[];
  expectedAnswerSummary: string;
  expectedStatus: 'answered' | 'inferred';
  reasoningType: 'Direct Lookup' | 'Taxonomic Inheritance' | 'Multi-Hop Search' | 'Forward-Chaining Rule';
  minExpectedHops: number;
}

export interface SampleDocument {
  id: string;
  title: string;
  domain: string;
  format: DocumentFormat;
  description: string;
  content: string;
  sampleQuestions: string[];
  benchmarkSuite: BenchmarkQuestion[];
}

export interface EvaluationCaseResult {
  questionId: string;
  question: string;
  reasoningType: BenchmarkQuestion['reasoningType'];
  expectedSummary: string;
  actualAnswer: string;
  status: QueryResult['status'];
  passed: boolean;
  exactKeywordMatch: boolean;
  keywordPrecision: number;
  keywordRecall: number;
  f1Score: number;
  hopDepth: number;
  traceable: boolean;
  latencyMs: number;
  queryResult: QueryResult;
}

export interface EvaluationRun {
  documentId: string;
  documentTitle: string;
  timestamp: number;
  totalQuestions: number;
  passedCount: number;
  accuracy: number;
  meanPrecision: number;
  meanRecall: number;
  meanF1: number;
  meanHopDepth: number;
  traceabilityRate: number;
  totalLatencyMs: number;
  results: EvaluationCaseResult[];
}

export interface StoredDocumentState {
  id: string;
  title: string;
  format: DocumentFormat;
  content: string;
  sampleQuestions: string[];
  benchmarkSuite: BenchmarkQuestion[];
  customTriples: Array<{ subject: string; predicate: string; object: string }>;
  customRules: ProductionRule[];
}

export interface SavedDocumentEntry extends StoredDocumentState {
  savedAt: number;
  updatedAt: number;
  nodeCount: number;
  tripleCount: number;
  ruleCount: number;
}

export type ExportFormat = 'markdown' | 'text' | 'json' | 'csv' | 'turtle';

