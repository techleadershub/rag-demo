import { QdrantClient } from "@qdrant/js-client-rest";

import { fictionalCorpus, sampleIngestDocument } from "@/lib/data/demo-content";
import type { ChunkRecord, CorpusDocument, SearchResult } from "@/lib/types";
import {
  chunkDocuments,
  chunkSingleDocument,
  deterministicEmbedding,
  semanticSearch,
} from "@/lib/utils/vectors";
import { embedTexts } from "@/lib/services/openai";

const CORE_COLLECTION = "rag_teaching_lab_core";

type StoredCollection = {
  chunks: ChunkRecord[];
  embeddings: Map<string, number[]>;
};

const localCollections = new Map<string, StoredCollection>();
let coreReady: Promise<void> | null = null;

function getQdrantClient() {
  const url = process.env.QDRANT_URL;
  if (!url) {
    return null;
  }

  return new QdrantClient({
    url,
    apiKey: process.env.QDRANT_API_KEY,
  });
}

async function buildStoredCollection(documents: CorpusDocument[]) {
  const chunks = chunkDocuments(documents);
  const embeddingsResult = await embedTexts(chunks.map((chunk) => chunk.text));
  const embeddings = new Map<string, number[]>();

  chunks.forEach((chunk, index) => {
    embeddings.set(chunk.id, embeddingsResult.vectors[index] ?? deterministicEmbedding(chunk.text));
  });

  return { chunks, embeddings };
}

async function ensureCoreSeeded() {
  if (coreReady) {
    return coreReady;
  }

  coreReady = (async () => {
    const stored = await buildStoredCollection(fictionalCorpus);
    localCollections.set(CORE_COLLECTION, stored);

    const client = getQdrantClient();
    if (!client) {
      return;
    }

    const exists = await client.collectionExists(CORE_COLLECTION);
    if (!exists.exists) {
      const vectorSize = stored.embeddings.values().next().value?.length ?? 64;
      await client.createCollection(CORE_COLLECTION, {
        vectors: {
          size: vectorSize,
          distance: "Cosine",
        },
      });
    }

    const points = stored.chunks.map((chunk) => ({
      id: chunk.id,
      vector: stored.embeddings.get(chunk.id) ?? deterministicEmbedding(chunk.text),
      payload: chunk,
    }));

    await client.upsert(CORE_COLLECTION, {
      wait: true,
      points,
    });
  })();

  return coreReady;
}

export async function getCoreCollectionName() {
  await ensureCoreSeeded();
  return CORE_COLLECTION;
}

export async function getCollectionChunks(collectionName = CORE_COLLECTION) {
  await ensureCoreSeeded();
  return localCollections.get(collectionName)?.chunks ?? [];
}

export async function createTemporaryCollectionFromText(text: string, name?: string) {
  const document: CorpusDocument = {
    id: name ?? "uploaded-doc",
    title: name ?? sampleIngestDocument.name,
    category: "ingest",
    source: name ?? sampleIngestDocument.name,
    content: text,
  };

  const chunks = chunkSingleDocument(document);
  const embeddingsResult = await embedTexts(chunks.map((chunk) => chunk.text));
  const embeddings = new Map<string, number[]>();
  chunks.forEach((chunk, index) => {
    embeddings.set(chunk.id, embeddingsResult.vectors[index] ?? deterministicEmbedding(chunk.text));
  });

  const collectionName = `rag_teaching_lab_ingest_${Date.now()}`;
  localCollections.set(collectionName, { chunks, embeddings });

  const client = getQdrantClient();
  if (client) {
    const vectorSize = embeddings.values().next().value?.length ?? 64;
    await client.createCollection(collectionName, {
      vectors: {
        size: vectorSize,
        distance: "Cosine",
      },
    });
    await client.upsert(collectionName, {
      wait: true,
      points: chunks.map((chunk) => ({
        id: chunk.id,
        vector: embeddings.get(chunk.id) ?? deterministicEmbedding(chunk.text),
        payload: chunk,
      })),
    });
  }

  return {
    collectionName,
    chunks,
    embeddings,
  };
}

export async function semanticRetrieve(query: string, collectionName = CORE_COLLECTION, limit = 4) {
  await ensureCoreSeeded();
  const client = getQdrantClient();
  const local = localCollections.get(collectionName);
  const queryVector = (await embedTexts([query])).vectors[0] ?? deterministicEmbedding(query);

  if (!local) {
    return {
      queryVector,
      results: [] as SearchResult[],
      provider: "empty",
    };
  }

  if (!client) {
    return {
      queryVector,
      results: semanticSearch(queryVector, local.chunks, local.embeddings, limit),
      provider: "in-memory",
    };
  }

  const searchResults = await client.search(collectionName, {
    vector: queryVector,
    limit,
    with_payload: true,
  });

  const results: SearchResult[] = searchResults.map((item) => {
    const payload = item.payload as ChunkRecord;
    return {
      chunk: payload,
      score: Number((item.score ?? 0).toFixed(4)),
      matchReason:
        (item.score ?? 0) > 0.5
          ? "Closest chunk in vector space"
          : "Retrieved, but weaker semantic alignment",
    };
  });

  return {
    queryVector,
    results,
    provider: "qdrant",
  };
}

export async function getSampleDocumentCollection() {
  return createTemporaryCollectionFromText(sampleIngestDocument.content, sampleIngestDocument.name);
}
