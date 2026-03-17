import { NextResponse } from "next/server";
import { z } from "zod";

import { runSemanticSearch } from "@/lib/services/rag";
import type { DemoResponse, SearchResult } from "@/lib/types";

const schema = z.object({
  query: z.string().min(2),
  collectionName: z.string().optional(),
});

export async function POST(request: Request) {
  const parsed = schema.parse(await request.json());
  const result = await runSemanticSearch(parsed.query, parsed.collectionName);

  const payload: DemoResponse<{ provider: string; results: SearchResult[] }> = {
    explanation:
      "Semantic retrieval compares vectors, not just keywords. That lets the retriever surface chunks that mean the same thing even when the wording is different.",
    raw_inputs: parsed,
    debug: {
      query: parsed.query,
      queryEmbeddingPreview: result.queryVectorPreview,
      retrievedChunks: result.results,
      notes: [`Retriever backend: ${result.provider}`],
    },
    data: {
      provider: result.provider,
      results: result.results,
    },
  };

  return NextResponse.json(payload);
}
