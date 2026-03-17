"use client";

import { useMemo, useState } from "react";

import {
  guidedQuestions,
  lessons,
  sampleIngestDocument,
  similarityPairs,
} from "@/lib/data/demo-content";
import type {
  ChunkRecord,
  DemoResponse,
  EmbedResult,
  EvidenceStatus,
  HallucinationResult,
  IngestResult,
  ModuleId,
  SearchResult,
} from "@/lib/types";

type RequestState<T> = {
  loading: boolean;
  response?: DemoResponse<T>;
  error?: string;
};

const defaultHallucinationQuestion = guidedQuestions.hallucination[0];
const defaultSearchQuery = guidedQuestions.search[0];
const defaultRetrievalQuery = guidedQuestions.retrieval[0];
const defaultPipelineQuestion = guidedQuestions.pipeline[0];

async function postJson<T>(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as DemoResponse<T>;
}

function StatusPill({ status }: { status: EvidenceStatus | string }) {
  return <span className={`status-pill status-${status}`}>{status.replaceAll("_", " ")}</span>;
}

function ScoreBar({ value }: { value: number }) {
  const percentage = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div className="score-bar">
      <div className="score-bar-fill" style={{ width: `${percentage}%` }} />
      <span>{value.toFixed(3)}</span>
    </div>
  );
}

function ResultList({ results }: { results: SearchResult[] }) {
  if (!results.length) {
    return <p className="muted">No matches returned.</p>;
  }

  return (
    <div className="result-list">
      {results.map((result) => (
        <article className="result-card" key={result.chunk.id}>
          <div className="result-card-header">
            <div>
              <p className="eyebrow">{result.chunk.category}</p>
              <h4>{result.chunk.title}</h4>
            </div>
            <ScoreBar value={Math.max(0, result.score)} />
          </div>
          <p>{result.chunk.text}</p>
          <p className="match-reason">{result.matchReason}</p>
          {result.matchedTerms?.length ? (
            <div className="tag-row">
              {result.matchedTerms.map((term) => (
                <span className="tag" key={term}>
                  {term}
                </span>
              ))}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

function DebugPanel({
  title,
  response,
}: {
  title: string;
  response?: DemoResponse<unknown>;
}) {
  if (!response) {
    return (
      <section className="debug-panel">
        <h3>{title}</h3>
        <p className="muted">Run the module to inspect retrieved chunks, prompts, vector previews, and system notes.</p>
      </section>
    );
  }

  return (
    <section className="debug-panel">
      <h3>{title}</h3>
      <p>{response.explanation}</p>
      {response.debug.notes?.length ? (
        <div className="stack-sm">
          {response.debug.notes.map((note) => (
            <p className="note" key={note}>
              {note}
            </p>
          ))}
        </div>
      ) : null}
      {response.debug.queryEmbeddingPreview?.length ? (
        <div className="code-block">
          <strong>Query embedding preview</strong>
          <pre>{JSON.stringify(response.debug.queryEmbeddingPreview, null, 2)}</pre>
        </div>
      ) : null}
      {response.debug.context ? (
        <div className="code-block">
          <strong>Retrieved context</strong>
          <pre>{response.debug.context}</pre>
        </div>
      ) : null}
      {response.debug.prompt ? (
        <div className="code-block">
          <strong>Prompt sent to the LLM</strong>
          <pre>{response.debug.prompt}</pre>
        </div>
      ) : null}
      {response.debug.embeddingsPreview?.length ? (
        <div className="embedding-grid">
          {response.debug.embeddingsPreview.map((item) => (
            <div className="embedding-card" key={item.label}>
              <p className="eyebrow">{item.label}</p>
              <pre>{JSON.stringify(item.preview)}</pre>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ModuleScaffold({
  kicker,
  title,
  concept,
  takeaway,
  children,
}: {
  kicker: string;
  title: string;
  concept: string;
  takeaway: string;
  children: React.ReactNode;
}) {
  return (
    <div className="module-shell">
      <div className="module-header">
        <p className="eyebrow">{kicker}</p>
        <h2>{title}</h2>
        <p className="lede">{concept}</p>
      </div>
      <div className="module-grid">{children}</div>
      <div className="takeaway">
        <span>Key takeaway</span>
        <p>{takeaway}</p>
      </div>
    </div>
  );
}

export function RagTeachingLab() {
  const [activeModule, setActiveModule] = useState<ModuleId>("hallucination");
  const [hallucinationQuestion, setHallucinationQuestion] = useState(defaultHallucinationQuestion);
  const [hallucinationState, setHallucinationState] = useState<RequestState<HallucinationResult>>({
    loading: false,
  });
  const [searchQuery, setSearchQuery] = useState(defaultSearchQuery);
  const [keywordState, setKeywordState] = useState<RequestState<{ results: SearchResult[] }>>({
    loading: false,
  });
  const [semanticState, setSemanticState] = useState<RequestState<{ provider: string; results: SearchResult[] }>>({
    loading: false,
  });
  const [embeddingTexts, setEmbeddingTexts] = useState<[string, string]>([
    similarityPairs[0].textA,
    similarityPairs[0].textB,
  ]);
  const [embeddingState, setEmbeddingState] = useState<RequestState<EmbedResult>>({ loading: false });
  const [retrievalQuery, setRetrievalQuery] = useState(defaultRetrievalQuery);
  const [retrievalState, setRetrievalState] = useState<RequestState<{ provider: string; results: SearchResult[] }>>({
    loading: false,
  });
  const [ingestState, setIngestState] = useState<RequestState<IngestResult>>({ loading: false });
  const [pipelineQuestion, setPipelineQuestion] = useState(defaultPipelineQuestion);
  const [ragState, setRagState] = useState<RequestState<{ answer: string; evidenceStatus: string }>>({
    loading: false,
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const currentLesson = useMemo(
    () => lessons.find((lesson) => lesson.id === activeModule) ?? lessons[0],
    [activeModule],
  );

  async function runHallucination(mode: "no_context" | "with_context") {
    setHallucinationState({ loading: true });
    try {
      const response = await postJson<HallucinationResult>("/api/hallucination", {
        question: hallucinationQuestion,
        mode,
      });
      setHallucinationState({ loading: false, response });
    } catch (error) {
      setHallucinationState({ loading: false, error: error instanceof Error ? error.message : "Request failed" });
    }
  }

  async function runSearches() {
    setKeywordState({ loading: true });
    setSemanticState({ loading: true });
    try {
      const [keywordResponse, semanticResponse] = await Promise.all([
        postJson<{ results: SearchResult[] }>("/api/search/keyword", { query: searchQuery }),
        postJson<{ provider: string; results: SearchResult[] }>("/api/search/semantic", { query: searchQuery }),
      ]);
      setKeywordState({ loading: false, response: keywordResponse });
      setSemanticState({ loading: false, response: semanticResponse });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Search failed";
      setKeywordState({ loading: false, error: message });
      setSemanticState({ loading: false, error: message });
    }
  }

  async function runEmbedding() {
    setEmbeddingState({ loading: true });
    try {
      const response = await postJson<EmbedResult>("/api/embed", { texts: embeddingTexts });
      setEmbeddingState({ loading: false, response });
    } catch (error) {
      setEmbeddingState({ loading: false, error: error instanceof Error ? error.message : "Embedding failed" });
    }
  }

  async function runRetrieval() {
    setRetrievalState({ loading: true });
    try {
      const response = await postJson<{ provider: string; results: SearchResult[] }>("/api/search/semantic", {
        query: retrievalQuery,
      });
      setRetrievalState({ loading: false, response });
    } catch (error) {
      setRetrievalState({ loading: false, error: error instanceof Error ? error.message : "Retrieval failed" });
    }
  }

  async function ingestDocument() {
    setIngestState({ loading: true });
    try {
      let response: DemoResponse<IngestResult>;
      if (selectedFile) {
        const formData = new FormData();
        formData.set("file", selectedFile);
        const request = await fetch("/api/ingest/pdf", { method: "POST", body: formData });
        if (!request.ok) {
          throw new Error(`Ingest failed: ${request.status}`);
        }
        response = (await request.json()) as DemoResponse<IngestResult>;
      } else {
        response = await postJson<IngestResult>("/api/ingest/pdf", { sample: "default" });
      }
      setIngestState({ loading: false, response });
    } catch (error) {
      setIngestState({ loading: false, error: error instanceof Error ? error.message : "Ingest failed" });
    }
  }

  async function runPipelineAnswer() {
    setRagState({ loading: true });
    try {
      let collectionName = ingestState.response?.data.collectionName;

      if (!collectionName) {
        let ingestResponse: DemoResponse<IngestResult>;
        if (selectedFile) {
          const formData = new FormData();
          formData.set("file", selectedFile);
          const request = await fetch("/api/ingest/pdf", { method: "POST", body: formData });
          if (!request.ok) {
            throw new Error(`Ingest failed: ${request.status}`);
          }
          ingestResponse = (await request.json()) as DemoResponse<IngestResult>;
        } else {
          ingestResponse = await postJson<IngestResult>("/api/ingest/pdf", { sample: "default" });
        }

        setIngestState({ loading: false, response: ingestResponse });
        collectionName = ingestResponse.data.collectionName;
      }

      const response = await postJson<{ answer: string; evidenceStatus: string }>("/api/rag/run", {
        question: pipelineQuestion,
        collectionName,
      });
      setRagState({ loading: false, response });
    } catch (error) {
      setRagState({ loading: false, error: error instanceof Error ? error.message : "RAG run failed" });
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-card">
          <p className="eyebrow">RAG Teaching Lab</p>
          <h1>Make retrieval visible.</h1>
          <p>
            This lab is designed for step-by-step teaching. Learners can feel the problem, inspect the internals,
            and see exactly how RAG is orchestrated.
          </p>
        </div>
        <nav className="lesson-nav">
          {lessons.map((lesson) => (
            <button
              className={`lesson-link ${lesson.id === activeModule ? "active" : ""}`}
              key={lesson.id}
              onClick={() => setActiveModule(lesson.id)}
              type="button"
            >
              <span>{lesson.title}</span>
              <strong>{lesson.subtitle}</strong>
              <small>{lesson.outcome}</small>
            </button>
          ))}
        </nav>
        <div className="meta-card">
          <p className="eyebrow">Current lesson</p>
          <h3>{currentLesson.subtitle}</h3>
          <p>{currentLesson.outcome}</p>
        </div>
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">Guided sequence</p>
            <h2>{currentLesson.subtitle}</h2>
          </div>
          <div className="tag-row">
            <span className="tag accent">Concept</span>
            <span className="tag accent">Try it</span>
            <span className="tag accent">See internals</span>
            <span className="tag accent">Key takeaway</span>
          </div>
        </header>

        {activeModule === "hallucination" ? (
          <ModuleScaffold
            kicker="Problem first"
            title="Hallucination Lab"
            concept="Ask about a fictional company. Without retrieval, the model may guess. With retrieval, the answer becomes evidence-driven."
            takeaway="RAG exists because an LLM alone does not know your private or niche knowledge base."
          >
            <section className="panel">
              <h3>Try it</h3>
              <textarea value={hallucinationQuestion} onChange={(event) => setHallucinationQuestion(event.target.value)} rows={4} />
              <div className="tag-row">
                {guidedQuestions.hallucination.map((question) => (
                  <button className="chip" key={question} onClick={() => setHallucinationQuestion(question)} type="button">
                    {question}
                  </button>
                ))}
              </div>
              <div className="button-row">
                <button className="primary-button" onClick={() => runHallucination("no_context")} type="button">
                  Ask without retrieval
                </button>
                <button className="secondary-button" onClick={() => runHallucination("with_context")} type="button">
                  Ask with retrieval
                </button>
              </div>
              {hallucinationState.loading ? <p className="muted">Running model...</p> : null}
              {hallucinationState.error ? <p className="error-text">{hallucinationState.error}</p> : null}
              {hallucinationState.response ? (
                <article className="answer-card">
                  <div className="answer-card-header">
                    <h4>Answer</h4>
                    <StatusPill status={hallucinationState.response.data.evidenceStatus} />
                  </div>
                  <p>{hallucinationState.response.data.answer}</p>
                </article>
              ) : null}
            </section>
            <DebugPanel title="See internals" response={hallucinationState.response} />
          </ModuleScaffold>
        ) : null}

        {activeModule === "search" ? (
          <ModuleScaffold
            kicker="Exact terms vs meaning"
            title="Search Lab"
            concept="Run the same query through keyword search and semantic search. The interesting cases are paraphrases, not exact matches."
            takeaway="Semantic retrieval wins when the learner's language differs from the document's language."
          >
            <section className="panel">
              <h3>Try it</h3>
              <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
              <div className="tag-row">
                {guidedQuestions.search.map((question) => (
                  <button className="chip" key={question} onClick={() => setSearchQuery(question)} type="button">
                    {question}
                  </button>
                ))}
              </div>
              <button className="primary-button" onClick={runSearches} type="button">
                Compare both search styles
              </button>
              <div className="comparison-grid">
                <article className="panel inset">
                  <h4>Keyword search</h4>
                  {keywordState.loading ? <p className="muted">Searching exact terms...</p> : null}
                  {keywordState.error ? <p className="error-text">{keywordState.error}</p> : null}
                  <ResultList results={keywordState.response?.data.results ?? []} />
                </article>
                <article className="panel inset">
                  <h4>Semantic search</h4>
                  {semanticState.loading ? <p className="muted">Searching semantic neighbors...</p> : null}
                  {semanticState.error ? <p className="error-text">{semanticState.error}</p> : null}
                  <ResultList results={semanticState.response?.data.results ?? []} />
                </article>
              </div>
            </section>
            <DebugPanel title="See internals" response={semanticState.response ?? keywordState.response} />
          </ModuleScaffold>
        ) : null}

        {activeModule === "embedding" ? (
          <ModuleScaffold
            kicker="Vector intuition"
            title="Embedding Explorer"
            concept="Turn two texts into vectors and inspect a preview of their coordinates. Then compare cosine similarity."
            takeaway="Embeddings are not random numbers. They are coordinates designed so similar meanings land closer together."
          >
            <section className="panel">
              <h3>Try it</h3>
              <div className="two-column-inputs">
                <textarea
                  rows={4}
                  value={embeddingTexts[0]}
                  onChange={(event) => setEmbeddingTexts([event.target.value, embeddingTexts[1]])}
                />
                <textarea
                  rows={4}
                  value={embeddingTexts[1]}
                  onChange={(event) => setEmbeddingTexts([embeddingTexts[0], event.target.value])}
                />
              </div>
              <div className="tag-row">
                {similarityPairs.map((pair) => (
                  <button
                    className="chip"
                    key={pair.label}
                    onClick={() => setEmbeddingTexts([pair.textA, pair.textB])}
                    type="button"
                  >
                    {pair.label}
                  </button>
                ))}
              </div>
              <button className="primary-button" onClick={runEmbedding} type="button">
                Generate embeddings
              </button>
              {embeddingState.response?.data.pairwiseSimilarity !== undefined ? (
                <article className="answer-card">
                  <div className="answer-card-header">
                    <h4>Cosine similarity</h4>
                    <span className="metric">{embeddingState.response.data.pairwiseSimilarity.toFixed(4)}</span>
                  </div>
                  <p>Higher cosine similarity means the vectors point in a more similar direction in embedding space.</p>
                </article>
              ) : null}
            </section>
            <DebugPanel title="See internals" response={embeddingState.response} />
          </ModuleScaffold>
        ) : null}

        {activeModule === "retrieval" ? (
          <ModuleScaffold
            kicker="Retriever focus"
            title="Retrieval Viewer"
            concept="Embed the user question, search the vector index, and inspect the top chunks that will feed the LLM."
            takeaway="A RAG system is only as trustworthy as the evidence it retrieves."
          >
            <section className="panel">
              <h3>Try it</h3>
              <input value={retrievalQuery} onChange={(event) => setRetrievalQuery(event.target.value)} />
              <div className="tag-row">
                {guidedQuestions.retrieval.map((question) => (
                  <button className="chip" key={question} onClick={() => setRetrievalQuery(question)} type="button">
                    {question}
                  </button>
                ))}
              </div>
              <button className="primary-button" onClick={runRetrieval} type="button">
                Retrieve top chunks
              </button>
              {retrievalState.loading ? <p className="muted">Retrieving chunks...</p> : null}
              {retrievalState.error ? <p className="error-text">{retrievalState.error}</p> : null}
              <ResultList results={retrievalState.response?.data.results ?? []} />
            </section>
            <DebugPanel title="See internals" response={retrievalState.response} />
          </ModuleScaffold>
        ) : null}

        {activeModule === "pipeline" ? (
          <ModuleScaffold
            kicker="End-to-end orchestration"
            title="Full RAG Pipeline"
            concept="Ingest a sample document or upload a PDF, inspect chunking and indexing, then run retrieval plus generation on the new collection."
            takeaway="RAG is an orchestrated pipeline, not a single prompt trick."
          >
            <section className="panel">
              <h3>Try it</h3>
              <div className="button-row">
                <button className="primary-button" onClick={ingestDocument} type="button">
                  Load curated sample document
                </button>
                <label className="upload-button">
                  Upload a small PDF
                  <input
                    accept="application/pdf"
                    onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                    type="file"
                  />
                </label>
                {selectedFile ? (
                  <button className="secondary-button" onClick={ingestDocument} type="button">
                    Ingest uploaded PDF
                  </button>
                ) : null}
              </div>
              <p className="muted">
                Sample document: <strong>{sampleIngestDocument.name}</strong>. If no file is selected, the sample path is used.
              </p>
              {ingestState.loading ? <p className="muted">Extracting, chunking, and indexing document...</p> : null}
              {ingestState.error ? <p className="error-text">{ingestState.error}</p> : null}
              {ingestState.response ? (
                <div className="pipeline-grid">
                  <article className="pipeline-card">
                    <p className="eyebrow">Step 1</p>
                    <h4>Extract text</h4>
                    <pre>{ingestState.response.data.extractedText}</pre>
                  </article>
                  <article className="pipeline-card">
                    <p className="eyebrow">Step 2</p>
                    <h4>Chunk</h4>
                    <p>{ingestState.response.data.chunks.length} chunks created</p>
                    <div className="chunk-stack">
                      {ingestState.response.data.chunks.slice(0, 4).map((chunk: ChunkRecord) => (
                        <div className="chunk-card" key={chunk.id}>
                          <strong>{chunk.id}</strong>
                          <p>{chunk.text}</p>
                        </div>
                      ))}
                    </div>
                  </article>
                  <article className="pipeline-card">
                    <p className="eyebrow">Step 3</p>
                    <h4>Embed + index</h4>
                    <pre>{JSON.stringify(ingestState.response.data.embeddingsPreview, null, 2)}</pre>
                  </article>
                </div>
              ) : null}
              <div className="stack-sm">
                <input value={pipelineQuestion} onChange={(event) => setPipelineQuestion(event.target.value)} />
                <div className="tag-row">
                  {guidedQuestions.pipeline.map((question) => (
                    <button className="chip" key={question} onClick={() => setPipelineQuestion(question)} type="button">
                      {question}
                    </button>
                  ))}
                </div>
                <button className="primary-button" onClick={runPipelineAnswer} type="button">
                  Ask the new collection
                </button>
              </div>
              {ragState.loading ? <p className="muted">Embedding question, retrieving chunks, and generating answer...</p> : null}
              {ragState.error ? <p className="error-text">{ragState.error}</p> : null}
              {ragState.response ? (
                <article className="answer-card">
                  <div className="answer-card-header">
                    <h4>Final answer</h4>
                    <StatusPill status={ragState.response.data.evidenceStatus} />
                  </div>
                  <p>{ragState.response.data.answer}</p>
                </article>
              ) : null}
            </section>
            <DebugPanel title="See internals" response={ragState.response ?? ingestState.response} />
          </ModuleScaffold>
        ) : null}
      </section>
    </main>
  );
}
