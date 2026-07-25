"use client";

import { useMemo, useState } from "react";
import {
  MarketIntelligence,
  MarketQuestion,
  updateMarketAnswer
} from "@/lib/api";

type SaveState = "idle" | "saving" | "saved" | "error";

function QuestionCard({
  question,
  decisionId,
  onUpdated
}: {
  question: MarketQuestion;
  decisionId: number;
  onUpdated: (data: MarketIntelligence) => void;
}) {
  const [draft, setDraft] = useState(question);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  async function save() {
    if (
      draft.answer === question.answer &&
      draft.evidence_note === question.evidence_note &&
      draft.source_url === question.source_url &&
      draft.confidence === question.confidence
    ) return;

    setSaveState("saving");
    try {
      const updated = await updateMarketAnswer(decisionId, question.id, {
        answer: draft.answer,
        evidence_note: draft.evidence_note,
        source_url: draft.source_url,
        confidence: draft.confidence
      });
      onUpdated(updated);
      setSaveState("saved");
      window.setTimeout(() => setSaveState("idle"), 1200);
    } catch {
      setSaveState("error");
    }
  }

  return (
    <article className={`research-question ${draft.answer.trim() ? "answered" : ""}`}>
      <div className="research-number">{question.code}</div>
      <div className="research-content">
        <div className="research-prompt">{question.prompt}</div>
        <div className="research-guidance">{question.guidance}</div>

        <textarea
          className="inline-answer"
          value={draft.answer}
          onChange={(event) => setDraft({ ...draft, answer: event.target.value })}
          onBlur={save}
          placeholder="Click and enter the answer…"
        />

        <details className="evidence-panel">
          <summary>
            Evidence & source
            {(draft.evidence_note || draft.source_url) && <span className="evidence-dot" />}
          </summary>
          <div className="evidence-fields">
            <textarea
              value={draft.evidence_note}
              onChange={(event) => setDraft({ ...draft, evidence_note: event.target.value })}
              onBlur={save}
              placeholder="What evidence supports this answer?"
            />
            <input
              value={draft.source_url}
              onChange={(event) => setDraft({ ...draft, source_url: event.target.value })}
              onBlur={save}
              placeholder="Source URL"
            />
          </div>
        </details>
      </div>

      <div className="confidence-control">
        <label>Confidence</label>
        <select
          value={draft.confidence}
          onChange={(event) => {
            const next = { ...draft, confidence: Number(event.target.value) };
            setDraft(next);
            setSaveState("saving");
            updateMarketAnswer(decisionId, question.id, {
              answer: next.answer,
              evidence_note: next.evidence_note,
              source_url: next.source_url,
              confidence: next.confidence
            }).then((updated) => {
              onUpdated(updated);
              setSaveState("saved");
              window.setTimeout(() => setSaveState("idle"), 1200);
            }).catch(() => setSaveState("error"));
          }}
        >
          <option value={0}>Not rated</option>
          <option value={25}>Low · 25%</option>
          <option value={50}>Moderate · 50%</option>
          <option value={75}>Strong · 75%</option>
          <option value={100}>Verified · 100%</option>
        </select>
        <div className={`save-state ${saveState}`}>{saveState === "idle" ? "" : saveState}</div>
      </div>
    </article>
  );
}

export default function MarketEditor({
  initialData,
  decisionId
}: {
  initialData: MarketIntelligence;
  decisionId: number;
}) {
  const [data, setData] = useState(initialData);
  const [activeSection, setActiveSection] = useState("All");

  const sections = useMemo(
    () => Array.from(new Set(data.questions.map((question) => question.section))),
    [data.questions]
  );

  const visibleQuestions = activeSection === "All"
    ? data.questions
    : data.questions.filter((question) => question.section === activeSection);

  return (
    <>
      <section className="market-summary-grid">
        <div className="card">
          <div className="metric-label">Questions answered</div>
          <div className="metric-value">{data.answered_count}/{data.total_count}</div>
        </div>
        <div className="card">
          <div className="metric-label">Completeness</div>
          <div className="metric-value">{data.completion}%</div>
          <div className="progress"><div style={{ width: `${data.completion}%` }} /></div>
        </div>
        <div className="card">
          <div className="metric-label">Evidence coverage</div>
          <div className="metric-value">{data.evidence_coverage}%</div>
          <div className="progress"><div style={{ width: `${data.evidence_coverage}%` }} /></div>
        </div>
        <div className="card">
          <div className="metric-label">Market confidence</div>
          <div className="metric-value">{data.confidence}%</div>
          <div className="progress"><div style={{ width: `${data.confidence}%` }} /></div>
        </div>
      </section>

      <section className={`market-gate ${data.gate_status.toLowerCase()}`}>
        <div>
          <div className="eyebrow">Market gate</div>
          <div className="gate-title">
            {data.gate_status === "READY" ? "Ready to progress" :
             data.gate_status === "DEVELOPING" ? "Still developing" : "Not ready"}
          </div>
          <div className="subtle">{data.gate_message}</div>
        </div>
        <div className="gate-status">{data.gate_status.replace("_", " ")}</div>
      </section>

      <div className="research-toolbar">
        <div>
          <div className="eyebrow">Research questionnaire</div>
          <h2>{data.target_market || "Target market"}</h2>
        </div>
        <div className="section-filter">
          <button
            className={activeSection === "All" ? "active" : ""}
            onClick={() => setActiveSection("All")}
          >
            All
          </button>
          {sections.map((section) => (
            <button
              key={section}
              className={activeSection === section ? "active" : ""}
              onClick={() => setActiveSection(section)}
            >
              {section}
            </button>
          ))}
        </div>
      </div>

      <div className="research-list">
        {visibleQuestions.map((question) => (
          <QuestionCard
            key={`${question.id}-${question.answer}-${question.confidence}`}
            question={question}
            decisionId={decisionId}
            onUpdated={setData}
          />
        ))}
      </div>
    </>
  );
}
