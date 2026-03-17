import type { CorpusDocument, ModuleId, SimilarityPair } from "@/lib/types";

export const lessons: Array<{
  id: ModuleId;
  title: string;
  subtitle: string;
  outcome: string;
}> = [
  {
    id: "hallucination",
    title: "Module 1",
    subtitle: "Hallucination Lab",
    outcome: "Feel the failure mode before retrieval exists.",
  },
  {
    id: "search",
    title: "Module 2",
    subtitle: "Search Lab",
    outcome: "See keyword search and semantic search diverge.",
  },
  {
    id: "embedding",
    title: "Module 3",
    subtitle: "Embedding Explorer",
    outcome: "Understand how text becomes vectors and why similarity works.",
  },
  {
    id: "retrieval",
    title: "Module 4",
    subtitle: "Retrieval Viewer",
    outcome: "Watch the retriever pick chunks and rank them.",
  },
  {
    id: "pipeline",
    title: "Module 5",
    subtitle: "Full RAG Pipeline",
    outcome: "Trace ingestion, indexing, retrieval, prompt assembly, and generation.",
  },
];

export const fictionalCorpus: CorpusDocument[] = [
  {
    id: "handbook-leave",
    title: "Northstar Dynamics Employee Handbook",
    category: "handbook",
    source: "Employee Handbook v3.2",
    content:
      "Northstar Dynamics runs on a four-day focus week. Employees receive 18 days of annual leave plus a one-week winter recharge. Managers approve leave in WorkTrail, not by email. The handbook never uses the phrase vacation policy; it calls it leave guidance. New hires become eligible after 45 days.",
  },
  {
    id: "travel-policy",
    title: "Northstar Dynamics Travel Policy",
    category: "policy",
    source: "Travel Policy 2026",
    content:
      "For client travel, standard airfare must be booked at least 14 days in advance. Hotel reimbursement is capped at 9200 INR per night in India and 180 USD per night internationally. Taxis after 10 PM are reimbursable without manager approval when safety is a concern. The policy uses the term late-night ride support instead of cab allowance.",
  },
  {
    id: "faq-beacon",
    title: "Beacon Desk Product FAQ",
    category: "product",
    source: "Beacon FAQ",
    content:
      "Beacon Desk is Northstar's internal AI support assistant for operations teams. It drafts summaries, routes incidents, and checks policy answers. Beacon Desk does not browse the public internet. It only answers from internal docs when retrieval is enabled. Without retrieval, it may sound plausible while being wrong.",
  },
  {
    id: "release-notes",
    title: "Release Notes 2026.02",
    category: "release",
    source: "Release Notes",
    content:
      "Release 2026.02 introduced Project Lantern, a dashboard for field escalation trends. The release also retired the old Brightboard naming. Some employees still refer to Lantern as Brightboard, but official docs use Lantern only. The release date was February 14, 2026.",
  },
  {
    id: "benefits",
    title: "Benefits Overview",
    category: "benefits",
    source: "Benefits Guide",
    content:
      "Northstar covers 80 percent of health insurance premiums for employees and 50 percent for dependents. The company provides a monthly learning stipend of 3000 INR. There is no pet insurance benefit, despite rumors from the social committee.",
  },
  {
    id: "security",
    title: "Security Quickstart",
    category: "security",
    source: "Security Guide",
    content:
      "All staff use a hardware security key for production systems. Password-only login is not permitted for production consoles. Contractors may receive sandbox-only access but never production credentials. This document uses the phrase hardware key, not YubiKey.",
  },
];

export const guidedQuestions = {
  hallucination: [
    "What is Northstar Dynamics' pet insurance policy?",
    "How many annual leave days do employees get at Northstar Dynamics?",
    "When was Project Lantern released?",
  ],
  search: [
    "vacation policy",
    "cab allowance after 10 pm",
    "Brightboard dashboard",
  ],
  retrieval: [
    "What is the hotel reimbursement cap for India?",
    "What replaced Brightboard?",
    "Can Beacon Desk browse the public internet?",
  ],
  pipeline: [
    "What are the leave rules for new hires?",
    "Is password-only login allowed for production systems?",
  ],
};

export const similarityPairs: SimilarityPair[] = [
  {
    label: "Policy paraphrase",
    textA: "vacation policy",
    textB: "leave guidance for employees",
  },
  {
    label: "Travel paraphrase",
    textA: "cab allowance after 10 pm",
    textB: "late-night ride support after 10 PM",
  },
  {
    label: "Unrelated pair",
    textA: "hardware security key",
    textB: "health insurance premiums",
  },
];

export const sampleIngestDocument = {
  id: "sample-pdf",
  name: "Northstar Field Ops Brief",
  content:
    "Northstar Field Ops Brief\n\nField teams must record incident summaries within 30 minutes of resolution.\n\nFor severe outages, the first escalation goes to the duty lead, not directly to engineering management.\n\nField teams use Lantern to monitor repeat incidents.\n\nNew hires in field operations shadow an experienced specialist for two weeks before handling solo escalations.\n\nThe brief describes travel support as late-night ride support, especially for return trips after 10 PM.\n\nPassword-only access is not allowed for production systems. A hardware key is mandatory.",
};
