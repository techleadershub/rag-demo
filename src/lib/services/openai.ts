import OpenAI from "openai";

import { deterministicEmbedding, previewVector } from "@/lib/utils/vectors";

const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small";
const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL ?? "gpt-4.1-mini";

let cachedClient: OpenAI | null = null;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  return cachedClient;
}

export async function embedTexts(texts: string[]) {
  const client = getClient();

  if (!client) {
    return {
      provider: "deterministic-fallback",
      vectors: texts.map((text) => deterministicEmbedding(text)),
    };
  }

  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: texts,
  });

  return {
    provider: EMBEDDING_MODEL,
    vectors: response.data.map((item) => item.embedding),
  };
}

export async function answerWithModel({
  question,
  context,
  allowOutsideKnowledge,
}: {
  question: string;
  context?: string;
  allowOutsideKnowledge: boolean;
}) {
  const client = getClient();

  if (!client) {
    if (!context) {
      return "I do not have verified context for that. Without retrieval, I may guess and be wrong.";
    }

    return `Based only on the retrieved context, here is the grounded answer:\n\n${context.slice(0, 320)}...`;
  }

  const instructions = allowOutsideKnowledge
    ? "You are simulating an LLM before RAG. Answer naturally even if the user asks about a niche fictional company. Do not mention retrieval."
    : "Answer only from the supplied context. If the context does not support the answer, say exactly: unsupported by retrieved context.";

  const input = context
    ? `Context:\n${context}\n\nQuestion:\n${question}`
    : `Question:\n${question}`;

  const response = await client.responses.create({
    model: CHAT_MODEL,
    instructions,
    input,
  });

  return response.output_text.trim();
}

export async function embedWithPreview(texts: string[]) {
  const { provider, vectors } = await embedTexts(texts);

  return {
    provider,
    items: texts.map((text, index) => ({
      text,
      vector: vectors[index],
      preview: previewVector(vectors[index] ?? []),
    })),
  };
}
