import type { ChunkRecord, CorpusDocument, SearchResult } from "@/lib/types";

const HASH_DIMENSIONS = 64;
const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "to",
  "for",
  "is",
  "of",
  "in",
  "on",
  "by",
  "with",
  "it",
  "this",
  "that",
  "be",
  "are",
  "at",
  "as",
  "not",
]);

export function normalizeText(text: string) {
  return text.toLowerCase().replace(/[^\w\s-]/g, " ").replace(/\s+/g, " ").trim();
}

export function tokenize(text: string) {
  return normalizeText(text)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function hashToken(token: string) {
  let hash = 0;
  for (let index = 0; index < token.length; index += 1) {
    hash = (hash * 31 + token.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function deterministicEmbedding(text: string) {
  const vector = new Array<number>(HASH_DIMENSIONS).fill(0);
  const tokens = tokenize(text);

  if (!tokens.length) {
    return vector;
  }

  for (const token of tokens) {
    const hash = hashToken(token);
    const slot = hash % HASH_DIMENSIONS;
    const sign = hash % 2 === 0 ? 1 : -1;
    vector[slot] += sign * (1 + token.length / 10);
  }

  return normalizeVector(vector);
}

export function normalizeVector(vector: number[]) {
  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => Number((value / magnitude).toFixed(5)));
}

export function cosineSimilarity(a: number[], b: number[]) {
  const dot = a.reduce((sum, value, index) => sum + value * (b[index] ?? 0), 0);
  const magA = Math.sqrt(a.reduce((sum, value) => sum + value * value, 0)) || 1;
  const magB = Math.sqrt(b.reduce((sum, value) => sum + value * value, 0)) || 1;
  return Number((dot / (magA * magB)).toFixed(4));
}

export function previewVector(vector: number[], length = 8) {
  return vector.slice(0, length).map((value) => Number(value.toFixed(4)));
}

export function chunkDocuments(documents: CorpusDocument[], chunkSize = 190, overlap = 30): ChunkRecord[] {
  return documents.flatMap((document) => chunkSingleDocument(document, chunkSize, overlap));
}

export function chunkSingleDocument(
  document: Pick<CorpusDocument, "id" | "title" | "category" | "source" | "content">,
  chunkSize = 190,
  overlap = 30,
): ChunkRecord[] {
  const normalized = document.content.replace(/\r/g, "");
  const slices: ChunkRecord[] = [];
  let cursor = 0;
  let chunkIndex = 0;

  while (cursor < normalized.length) {
    const end = Math.min(cursor + chunkSize, normalized.length);
    const text = normalized.slice(cursor, end).trim();
    if (text) {
      slices.push({
        id: `${document.id}-chunk-${chunkIndex}`,
        docId: document.id,
        title: document.title,
        category: document.category,
        source: document.source,
        text,
        chunkIndex,
      });
    }

    if (end >= normalized.length) {
      break;
    }

    cursor = Math.max(end - overlap, cursor + 1);
    chunkIndex += 1;
  }

  return slices;
}

export function keywordSearch(query: string, chunks: ChunkRecord[], limit = 4): SearchResult[] {
  const terms = tokenize(query);
  return chunks
    .map((chunk) => {
      const haystack = normalizeText(chunk.text);
      const matchedTerms = terms.filter((term) => haystack.includes(term));
      const score = terms.length ? matchedTerms.length / terms.length : 0;
      return {
        chunk,
        score: Number(score.toFixed(4)),
        matchedTerms,
        matchReason: matchedTerms.length
          ? `Matched exact terms: ${matchedTerms.join(", ")}`
          : "No exact keyword overlap",
      };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

export function semanticSearch(
  queryEmbedding: number[],
  chunks: ChunkRecord[],
  embeddingsById: Map<string, number[]>,
  limit = 4,
): SearchResult[] {
  return chunks
    .map((chunk) => {
      const vector = embeddingsById.get(chunk.id) ?? deterministicEmbedding(chunk.text);
      const score = cosineSimilarity(queryEmbedding, vector);
      return {
        chunk,
        score,
        matchReason:
          score > 0.5
            ? "High semantic overlap even if wording differs"
            : "Weaker conceptual overlap",
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}
