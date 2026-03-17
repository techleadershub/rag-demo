import { NextResponse } from "next/server";
import { z } from "zod";

import { runKeywordSearch } from "@/lib/services/rag";
import type { DemoResponse, SearchResult } from "@/lib/types";

const schema = z.object({
  query: z.string().min(2),
});

export async function POST(request: Request) {
  const parsed = schema.parse(await request.json());
  const result = await runKeywordSearch(parsed.query);

  const payload: DemoResponse<{ results: SearchResult[] }> = {
    explanation:
      "Keyword search only finds literal overlap. If the document says leave guidance but the learner searches vacation policy, exact matching weakens or fails.",
    raw_inputs: parsed,
    debug: {
      query: parsed.query,
      keywordTokens: result.tokens,
      retrievedChunks: result.results,
    },
    data: {
      results: result.results,
    },
  };

  return NextResponse.json(payload);
}
