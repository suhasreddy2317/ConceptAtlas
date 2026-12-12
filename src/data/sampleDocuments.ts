import { SampleDocument } from '../types/kb';

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'doc-distributed-systems',
    title: 'Distributed Systems Fault-Tolerance Protocol',
    domain: 'Distributed Computing',
    format: 'markdown',
    description:
      'Specification of consensus protocols, leader election, quorum invariants, and automated failover rules.',
    content: `# Distributed Systems Fault-Tolerance Protocol

## 1. Core Consensus Architecture
Raft Consensus is a Consensus Protocol.
Paxos Algorithm is a Consensus Protocol.
Consensus Protocol guarantees Linearizability.
Consensus Protocol requires Quorum Agreement.
Raft Consensus consists of Leader Node, Follower Node, and Candidate Node.
Leader Node is a Cluster Node.
Follower Node is a Cluster Node.
Candidate Node is a Cluster Node.
Cluster Node maintains Write-Ahead Log.
Write-Ahead Log provides Crash Recovery.
Leader Node emits Periodic Heartbeat.
Leader Node processes Client Write Request.

## 2. Failure Modes & Detection
Heartbeat Timeout triggers Leader Election.
Network Partition causes Split Brain.
Split Brain violates Linearizability.
Byzantine Fault causes Arbitrary Message Corruption.
Crash Stop Failure causes Node Unavailability.
Node Unavailability reduces Active Quorum Count.

## 3. Production Rules for Failover & Safety
IF Heartbeat Timeout occurs THEN Follower Node transitions to Candidate Node.
IF Candidate Node receives Majority Vote THEN Candidate Node becomes Leader Node.
IF Active Quorum Count falls below Quorum Threshold THEN Write Operations halt.
IF Write Operations halt THEN System enters Read-Only Safe Mode.
IF Write-Ahead Log experiences Corruption THEN Snapshot Restoration triggers.
IF Snapshot Restoration triggers THEN State Machine Replay executes.

## 4. Replication & Storage Properties
Leader Node — Replication Mode: Synchronous Majority Append
Quorum Threshold — Formula: (N / 2) + 1 Nodes
Heartbeat Interval — Timing: 50ms Default
Write-Ahead Log — Persistence: fsync-before-acknowledge
`,
    sampleQuestions: [
      'What is Raft Consensus?',
      'What does Raft Consensus require?',
      'What happens if Heartbeat Timeout occurs?',
      'How does Network Partition affect Linearizability?',
      'Does Leader Node maintain Write-Ahead Log?',
      'What triggers Snapshot Restoration?',
    ],
    benchmarkSuite: [
      {
        id: 'ds-q1',
        question: 'What is Raft Consensus?',
        expectedKeywords: ['Consensus Protocol'],
        expectedAnswerSummary: 'Raft Consensus is a Consensus Protocol.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
      {
        id: 'ds-q2',
        question: 'What does Raft Consensus require?',
        expectedKeywords: ['Quorum Agreement'],
        expectedAnswerSummary:
          'Raft Consensus is a Consensus Protocol, which requires Quorum Agreement (via taxonomic inheritance).',
        expectedStatus: 'inferred',
        reasoningType: 'Taxonomic Inheritance',
        minExpectedHops: 2,
      },
      {
        id: 'ds-q3',
        question: 'Does Leader Node maintain Write-Ahead Log?',
        expectedKeywords: ['Write-Ahead Log', 'Yes'],
        expectedAnswerSummary:
          'Yes. Leader Node is a Cluster Node, and Cluster Node maintains Write-Ahead Log.',
        expectedStatus: 'inferred',
        reasoningType: 'Taxonomic Inheritance',
        minExpectedHops: 2,
      },
      {
        id: 'ds-q4',
        question: 'What happens if Heartbeat Timeout occurs?',
        expectedKeywords: ['Follower Node', 'Candidate Node', 'Leader Election'],
        expectedAnswerSummary:
          'Heartbeat Timeout triggers Leader Election and causes Follower Node to transition to Candidate Node.',
        expectedStatus: 'inferred',
        reasoningType: 'Forward-Chaining Rule',
        minExpectedHops: 1,
      },
      {
        id: 'ds-q5',
        question: 'How does Network Partition relate to Linearizability?',
        expectedKeywords: ['Split Brain', 'Linearizability'],
        expectedAnswerSummary:
          'Network Partition causes Split Brain, and Split Brain violates Linearizability.',
        expectedStatus: 'inferred',
        reasoningType: 'Multi-Hop Search',
        minExpectedHops: 2,
      },
      {
        id: 'ds-q6',
        question: 'What happens if Active Quorum Count falls below Quorum Threshold?',
        expectedKeywords: ['Write Operations', 'Read-Only Safe Mode'],
        expectedAnswerSummary:
          'Write Operations halt, which forward-chains to System enters Read-Only Safe Mode.',
        expectedStatus: 'inferred',
        reasoningType: 'Forward-Chaining Rule',
        minExpectedHops: 2,
      },
      {
        id: 'ds-q7',
        question: 'What are the parts of Raft Consensus?',
        expectedKeywords: ['Leader Node', 'Follower Node', 'Candidate Node'],
        expectedAnswerSummary:
          'Raft Consensus consists of Leader Node, Follower Node, and Candidate Node.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
    ],
  },
  {
    id: 'doc-clinical-triage',
    title: 'Clinical Emergency Triage & Sepsis Protocol',
    domain: 'Clinical Decision Support',
    format: 'text',
    description:
      'Hospital emergency protocol defining SIRS criteria, diagnostic escalation, and multi-condition sepsis rules.',
    content: `Clinical Emergency Triage & Sepsis Protocol

Section 1: Clinical Classification
Septic Shock is a Critical Condition.
Severe Sepsis is a Critical Condition.
Critical Condition requires ICU Admission.
Sepsis is a Systemic Infection Response.
SIRS Criteria includes Elevated Heart Rate, Abnormal Temperature, and Elevated White Blood Cells.
Lactate Test is a Diagnostic Assay.
Blood Culture is a Diagnostic Assay.
Broad-Spectrum Antibiotics is an Antimicrobial Therapy.
Norepinephrine is a Vasopressor Medication.

Section 2: Physiological Causal Chain
Systemic Infection causes Inflammatory Cascade.
Inflammatory Cascade causes Endothelial Dysfunction.
Endothelial Dysfunction causes Capillary Leak.
Capillary Leak causes Tissue Hypoperfusion.
Tissue Hypoperfusion causes Lactate Elevation.
Persistent Hypotension causes Organ Failure.

Section 3: Diagnostic and Intervention Rules
IF Suspected Infection is present AND SIRS Criteria met THEN Sepsis Alert activates.
IF Sepsis Alert activates THEN Blood Culture ordered.
IF Sepsis Alert activates THEN Lactate Test ordered.
IF Sepsis Alert activates THEN Broad-Spectrum Antibiotics administered.
IF Lactate Elevation exceeds 4 mmol/L THEN Tissue Hypoperfusion confirmed.
IF Tissue Hypoperfusion confirmed THEN Fluid Resuscitation initiated.
IF Persistent Hypotension continues AND Fluid Resuscitation completed THEN Septic Shock diagnosed.
IF Septic Shock diagnosed THEN Norepinephrine initiated.

Section 4: Clinical Thresholds
Triage Window — Target Time: 60 Minutes
Fluid Bolus — Volume: 30 mL/kg Crystalloid
Lactate Threshold — Critical Level: 4.0 mmol/L
MAP Target — Minimum Pressure: 65 mmHg`,
    sampleQuestions: [
      'What does Critical Condition require?',
      'Does Septic Shock require ICU Admission?',
      'What happens if Sepsis Alert activates?',
      'How does Systemic Infection lead to Lactate Elevation?',
      'What is Norepinephrine?',
      'What happens if Septic Shock diagnosed?',
    ],
    benchmarkSuite: [
      {
        id: 'ct-q1',
        question: 'What is Norepinephrine?',
        expectedKeywords: ['Vasopressor Medication'],
        expectedAnswerSummary: 'Norepinephrine is a Vasopressor Medication.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
      {
        id: 'ct-q2',
        question: 'Does Septic Shock require ICU Admission?',
        expectedKeywords: ['ICU Admission', 'Yes'],
        expectedAnswerSummary:
          'Yes. Septic Shock is a Critical Condition, and Critical Condition requires ICU Admission.',
        expectedStatus: 'inferred',
        reasoningType: 'Taxonomic Inheritance',
        minExpectedHops: 2,
      },
      {
        id: 'ct-q3',
        question: 'How does Systemic Infection relate to Lactate Elevation?',
        expectedKeywords: ['Inflammatory Cascade', 'Tissue Hypoperfusion', 'Lactate Elevation'],
        expectedAnswerSummary:
          'Systemic Infection -> Inflammatory Cascade -> Endothelial Dysfunction -> Capillary Leak -> Tissue Hypoperfusion -> Lactate Elevation.',
        expectedStatus: 'inferred',
        reasoningType: 'Multi-Hop Search',
        minExpectedHops: 4,
      },
      {
        id: 'ct-q4',
        question: 'What happens if Sepsis Alert activates?',
        expectedKeywords: ['Blood Culture', 'Lactate Test', 'Broad-Spectrum Antibiotics'],
        expectedAnswerSummary:
          'Blood Culture ordered, Lactate Test ordered, and Broad-Spectrum Antibiotics administered.',
        expectedStatus: 'inferred',
        reasoningType: 'Forward-Chaining Rule',
        minExpectedHops: 1,
      },
      {
        id: 'ct-q5',
        question: 'What happens if Lactate Elevation exceeds 4 mmol/L?',
        expectedKeywords: ['Tissue Hypoperfusion', 'Fluid Resuscitation'],
        expectedAnswerSummary:
          'Tissue Hypoperfusion confirmed, which triggers Fluid Resuscitation initiated.',
        expectedStatus: 'inferred',
        reasoningType: 'Forward-Chaining Rule',
        minExpectedHops: 2,
      },
      {
        id: 'ct-q6',
        question: 'What are the parts of SIRS Criteria?',
        expectedKeywords: ['Elevated Heart Rate', 'Abnormal Temperature', 'Elevated White Blood Cells'],
        expectedAnswerSummary:
          'SIRS Criteria includes Elevated Heart Rate, Abnormal Temperature, and Elevated White Blood Cells.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
    ],
  },
  {
    id: 'doc-spacecraft-subsystem',
    title: 'Orbital Spacecraft Thermal & Power Specification',
    domain: 'Aerospace Engineering',
    format: 'json',
    description:
      'Structured JSON engineering knowledge manifest detailing avionics, power buses, thermal loops, and fault rules.',
    content: JSON.stringify(
      {
        documentTitle: 'Orbital Spacecraft Thermal & Power Specification',
        entities: [
          {
            name: 'Solar Array Wing',
            type: 'Power Generator',
            attributes: {
              OutputVoltage: '120V DC',
              Efficiency: '31.4%',
            },
            relations: [
              { predicate: 'feeds', target: 'Power Conditioning Unit' },
              { predicate: 'requires', target: 'Sun Tracking Gimbal' },
            ],
          },
          {
            name: 'Power Conditioning Unit',
            type: 'Avionics Bus Controller',
            attributes: {
              Redundancy: 'Dual-String Hot Spare',
            },
            relations: [
              { predicate: 'charges', target: 'Lithium-Ion Battery Pack' },
              { predicate: 'powers', target: 'Flight Computer' },
              { predicate: 'powers', target: 'Active Thermal Loop' },
            ],
          },
          {
            name: 'Avionics Bus Controller',
            type: 'Critical Subsystem',
            relations: [{ predicate: 'requires', target: 'Radiation Shielding' }],
          },
          {
            name: 'Active Thermal Loop',
            type: 'Thermal Control System',
            attributes: {
              Coolant: 'Single-Phase Ammonia',
              OperatingRange: '-20C to +45C',
            },
            relations: [
              { predicate: 'cools', target: 'Flight Computer' },
              { predicate: 'cools', target: 'Lithium-Ion Battery Pack' },
              { predicate: 'contains', target: 'Centrifugal Pump' },
              { predicate: 'contains', target: 'Radiator Panel' },
            ],
          },
          {
            name: 'Flight Computer',
            type: 'Critical Subsystem',
            attributes: {
              Architecture: 'Triple Modular Redundant',
            },
            relations: [{ predicate: 'executes', target: 'Autonomous Fault Protection' }],
          },
        ],
        rules: [
          {
            name: 'Eclipse Power Transition',
            if: [{ subject: 'Eclipse Phase', predicate: 'status', object: 'Active' }],
            then: { subject: 'Lithium-Ion Battery Pack', predicate: 'powers', object: 'Avionics Bus' },
          },
          {
            name: 'Thermal Overload Safeguard',
            if: [{ subject: 'Centrifugal Pump', predicate: 'status', object: 'Stalled' }],
            then: { subject: 'Flight Computer', predicate: 'triggers', object: 'Payload Load Shedding' },
          },
          {
            name: 'Load Shedding Safe Mode',
            if: [{ subject: 'Flight Computer', predicate: 'triggers', object: 'Payload Load Shedding' }],
            then: { subject: 'Spacecraft Bus', predicate: 'enters', object: 'Sun-Pointing Safe Mode' },
          },
        ],
      },
      null,
      2
    ),
    sampleQuestions: [
      'What is Power Conditioning Unit?',
      'Does Power Conditioning Unit require Radiation Shielding?',
      'What does Active Thermal Loop contain?',
      'How does Solar Array Wing relate to Flight Computer?',
      'What happens if Centrifugal Pump is Stalled?',
      'What are the attributes of Flight Computer?',
    ],
    benchmarkSuite: [
      {
        id: 'sp-q1',
        question: 'What is Power Conditioning Unit?',
        expectedKeywords: ['Avionics Bus Controller'],
        expectedAnswerSummary: 'Power Conditioning Unit is an Avionics Bus Controller.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
      {
        id: 'sp-q2',
        question: 'Does Power Conditioning Unit require Radiation Shielding?',
        expectedKeywords: ['Radiation Shielding', 'Yes'],
        expectedAnswerSummary:
          'Yes. Power Conditioning Unit is an Avionics Bus Controller, which requires Radiation Shielding.',
        expectedStatus: 'inferred',
        reasoningType: 'Taxonomic Inheritance',
        minExpectedHops: 2,
      },
      {
        id: 'sp-q3',
        question: 'What does Active Thermal Loop contain?',
        expectedKeywords: ['Centrifugal Pump', 'Radiator Panel'],
        expectedAnswerSummary: 'Active Thermal Loop contains Centrifugal Pump and Radiator Panel.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
      {
        id: 'sp-q4',
        question: 'How does Solar Array Wing relate to Flight Computer?',
        expectedKeywords: ['Power Conditioning Unit', 'Flight Computer'],
        expectedAnswerSummary:
          'Solar Array Wing feeds Power Conditioning Unit, and Power Conditioning Unit powers Flight Computer.',
        expectedStatus: 'inferred',
        reasoningType: 'Multi-Hop Search',
        minExpectedHops: 2,
      },
      {
        id: 'sp-q5',
        question: 'What happens if Centrifugal Pump status Stalled?',
        expectedKeywords: ['Payload Load Shedding', 'Sun-Pointing Safe Mode'],
        expectedAnswerSummary:
          'Flight Computer triggers Payload Load Shedding, and Spacecraft Bus enters Sun-Pointing Safe Mode.',
        expectedStatus: 'inferred',
        reasoningType: 'Forward-Chaining Rule',
        minExpectedHops: 2,
      },
    ],
  },
  {
    id: 'doc-university-policy',
    title: 'University Computer Science Curriculum & Honors Policy',
    domain: 'Academic Governance',
    format: 'markdown',
    description:
      'Degree prerequisite graph, lab clearance axioms, and honors graduation rules for CS undergraduates.',
    content: `# University Computer Science Curriculum & Honors Policy

## 1. Course Taxonomy & Prerequisites
CS101 Foundations is a Core Course.
CS201 Data Structures is a Core Course.
CS301 Algorithms is an Upper-Division Course.
CS340 Symbolic AI is an Upper-Division Course.
CS410 Knowledge Engineering is a Capstone Seminar.
Upper-Division Course requires Faculty Advising.
Capstone Seminar requires Ethics Clearance.

CS201 Data Structures requires CS101 Foundations.
CS301 Algorithms requires CS201 Data Structures.
CS340 Symbolic AI requires CS201 Data Structures.
CS410 Knowledge Engineering requires CS301 Algorithms.
CS410 Knowledge Engineering requires CS340 Symbolic AI.

## 2. Lab & Research Requirements
CS340 Symbolic AI includes Inference Lab.
CS410 Knowledge Engineering includes Senior Thesis.
Inference Lab requires Logic Workbench Access.

## 3. Graduation & Honors Rules
IF Senior Thesis completed AND GPA Above 3.7 THEN Honors Distinction awarded.
IF Honors Distinction awarded THEN Commencement Medal granted.
IF CS410 Knowledge Engineering completed THEN Degree Capstone satisfied.

## 4. Academic Standards
CS340 Symbolic AI — Credits: 4 Units
CS410 Knowledge Engineering — Credits: 4 Units
Honors Minimum GPA — Threshold: 3.70
`,
    sampleQuestions: [
      'Does CS410 Knowledge Engineering require CS101 Foundations?',
      'Does CS340 Symbolic AI require Faculty Advising?',
      'What does CS410 Knowledge Engineering require?',
      'What happens if Senior Thesis completed and GPA Above 3.7?',
      'What is CS340 Symbolic AI?',
    ],
    benchmarkSuite: [
      {
        id: 'up-q1',
        question: 'What is CS340 Symbolic AI?',
        expectedKeywords: ['Upper-Division Course'],
        expectedAnswerSummary: 'CS340 Symbolic AI is an Upper-Division Course.',
        expectedStatus: 'answered',
        reasoningType: 'Direct Lookup',
        minExpectedHops: 1,
      },
      {
        id: 'up-q2',
        question: 'Does CS340 Symbolic AI require Faculty Advising?',
        expectedKeywords: ['Faculty Advising', 'Yes'],
        expectedAnswerSummary:
          'Yes. CS340 Symbolic AI is an Upper-Division Course, which requires Faculty Advising.',
        expectedStatus: 'inferred',
        reasoningType: 'Taxonomic Inheritance',
        minExpectedHops: 2,
      },
      {
        id: 'up-q3',
        question: 'Does CS410 Knowledge Engineering require CS101 Foundations?',
        expectedKeywords: ['CS101 Foundations', 'Yes'],
        expectedAnswerSummary:
          'Yes, via transitive prerequisite chain: CS410 -> CS301 -> CS201 -> CS101.',
        expectedStatus: 'inferred',
        reasoningType: 'Multi-Hop Search',
        minExpectedHops: 3,
      },
      {
        id: 'up-q4',
        question: 'What happens if Senior Thesis completed and GPA Above 3.7?',
        expectedKeywords: ['Honors Distinction', 'Commencement Medal'],
        expectedAnswerSummary:
          'Honors Distinction awarded, which forward-chains to Commencement Medal granted.',
        expectedStatus: 'inferred',
        reasoningType: 'Forward-Chaining Rule',
        minExpectedHops: 2,
      },
    ],
  },
];
