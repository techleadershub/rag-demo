export type EvidenceStatus = "grounded" | "unsupported" | "hallucinated" | "refused";

export type ModuleId =
  | "hallucination"
  | "search"
  | "embedding"
  | "retrieval"
  | "pipeline";

export type CorpusDocument = {
  id: string;
  title: string;
  category: string;
  source: string;
  content: string;
};

export type ChunkRecord = {
  id: string;
  docId: string;
  title: string;
  category: string;
  source: string;
  text: string;
  chunkIndex: number;
};

export type SearchResult = {
  chunk: ChunkRecord;
  score: number;
  matchReason: string;
  matchedTerms?: string[];
};

export type DebugPayload = {
  query?: string;
  queryEmbeddingPreview?: number[];
  context?: string;
  retrievedChunks?: SearchResult[];
  prompt?: string;
  keywordTokens?: string[];
  notes?: string[];
  embeddingsPreview?: Array<{
    label: string;
    preview: number[];
  }>;
};

export type DemoResponse<T> = {
  explanation: string;
  raw_inputs: Record<string, unknown>;
  debug: DebugPayload;
  data: T;
};

export type HallucinationResult = {
  mode: "no_context" | "with_context";
  answer: string;
  evidenceStatus: EvidenceStatus;
};

export type SimilarityPair = {
  label: string;
  textA: string;
  textB: string;
};

export type EmbedResult = {
  items: Array<{
    text: string;
    embeddingPreview: number[];
  }>;
  pairwiseSimilarity?: number;
};

export type IngestResult = {
  collectionName: string;
  extractedText: string;
  chunks: ChunkRecord[];
  indexedCount: number;
  embeddingsPreview: Array<{ chunkId: string; preview: number[] }>;
  usedSample: boolean;
};
