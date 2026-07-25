"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  Assertion,
  AssertionCategory,
  AssertionOrigin,
  AssertionStatus,
  AssertionSummary,
  BurdenOfProof,
  Evidence,
  EvidencePayload,
  EvidencePosition,
  EvidenceQuality,
  EvidenceType,
  Importance,
  addEvidence,
  createAssertion,
  deleteAssertion,
  deleteEvidence,
  getAssertions,
  getAssertionSummary,
  updateAssertion,
  updateEvidence
} from "@/lib/api";

const categories: AssertionCategory[] = ["MARKET", "AREA", "SITE", "FINANCIAL", "RISK", "GENERAL"];
const importances: Importance[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const statuses: AssertionStatus[] = ["ACCEPTED", "RESEARCHING", "SUPPORTED", "DISPUTED", "RESOLVED"];
const burdens: BurdenOfProof[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const evidenceTypes: EvidenceType[] = [
  "GOVERNMENT", "COMPANY", "INDUSTRY", "NEWS", "INTERVIEW",
  "SITE_VISIT", "INTERNAL", "OTHER"
];
const positions: EvidencePosition[] = ["SUPPORTS", "CONTRADICTS", "NEUTRAL"];
const qualities: EvidenceQuality[] = ["LOW", "MEDIUM", "HIGH"];

const emptyEvidence: EvidencePayload = {
  title: "",
  source_name: "",
  source_url: null,
  evidence_type: "OTHER",
  position: "SUPPORTS",
  quality: "MEDIUM",
  notes: null,
  observed_at: null
};

function formatLabel(value: string) {
  return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ErrorMessage({ message }: { message: string }) {
  return message ? <div className="form-error" role="alert">{message}</div> : null;
}

export default function AssertionEditor({
  decisionId,
  initialAssertions,
  initialSummary
}: {
  decisionId: number;
  initialAssertions: Assertion[];
  initialSummary: AssertionSummary;
}) {
  const [assertions, setAssertions] = useState(initialAssertions);
  const [summary, setSummary] = useState(initialSummary);
  const [selectedAssertionId, setSelectedAssertionId] = useState<number | null>(
    initialAssertions[0]?.id ?? null
  );
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmingAssertionDelete, setConfirmingAssertionDelete] = useState(false);
  const [confirmingEvidenceId, setConfirmingEvidenceId] = useState<number | null>(null);
  const [showAssertionForm, setShowAssertionForm] = useState(initialAssertions.length === 0);
  const [assertionDraft, setAssertionDraft] = useState({
    statement: "",
    category: "GENERAL" as AssertionCategory,
    confidence: 50,
    importance: "MEDIUM" as Importance,
    burden_of_proof: "MEDIUM" as BurdenOfProof,
    origin: "USER" as AssertionOrigin
  });
  const [evidenceDraft, setEvidenceDraft] = useState<EvidencePayload>(emptyEvidence);

  const selectedAssertion = useMemo(
    () => assertions.find((assertion) => assertion.id === selectedAssertionId) ?? null,
    [assertions, selectedAssertionId]
  );
  const selectedEvidence = selectedAssertion?.evidence.find(
    (item) => item.id === selectedEvidenceId
  ) ?? null;

  async function refresh(preferredAssertionId?: number | null) {
    const [nextAssertions, nextSummary] = await Promise.all([
      getAssertions(decisionId),
      getAssertionSummary(decisionId)
    ]);
    setAssertions(nextAssertions);
    setSummary(nextSummary);
    if (preferredAssertionId !== undefined) {
      setSelectedAssertionId(preferredAssertionId);
    } else if (selectedAssertionId && !nextAssertions.some((assertion) => assertion.id === selectedAssertionId)) {
      setSelectedAssertionId(nextAssertions[0]?.id ?? null);
    }
  }

  async function run(action: () => Promise<void>) {
    setSaving(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The request could not be completed.");
    } finally {
      setSaving(false);
    }
  }

  function submitAssertion(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      const assertion = await createAssertion(decisionId, assertionDraft);
      await refresh(assertion.id);
      setAssertionDraft({
        statement: "",
        category: "GENERAL",
        confidence: 50,
        importance: "MEDIUM",
        burden_of_proof: "MEDIUM",
        origin: "USER"
      });
      setShowAssertionForm(false);
    });
  }

  function saveAssertion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAssertion) return;
    const form = new FormData(event.currentTarget);
    run(async () => {
      await updateAssertion(selectedAssertion.id, {
        statement: String(form.get("statement") ?? ""),
        confidence: Number(form.get("confidence")),
        importance: form.get("importance") as Importance,
        status: form.get("status") as AssertionStatus,
        burden_of_proof: form.get("burden_of_proof") as BurdenOfProof
      });
      await refresh(selectedAssertion.id);
    });
  }

  function removeAssertion() {
    if (!selectedAssertion) return;
    if (!confirmingAssertionDelete) {
      setConfirmingAssertionDelete(true);
      return;
    }
    run(async () => {
      await deleteAssertion(selectedAssertion.id);
      await refresh(null);
      setSelectedEvidenceId(null);
      setConfirmingAssertionDelete(false);
    });
  }

  function submitEvidence(event: FormEvent) {
    event.preventDefault();
    if (!selectedAssertion) return;
    run(async () => {
      await addEvidence(selectedAssertion.id, {
        ...evidenceDraft,
        source_url: evidenceDraft.source_url || null,
        notes: evidenceDraft.notes || null,
        observed_at: evidenceDraft.observed_at
          ? `${evidenceDraft.observed_at}T00:00:00`
          : null
      });
      await refresh(selectedAssertion.id);
      setEvidenceDraft(emptyEvidence);
    });
  }

  function saveEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedEvidence) return;
    const form = new FormData(event.currentTarget);
    run(async () => {
      await updateEvidence(selectedEvidence.id, {
        title: String(form.get("title") ?? ""),
        source_name: String(form.get("source_name") ?? ""),
        source_url: String(form.get("source_url") ?? "") || null,
        evidence_type: form.get("evidence_type") as EvidenceType,
        position: form.get("position") as EvidencePosition,
        quality: form.get("quality") as EvidenceQuality,
        notes: String(form.get("notes") ?? "") || null,
        observed_at: form.get("observed_at")
          ? `${String(form.get("observed_at"))}T00:00:00`
          : null
      });
      await refresh(selectedAssertion?.id);
      setSelectedEvidenceId(null);
    });
  }

  function removeEvidence(item: Evidence) {
    if (confirmingEvidenceId !== item.id) {
      setConfirmingEvidenceId(item.id);
      return;
    }
    run(async () => {
      await deleteEvidence(item.id);
      await refresh(selectedAssertion?.id);
      setSelectedEvidenceId(null);
      setConfirmingEvidenceId(null);
    });
  }

  return (
    <>
      <section className="evidence-summary-grid" aria-label="Assertion summary">
        <div className="card evidence-confidence-card">
          <div className="metric-label">Evidence Confidence</div>
          <div className="metric-value">
            {summary.weighted_evidence_confidence === null
              ? "—"
              : `${summary.weighted_evidence_confidence}%`}
          </div>
          <div className="subtle">Importance-weighted assertion confidence, separate from Overall Decision Confidence.</div>
        </div>
        <div className="card"><div className="metric-label">Research Completeness</div><div className="metric-value">{summary.research_completeness === null ? "—" : `${summary.research_completeness}%`}</div></div>
        <div className="card"><div className="metric-label">Total Active Assertions</div><div className="metric-value">{summary.total_active_assertions}</div></div>
        <div className="card"><div className="metric-label">Assertions With Evidence</div><div className="metric-value">{summary.assertions_with_evidence}</div></div>
        <div className="card"><div className="metric-label">Assertions Needing Evidence</div><div className="metric-value">{summary.assertions_needing_evidence}</div></div>
        <div className="card"><div className="metric-label">Disputed Assertions</div><div className="metric-value">{summary.disputed_assertions}</div></div>
      </section>

      <ErrorMessage message={error} />

      <div className="evidence-layout">
        <section>
          <div className="section-head">
            <div>
              <div className="eyebrow">Assertions</div>
              <h2>Decision assertions</h2>
            </div>
            <button className="button" type="button" onClick={() => setShowAssertionForm(!showAssertionForm)}>
              {showAssertionForm ? "Cancel" : "Add assertion"}
            </button>
          </div>

          {showAssertionForm && (
            <form className="card evidence-form" onSubmit={submitAssertion}>
              <label className="field full">
                <span>Assertion statement</span>
                <textarea
                  required
                  value={assertionDraft.statement}
                  onChange={(event) => setAssertionDraft({ ...assertionDraft, statement: event.target.value })}
                  placeholder="State a specific, testable assertion."
                />
              </label>
              <label className="field">
                <span>Category</span>
                <select value={assertionDraft.category} onChange={(event) => setAssertionDraft({ ...assertionDraft, category: event.target.value as AssertionCategory })}>
                  {categories.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Confidence (0–100)</span>
                <input type="number" min="0" max="100" required value={assertionDraft.confidence} onChange={(event) => setAssertionDraft({ ...assertionDraft, confidence: Number(event.target.value) })} />
              </label>
              <label className="field">
                <span>Importance</span>
                <select value={assertionDraft.importance} onChange={(event) => setAssertionDraft({ ...assertionDraft, importance: event.target.value as Importance })}>
                  {importances.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Burden of proof</span>
                <select value={assertionDraft.burden_of_proof} onChange={(event) => setAssertionDraft({ ...assertionDraft, burden_of_proof: event.target.value as BurdenOfProof })}>
                  {burdens.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <div className="field">
                <span>Origin</span>
                <div className="origin-readonly">User</div>
              </div>
              <div className="field full form-actions"><button className="button" disabled={saving}>Add Assertion</button></div>
            </form>
          )}

          {!assertions.length ? (
            <div className="card evidence-empty">
              <strong>No active assertions have been recorded for this decision.</strong>
              <span>Add an assertion or review BLIP suggestions to begin testing the thesis.</span>
            </div>
          ) : (
            <div className="assertion-list">
              {assertions.map((assertion) => {
                const supports = assertion.evidence.filter((item) => item.position === "SUPPORTS").length;
                const contradicts = assertion.evidence.filter((item) => item.position === "CONTRADICTS").length;
                return (
                  <button
                    type="button"
                    key={assertion.id}
                    className={`card assertion-card ${assertion.id === selectedAssertionId ? "selected" : ""}`}
                    onClick={() => { setSelectedAssertionId(assertion.id); setSelectedEvidenceId(null); }}
                  >
                    <div className="assertion-card-head">
                      <span className="badge">{formatLabel(assertion.status)}</span>
                      <span className="assertion-confidence">{assertion.confidence}% confidence</span>
                    </div>
                    <strong>{assertion.statement}</strong>
                    <div className="assertion-meta">
                      <span>{formatLabel(assertion.category)}</span>
                      <span>{formatLabel(assertion.importance)} importance</span>
                      <span>{formatLabel(assertion.burden_of_proof)} burden</span>
                      <span className={`origin-badge origin-${assertion.origin.toLowerCase()}`}>{formatLabel(assertion.origin)}</span>
                      {assertion.framework_name && <span>{assertion.framework_name}</span>}
                      {assertion.framework_domain && <span>{assertion.framework_domain}</span>}
                      {assertion.framework_required !== null && <span>{assertion.framework_required ? "Required" : "Optional"}</span>}
                      {assertion.origin === "FRAMEWORK" && <span>{formatLabel(assertion.applicability)}</span>}
                      <span>{assertion.evidence.length} evidence</span>
                      <span className="supports-text">{supports} supporting</span>
                      <span className="contradicts-text">{contradicts} contradicting</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside>
          {selectedAssertion ? (
            <div className="stack">
              <section className="card assertion-detail">
                <div className="eyebrow">Assertion detail</div>
                <h2>{selectedAssertion.statement}</h2>
                <div className="assertion-meta">
                  <span>{formatLabel(selectedAssertion.category)}</span>
                  <span>{formatLabel(selectedAssertion.status)}</span>
                  <span className={`origin-badge origin-${selectedAssertion.origin.toLowerCase()}`}>{formatLabel(selectedAssertion.origin)}</span>
                  <span>{formatLabel(selectedAssertion.burden_of_proof)} burden of proof</span>
                </div>
                {selectedAssertion.reason && (
                  <p className="assertion-reason">{selectedAssertion.reason}</p>
                )}
                {selectedAssertion.origin === "FRAMEWORK" && (
                  <div className="framework-assertion-context">
                    <strong>{selectedAssertion.framework_name} · {selectedAssertion.framework_domain}</strong>
                    <span>{selectedAssertion.framework_required ? "Required" : "Optional"} · {formatLabel(selectedAssertion.applicability)}</span>
                    <p>{selectedAssertion.framework_rationale}</p>
                  </div>
                )}
                <form className="assertion-edit-grid" onSubmit={saveAssertion}>
                  <label className="field full">
                    <span>Assertion wording</span>
                    <textarea name="statement" defaultValue={selectedAssertion.statement} required />
                  </label>
                  <label className="field">
                    <span>Confidence</span>
                    <input name="confidence" type="number" min="0" max="100" defaultValue={selectedAssertion.confidence} required />
                  </label>
                  <label className="field">
                    <span>Importance</span>
                    <select name="importance" defaultValue={selectedAssertion.importance}>
                      {importances.map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Status</span>
                    <select name="status" defaultValue={selectedAssertion.status}>
                      {statuses.map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Burden of proof</span>
                    <select name="burden_of_proof" defaultValue={selectedAssertion.burden_of_proof}>
                      {burdens.map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                  <div className="form-actions">
                    <button className="button" disabled={saving}>Save assertion</button>
                    {selectedAssertion.origin !== "FRAMEWORK" && (
                      <>
                        <button className="text-button danger-text" type="button" onClick={removeAssertion}>
                          {confirmingAssertionDelete ? "Confirm delete assertion" : "Delete"}
                        </button>
                        {confirmingAssertionDelete && <button className="text-button" type="button" onClick={() => setConfirmingAssertionDelete(false)}>Cancel</button>}
                      </>
                    )}
                  </div>
                </form>
              </section>

              <section className="card">
                <div className="eyebrow">Attached evidence</div>
                {!selectedAssertion.evidence.length ? (
                  <p className="evidence-empty-inline">This assertion has not yet been supported by evidence.</p>
                ) : (
                  <div className="evidence-list">
                    {selectedAssertion.evidence.map((item) => (
                      <article key={item.id} className={`evidence-item position-${item.position.toLowerCase()}`}>
                        <div className="assertion-card-head">
                          <span className={`position-badge ${item.position.toLowerCase()}`}>{formatLabel(item.position)}</span>
                          <span className="subtle">{formatLabel(item.quality)} quality</span>
                        </div>
                        <strong>{item.title}</strong>
                        <div className="evidence-source">
                          {item.source_url ? (
                            <a href={item.source_url} target="_blank" rel="noreferrer">{item.source_name} ↗</a>
                          ) : item.source_name}
                        </div>
                        <div className="subtle">{formatLabel(item.evidence_type)}{item.observed_at ? ` · Observed ${item.observed_at.slice(0, 10)}` : ""}</div>
                        {item.notes && <p>{item.notes}</p>}
                        <div className="evidence-actions">
                          <button className="text-button" type="button" onClick={() => setSelectedEvidenceId(item.id)}>Edit</button>
                          <button className="text-button danger-text" type="button" onClick={() => removeEvidence(item)}>
                            {confirmingEvidenceId === item.id ? "Confirm delete evidence" : "Delete"}
                          </button>
                          {confirmingEvidenceId === item.id && <button className="text-button" type="button" onClick={() => setConfirmingEvidenceId(null)}>Cancel</button>}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {selectedEvidence && (
                <form className="card evidence-form" onSubmit={saveEvidence}>
                  <div className="eyebrow full">Edit evidence</div>
                  <EvidenceFields evidence={selectedEvidence} />
                  <div className="field full form-actions">
                    <button className="button" disabled={saving}>Save evidence</button>
                    <button className="text-button" type="button" onClick={() => setSelectedEvidenceId(null)}>Cancel</button>
                  </div>
                </form>
              )}

              <form className="card evidence-form" onSubmit={submitEvidence}>
                <div className="eyebrow full">Add evidence</div>
                <EvidenceDraftFields draft={evidenceDraft} setDraft={setEvidenceDraft} />
                <div className="field full form-actions"><button className="button" disabled={saving}>Attach evidence</button></div>
              </form>
            </div>
          ) : (
            <div className="card evidence-empty"><span>Select an assertion to review its evidence.</span></div>
          )}
        </aside>
      </div>
    </>
  );
}

function EvidenceFields({ evidence }: { evidence: Evidence }) {
  return (
    <>
      <label className="field full"><span>Title</span><input name="title" required defaultValue={evidence.title} /></label>
      <label className="field"><span>Source name</span><input name="source_name" required defaultValue={evidence.source_name} /></label>
      <label className="field"><span>Source URL</span><input name="source_url" type="url" defaultValue={evidence.source_url ?? ""} /></label>
      <label className="field"><span>Evidence type</span><select name="evidence_type" defaultValue={evidence.evidence_type}>{evidenceTypes.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="field"><span>Position</span><select name="position" defaultValue={evidence.position}>{positions.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="field"><span>Quality</span><select name="quality" defaultValue={evidence.quality}>{qualities.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="field"><span>Observed date</span><input name="observed_at" type="date" defaultValue={evidence.observed_at?.slice(0, 10) ?? ""} /></label>
      <label className="field full"><span>Notes</span><textarea name="notes" defaultValue={evidence.notes ?? ""} /></label>
    </>
  );
}

function EvidenceDraftFields({
  draft,
  setDraft
}: {
  draft: EvidencePayload;
  setDraft: (draft: EvidencePayload) => void;
}) {
  return (
    <>
      <label className="field full"><span>Title</span><input required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      <label className="field"><span>Source name</span><input required value={draft.source_name} onChange={(event) => setDraft({ ...draft, source_name: event.target.value })} /></label>
      <label className="field"><span>Source URL</span><input type="url" value={draft.source_url ?? ""} onChange={(event) => setDraft({ ...draft, source_url: event.target.value })} /></label>
      <label className="field"><span>Evidence type</span><select value={draft.evidence_type} onChange={(event) => setDraft({ ...draft, evidence_type: event.target.value as EvidenceType })}>{evidenceTypes.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="field"><span>Position</span><select value={draft.position} onChange={(event) => setDraft({ ...draft, position: event.target.value as EvidencePosition })}>{positions.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="field"><span>Quality</span><select value={draft.quality} onChange={(event) => setDraft({ ...draft, quality: event.target.value as EvidenceQuality })}>{qualities.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="field"><span>Observed date</span><input type="date" value={draft.observed_at ?? ""} onChange={(event) => setDraft({ ...draft, observed_at: event.target.value })} /></label>
      <label className="field full"><span>Notes</span><textarea value={draft.notes ?? ""} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
    </>
  );
}
