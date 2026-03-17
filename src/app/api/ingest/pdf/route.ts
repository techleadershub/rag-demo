import { NextResponse } from "next/server";

import { PDFParse } from "pdf-parse";
import { z } from "zod";

import { sampleIngestDocument } from "@/lib/data/demo-content";
import { ingestFromText } from "@/lib/services/rag";
import type { DemoResponse, IngestResult } from "@/lib/types";
import { previewVector } from "@/lib/utils/vectors";

const bodySchema = z.object({
  sample: z.string().optional(),
});

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  let text: string | undefined;
  let name: string | undefined;
  let usedSample = false;

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    const sample = formData.get("sample");

    if (sample) {
      text = sampleIngestDocument.content;
      name = sampleIngestDocument.name;
      usedSample = true;
    } else if (file instanceof File) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const parser = new PDFParse({ data: buffer });
      const parsed = await parser.getText();
      await parser.destroy();
      text = parsed.text;
      name = file.name;
    }
  } else {
    const parsed = bodySchema.parse(await request.json());
    if (parsed.sample) {
      text = sampleIngestDocument.content;
      name = sampleIngestDocument.name;
      usedSample = true;
    }
  }

  const result = await ingestFromText(text, name);

  const payload: DemoResponse<IngestResult> = {
    explanation:
      "Ingestion converts a document into text, chunks it into manageable pieces, embeds each chunk, and stores those vectors for later retrieval.",
    raw_inputs: {
      usedSample,
      uploadedName: name ?? null,
    },
    debug: {
      notes: [
        usedSample
          ? "Using curated sample document"
          : "Using uploaded PDF text extraction",
      ],
      embeddingsPreview: result.chunks.slice(0, 4).map((chunk) => ({
        label: chunk.id,
        preview: previewVector(result.embeddings.get(chunk.id) ?? []),
      })),
    },
    data: {
      collectionName: result.collectionName,
      extractedText: text ?? sampleIngestDocument.content,
      chunks: result.chunks,
      indexedCount: result.chunks.length,
      embeddingsPreview: result.chunks.slice(0, 4).map((chunk) => ({
        chunkId: chunk.id,
        preview: previewVector(result.embeddings.get(chunk.id) ?? []),
      })),
      usedSample,
    },
  };

  return NextResponse.json(payload);
}
