import { NextResponse } from "next/server";
import { z } from "zod";

import { runEmbeddingDemo } from "@/lib/services/rag";
import type { DemoResponse, EmbedResult } from "@/lib/types";
import { cosineSimilarity } from "@/lib/utils/vectors";

const schema = z.object({
  texts: z.array(z.string().min(1)).min(1).max(4),
});

export async function POST(request: Request) {
  const parsed = schema.parse(await request.json());
  const embeddingResult = await runEmbeddingDemo(parsed.texts);
  const pairwiseSimilarity =
    embeddingResult.items.length >= 2
      ? cosineSimilarity(embeddingResult.items[0].vector, embeddingResult.items[1].vector)
      : undefined;

  const payload: DemoResponse<EmbedResult> = {
    explanation:
      "Embeddings transform text into a point in vector space. Similar phrases land closer together even when the keywords differ.",
    raw_inputs: parsed,
    debug: {
      embeddingsPreview: embeddingResult.items.map((item) => ({
        label: item.text,
        preview: item.preview,
      })),
      notes: [`Embedding provider: ${embeddingResult.provider}`],
    },
    data: {
      items: embeddingResult.items.map((item) => ({
        text: item.text,
        embeddingPreview: item.preview,
      })),
      pairwiseSimilarity,
    },
  };

  return NextResponse.json(payload);
}
