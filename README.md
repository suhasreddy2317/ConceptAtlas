# ConceptAtlas
### Symbolic AI-Powered Document Question Answering and Explainable Reasoning System

ConceptAtlas is a browser-based **Symbolic Artificial Intelligence (AI) document question-answering system** that transforms uploaded documents into structured knowledge representations and uses logical reasoning to answer questions.

Unlike conventional document question-answering approaches that depend on Natural Language Processing (NLP) or Retrieval-Augmented Generation (RAG), ConceptAtlas focuses on **Knowledge Representation, Rule-Based Inference, Forward Chaining, Graph Search, and Explainable Reasoning**.

The system extracts concepts, relationships, attributes, and logical rules from documents, constructs a knowledge base, and allows users to explore the resulting knowledge through an interactive 3D knowledge graph.

---

## Problem Statement

Documents contain valuable information, but manually identifying concepts, understanding relationships, and answering questions across different sections can be time-consuming.

ConceptAtlas addresses this problem by converting document content into a structured knowledge base and applying symbolic reasoning techniques to retrieve and infer information.

The objective is not simply to retrieve matching text, but to identify how concepts are connected, determine what can logically be inferred, and provide answers supported by traceable reasoning.

---

## Key Features

### 1. Document Processing
- Upload and process TXT, Markdown, JSON, and PDF documents.
- Extract and organize document content.
- Identify concepts, entities, attributes, and relationships.
- Detect logical IF–THEN and WHEN production rules.
- Organize extracted information into a structured knowledge base.

### 2. Knowledge Base Construction
- Represent information using Subject–Predicate–Object (SPO) triples.
- Maintain entities, attributes, relationships, and production rules.
- Support manually adding custom facts and logical rules.
- Distinguish explicitly extracted knowledge from inferred knowledge.
- Explore the constructed knowledge base through a dedicated workbench.

### 3. Rule-Based Inference Engine
- Implement forward-chaining inference.
- Apply production rules to derive new facts.
- Support taxonomic inheritance and transitive relationships.
- Repeat inference until the knowledge base reaches a stable state.
- Maintain traceability between original facts and inferred conclusions.

### 4. Ask & Reason
- Accept questions about uploaded document knowledge.
- Classify questions into supported intent categories.
- Use graph traversal and logical reasoning to identify answers.
- Apply Breadth-First Search (BFS) to discover relationships between concepts.
- Support hypothetical What-If reasoning using temporary working memory.
- Display proof traces and supporting source information.
- Return an insufficient-knowledge response when the available knowledge cannot support an answer.

### 5. Interactive 3D Knowledge Graph
- Visualize entities as nodes and relationships as directed edges.
- Differentiate explicit and inferred knowledge visually.
- Explore connected concepts through interactive node selection.
- Highlight relevant reasoning paths.
- Visualize active proof paths and inference relationships.

### 6. Evaluation and Explainability
- Evaluate question-answering performance using a benchmark suite.
- Support custom evaluation questions.
- Measure metrics such as:
  - Pass Accuracy
  - Keyword Recall
  - Grounded Precision
  - Harmonic F1
  - Mean Hop Depth
  - Proof Traceability
- Inspect reasoning paths through the knowledge graph.
- Display system telemetry and knowledge-base statistics.

### 7. Document and Workspace Management
- Load built-in sample documents or upload custom documents.
- Save and revisit previously processed documents.
- Persist document and workspace state using browser local storage.
- Switch between light and dark themes.

---

## System Architecture

ConceptAtlas follows a modular symbolic reasoning pipeline.

**Document Input → Text Extraction → Symbolic Parsing → Knowledge Base Construction → Forward-Chaining Inference → Question Processing → Graph Search and Reasoning → Answer Generation**

### Major Components

| Component | Responsibility |
|---|---|
| Document Processing | Extracts and organizes content from supported document formats. |
| Symbolic Parser | Identifies entities, attributes, triples, and production rules. |
| Knowledge Base | Stores structured facts, relationships, and rules. |
| Inference Engine | Derives additional knowledge using forward chaining. |
| Query Engine | Processes questions and performs logical reasoning. |
| Evaluation Engine | Measures system performance using benchmark questions. |
| 3D Knowledge Graph | Visualizes knowledge relationships and reasoning paths. |

---

## Algorithms and AI Techniques

ConceptAtlas demonstrates the application of symbolic AI through the following techniques:

**1. Knowledge Representation**

Information is represented using entities, attributes, Subject–Predicate–Object triples, and production rules.

**2. Forward Chaining**

The inference engine applies available rules to known facts to derive new facts. The process continues until no additional conclusions can be generated or the configured inference limit is reached.

**3. Taxonomic Inheritance**

Properties and relationships can be propagated through supported hierarchical relationships.

**4. Transitive Closure**

The system identifies indirect relationships by connecting existing relationships through intermediate concepts.

**5. Breadth-First Search (BFS)**

BFS is used to explore graph relationships and identify paths connecting concepts.

**6. What-If Reasoning**

Hypothetical facts are introduced into temporary working memory, allowing the system to explore possible conclusions without permanently modifying the original knowledge base.

**7. Explainable Reasoning**

Answers are supported by available facts, inference results, source information, and reasoning paths.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| React | User interface development |
| TypeScript | Type-safe application logic |
| Vite | Development server and build tooling |
| Three.js | Interactive 3D knowledge graph visualization |
| Motion | UI animations and transitions |
| PDF.js | PDF text extraction |
| Lucide React | Interface icons |
| Tailwind CSS | Styling and responsive layouts |
| Browser Local Storage | Persistent client-side document and workspace state |

---

## Project Structure

```text
ConceptAtlas/
│
├── public/
│
├── src/
│   ├── components/
│   │   ├── AskReasonConsole.tsx
│   │   ├── DocumentIngestionModal.tsx
│   │   ├── EvaluationPanel.tsx
│   │   ├── JustificationPanel.tsx
│   │   ├── KnowledgeBaseConsole.tsx
│   │   ├── KnowledgeGraph3D.tsx
│   │   └── ...
│   │
│   ├── data/
│   │
│   ├── engine/
│   │   ├── symbolicParser.ts
│   │   ├── inferenceEngine.ts
│   │   ├── queryEngine.ts
│   │   ├── evaluationEngine.ts
│   │   ├── pdfExtractor.ts
│   │   └── kbExporter.ts
│   │
│   ├── types/
│   │
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
│
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── bun.lock
├── tsconfig.json
└── vite.config.ts
```

---

## Installation and Setup

### Prerequisites
- Node.js
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/suhasreddy2317/ConceptAtlas.git
```

### 2. Navigate to the Project Directory

```bash
cd ConceptAtlas
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in your terminal to access ConceptAtlas.

### 5. Build for Production

```bash
npm run build
```

### 6. Type Checking

```bash
npm run lint
```

---

## Working Methodology

1. The user uploads a supported document or selects a sample document.
2. The system extracts and organizes its content.
3. The symbolic parser identifies entities, attributes, relationships, and logical rules.
4. The knowledge base is constructed using structured representations.
5. The inference engine applies forward chaining to derive additional knowledge.
6. The user explores the knowledge base through the interactive 3D graph.
7. Questions are processed using supported intent classification and symbolic reasoning techniques.
8. The system generates answers supported by available knowledge and reasoning traces.
9. Evaluation tools measure the performance of the question-answering system.

---

## Project Objectives

- Demonstrate practical applications of Symbolic Artificial Intelligence.
- Implement structured knowledge representation from document content.
- Develop a rule-based inference mechanism using forward chaining.
- Apply graph-search algorithms to relationship discovery.
- Build an explainable question-answering system.
- Visualize knowledge and reasoning through an interactive 3D graph.
- Evaluate the performance of symbolic reasoning techniques.

---

## Academic Relevance

ConceptAtlas demonstrates how symbolic AI techniques can be applied to document understanding and question answering without relying on NLP or RAG-based retrieval.

The project combines knowledge representation, production systems, inference mechanisms, graph traversal, and explainable reasoning into a single interactive application.

It provides a practical implementation of core Artificial Intelligence concepts through a modular and visual environment.

---

## Future Enhancements

- Expand symbolic parsing to support more sentence structures and document formats.
- Improve entity resolution and relationship extraction.
- Extend the production-rule system with additional logical operators.
- Support larger knowledge bases and more efficient graph traversal.
- Introduce additional benchmark datasets and evaluation scenarios.
- Extend reasoning capabilities while maintaining explainability.

---

## Author

**Suhas R.**

Computer Science Student

---

## Repository

[ConceptAtlas – GitHub Repository](https://github.com/suhasreddy2317/ConceptAtlas)
