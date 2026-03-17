import { fictionalCorpus } from "@/lib/data/demo-content";
import type { EvidenceStatus, SearchResult } from "@/lib/types";
import { answerWithModel, embedWithPreview } from "@/lib/services/openai";
import {
  createTemporaryCollectionFromText,
  getCollectionChunks,
  getCoreCollectionName,
  getSampleDocumentCollection,
  semanticRetrieve,
} from "@/lib/services/qdrant";
import { keywordSearch, previewVector, tokenize } from "@/lib/utils/vectors";

export async function runHallucination(question: string, mode: "no_context" | "with_context") {
  if (mode === "no_context") {
    const answer = await answerWithModel({
      question,
      allowOutsideKnowledge: true,
    });

    const evidenceStatus: EvidenceStatus = answer.toLowerCase().includes("do not have verified")
      ? "refused"
      : "hallucinated";

    return {
      answer,
      evidenceStatus,
      retrieved: [] as SearchResult[],
      context: "",
    };
  }

  const { results } = await semanticRetrieve(question);
  const context = results.map((item) => `[${item.chunk.title}] ${item.chunk.text}`).join("\n\n");
  const hasEvidence = (results[0]?.score ?? 0) >= 0.35;

  const answer = hasEvidence
    ? await answerWithModel({
        question,
        context,
        allowOutsideKnowledge: false,
      })
    : "unsupported by retrieved context";

  return {
    answer,
    evidenceStatus: (hasEvidence ? "grounded" : "unsupported") as EvidenceStatus,
    retrieved: results,
    context,
  };
}

export async function runEmbeddingDemo(texts: string[]) {
  return embedWithPreview(texts);
}

export async function runKeywordSearch(query: string) {
  const collectionName = await getCoreCollectionName();
  const chunks = await getCollectionChunks(collectionName);
  const results = keywordSearch(query, chunks);

  return {
    query,
    results,
    tokens: tokenize(query),
  };
}

export async function runSemanticSearch(query: string, collectionName?: string) {
  const activeCollection = collectionName ?? (await getCoreCollectionName());
  const { queryVector, results, provider } = await semanticRetrieve(query, activeCollection);

  return {
    provider,
    query,
    queryVectorPreview: previewVector(queryVector),
    results,
  };
}

export async function runRag(question: string, collectionName?: string) {
  const activeCollection = collectionName ?? (await getCoreCollectionName());
  const { results, queryVector } = await semanticRetrieve(question, activeCollection);
  const context = results.map((item) => `[${item.chunk.title}] ${item.chunk.text}`).join("\n\n");
  const supported = (results[0]?.score ?? 0) >= 0.35;
  const prompt = `You are answering only from retrieved context.\n\nContext:\n${context}\n\nQuestion:\n${question}`;
  const answer = supported
    ? await answerWithModel({
        question,
        context,
        allowOutsideKnowledge: false,
      })
    : "unsupported by retrieved context";

  return {
    queryVectorPreview: previewVector(queryVector),
    results,
    context,
    prompt,
    answer,
    evidenceStatus: supported ? "grounded" : "unsupported",
  };
}

export async function ingestFromText(text?: string, name?: string) {
  if (!text) {
    return getSampleDocumentCollection();
  }

  return createTemporaryCollectionFromText(text, name);
}

export function getCorpusOverview() {
  return fictionalCorpus.map((document) => ({
    id: document.id,
    title: document.title,
    category: document.category,
    source: document.source,
  }));
}
