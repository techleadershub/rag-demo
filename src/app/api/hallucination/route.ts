import { NextResponse } from "next/server";
import { z } from "zod";

import { runHallucination } from "@/lib/services/rag";
import type { DemoResponse, HallucinationResult } from "@/lib/types";

const schema = z.object({
  question: z.string().min(3),
  mode: z.enum(["no_context", "with_context"]),
});

export async function POST(request: Request) {
  const parsed = schema.parse(await request.json());
  const result = await runHallucination(parsed.question, parsed.mode);

  const payload: DemoResponse<HallucinationResult> = {
    explanation:
      parsed.mode === "no_context"
        ? "Without retrieval, the model is operating on prior training alone. For a fictional company, that creates a strong risk of fabrication."
        : "With retrieval enabled, the answer is constrained by the fetched chunks. If the retriever finds weak evidence, the app marks the answer unsupported.",
    raw_inputs: parsed,
    debug: {
      query: parsed.question,
      context: result.context,
      retrievedChunks: result.retrieved,
      notes: [
        `Evidence status: ${result.evidenceStatus}`,
        parsed.mode === "no_context"
          ? "Retriever intentionally disabled"
          : "Retriever enabled before generation",
      ],
    },
    data: {
      mode: parsed.mode,
      answer: result.answer,
      evidenceStatus: result.evidenceStatus,
    },
  };

  return NextResponse.json(payload);
}
