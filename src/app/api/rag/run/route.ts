import { NextResponse } from "next/server";
import { z } from "zod";

import { runRag } from "@/lib/services/rag";
import type { DemoResponse } from "@/lib/types";

const schema = z.object({
  question: z.string().min(3),
  collectionName: z.string().optional(),
});

export async function POST(request: Request) {
  const parsed = schema.parse(await request.json());
  const result = await runRag(parsed.question, parsed.collectionName);

  const payload: DemoResponse<{
    answer: string;
    evidenceStatus: string;
  }> = {
    explanation:
      "This is the core RAG loop: embed the question, retrieve the nearest chunks, assemble prompt context, and only then generate the answer.",
    raw_inputs: parsed,
    debug: {
      query: parsed.question,
      queryEmbeddingPreview: result.queryVectorPreview,
      retrievedChunks: result.results,
      context: result.context,
      prompt: result.prompt,
    },
    data: {
      answer: result.answer,
      evidenceStatus: result.evidenceStatus,
    },
  };

  return NextResponse.json(payload);
}
