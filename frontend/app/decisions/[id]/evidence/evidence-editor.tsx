"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  Claim,
  ClaimCategory,
  ClaimStatus,
  Evidence,
  EvidencePayload,
  EvidencePosition,
  EvidenceQuality,
  EvidenceSummary,
  EvidenceType,
  Importance,
  addEvidence,
  createClaim,
  deleteClaim,
  deleteEvidence,
  getClaims,
  getEvidenceSummary,
  updateClaim,
  updateEvidence
} from "@/lib/api";

const categories: ClaimCategory[] = ["MARKET", "AREA", "SITE", "FINANCIAL", "RISK", "GENERAL"];
const importances: Importance[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const statuses: ClaimStatus[] = ["OPEN", "SUPPORTED", "DISPUTED", "NEEDS_EVIDENCE"];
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

export default function EvidenceEditor({
  decisionId,
  initialClaims,
  initialSummary
}: {
  decisionId: number;
  initialClaims: Claim[];
  initialSummary: EvidenceSummary;
}) {
  const [claims, setClaims] = useState(initialClaims);
  const [summary, setSummary] = useState(initialSummary);
  const [selectedClaimId, setSelectedClaimId] = useState<number | null>(
    initialClaims[0]?.id ?? null
  );
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showClaimForm, setShowClaimForm] = useState(initialClaims.length === 0);
  const [claimDraft, setClaimDraft] = useState({
    statement: "",
    category: "GENERAL" as ClaimCategory,
    confidence: 50,
    importance: "MEDIUM" as Importance
  });
  const [evidenceDraft, setEvidenceDraft] = useState<EvidencePayload>(emptyEvidence);

  const selectedClaim = useMemo(
    () => claims.find((claim) => claim.id === selectedClaimId) ?? null,
    [claims, selectedClaimId]
  );
  const selectedEvidence = selectedClaim?.evidence.find(
    (item) => item.id === selectedEvidenceId
  ) ?? null;

  async function refresh(preferredClaimId?: number | null) {
    const [nextClaims, nextSummary] = await Promise.all([
      getClaims(decisionId),
      getEvidenceSummary(decisionId)
    ]);
    setClaims(nextClaims);
    setSummary(nextSummary);
    if (preferredClaimId !== undefined) {
      setSelectedClaimId(preferredClaimId);
    } else if (selectedClaimId && !nextClaims.some((claim) => claim.id === selectedClaimId)) {
      setSelectedClaimId(nextClaims[0]?.id ?? null);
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

  function submitClaim(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      const claim = await createClaim(decisionId, claimDraft);
      await refresh(claim.id);
      setClaimDraft({ statement: "", category: "GENERAL", confidence: 50, importance: "MEDIUM" });
      setShowClaimForm(false);
    });
  }

  function saveClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedClaim) return;
    const form = new FormData(event.currentTarget);
    run(async () => {
      await updateClaim(selectedClaim.id, {
        confidence: Number(form.get("confidence")),
        importance: form.get("importance") as Importance,
        status: form.get("status") as ClaimStatus
      });
      await refresh(selectedClaim.id);
    });
  }

  function removeClaim() {
    if (!selectedClaim || !window.confirm("Delete this claim and all of its evidence?")) return;
    run(async () => {
      await deleteClaim(selectedClaim.id);
      await refresh(null);
      setSelectedEvidenceId(null);
    });
  }

  function submitEvidence(event: FormEvent) {
    event.preventDefault();
    if (!selectedClaim) return;
    run(async () => {
      await addEvidence(selectedClaim.id, {
        ...evidenceDraft,
        source_url: evidenceDraft.source_url || null,
        notes: evidenceDraft.notes || null,
        observed_at: evidenceDraft.observed_at
          ? `${evidenceDraft.observed_at}T00:00:00`
          : null
      });
      await refresh(selectedClaim.id);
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
      await refresh(selectedClaim?.id);
      setSelectedEvidenceId(null);
    });
  }

  function removeEvidence(item: Evidence) {
    if (!window.confirm(`Delete evidence “${item.title}”?`)) return;
    run(async () => {
      await deleteEvidence(item.id);
      await refresh(selectedClaim?.id);
      setSelectedEvidenceId(null);
    });
  }

  return (
    <>
      <section className="evidence-summary-grid" aria-label="Evidence summary">
        <div className="card evidence-confidence-card">
          <div className="metric-label">Evidence Confidence</div>
          <div className="metric-value">
            {summary.weighted_evidence_confidence === null
              ? "—"
              : `${summary.weighted_evidence_confidence}%`}
          </div>
          <div className="subtle">Importance-weighted claim confidence, separate from Overall Decision Confidence.</div>
        </div>
        <div className="card"><div className="metric-label">Total Claims</div><div className="metric-value">{summary.total_claims}</div></div>
        <div className="card"><div className="metric-label">Claims With Evidence</div><div className="metric-value">{summary.claims_with_evidence}</div></div>
        <div className="card"><div className="metric-label">Claims Needing Evidence</div><div className="metric-value">{summary.claims_needing_evidence}</div></div>
        <div className="card"><div className="metric-label">Disputed Claims</div><div className="metric-value">{summary.disputed_claims}</div></div>
      </section>

      <ErrorMessage message={error} />

      <div className="evidence-layout">
        <section>
          <div className="section-head">
            <div>
              <div className="eyebrow">Claims</div>
              <h2>Decision claims</h2>
            </div>
            <button className="button" type="button" onClick={() => setShowClaimForm(!showClaimForm)}>
              {showClaimForm ? "Cancel" : "Add claim"}
            </button>
          </div>

          {showClaimForm && (
            <form className="card evidence-form" onSubmit={submitClaim}>
              <label className="field full">
                <span>Claim statement</span>
                <textarea
                  required
                  value={claimDraft.statement}
                  onChange={(event) => setClaimDraft({ ...claimDraft, statement: event.target.value })}
                  placeholder="State a specific, testable claim."
                />
              </label>
              <label className="field">
                <span>Category</span>
                <select value={claimDraft.category} onChange={(event) => setClaimDraft({ ...claimDraft, category: event.target.value as ClaimCategory })}>
                  {categories.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Confidence (0–100)</span>
                <input type="number" min="0" max="100" required value={claimDraft.confidence} onChange={(event) => setClaimDraft({ ...claimDraft, confidence: Number(event.target.value) })} />
              </label>
              <label className="field">
                <span>Importance</span>
                <select value={claimDraft.importance} onChange={(event) => setClaimDraft({ ...claimDraft, importance: event.target.value as Importance })}>
                  {importances.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <div className="field form-actions"><button className="button" disabled={saving}>Create claim</button></div>
            </form>
          )}

          {!claims.length ? (
            <div className="card evidence-empty">
              <strong>No claims have been recorded for this decision.</strong>
              <span>Add the first claim to begin building an evidence-backed decision.</span>
            </div>
          ) : (
            <div className="claim-list">
              {claims.map((claim) => {
                const supports = claim.evidence.filter((item) => item.position === "SUPPORTS").length;
                const contradicts = claim.evidence.filter((item) => item.position === "CONTRADICTS").length;
                return (
                  <button
                    type="button"
                    key={claim.id}
                    className={`card claim-card ${claim.id === selectedClaimId ? "selected" : ""}`}
                    onClick={() => { setSelectedClaimId(claim.id); setSelectedEvidenceId(null); }}
                  >
                    <div className="claim-card-head">
                      <span className="badge">{formatLabel(claim.status)}</span>
                      <span className="claim-confidence">{claim.confidence}% confidence</span>
                    </div>
                    <strong>{claim.statement}</strong>
                    <div className="claim-meta">
                      <span>{formatLabel(claim.category)}</span>
                      <span>{formatLabel(claim.importance)} importance</span>
                      <span>{claim.evidence.length} evidence</span>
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
          {selectedClaim ? (
            <div className="stack">
              <section className="card claim-detail">
                <div className="eyebrow">Claim detail</div>
                <h2>{selectedClaim.statement}</h2>
                <div className="claim-meta">
                  <span>{formatLabel(selectedClaim.category)}</span>
                  <span>{formatLabel(selectedClaim.status)}</span>
                </div>
                <form className="claim-edit-grid" onSubmit={saveClaim}>
                  <label className="field">
                    <span>Confidence</span>
                    <input name="confidence" type="number" min="0" max="100" defaultValue={selectedClaim.confidence} required />
                  </label>
                  <label className="field">
                    <span>Importance</span>
                    <select name="importance" defaultValue={selectedClaim.importance}>
                      {importances.map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Status</span>
                    <select name="status" defaultValue={selectedClaim.status}>
                      {statuses.map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                  <div className="form-actions">
                    <button className="button" disabled={saving}>Save claim</button>
                    <button className="text-button danger-text" type="button" onClick={removeClaim}>Delete</button>
                  </div>
                </form>
              </section>

              <section className="card">
                <div className="eyebrow">Attached evidence</div>
                {!selectedClaim.evidence.length ? (
                  <p className="evidence-empty-inline">This claim has not yet been supported by evidence.</p>
                ) : (
                  <div className="evidence-list">
                    {selectedClaim.evidence.map((item) => (
                      <article key={item.id} className={`evidence-item position-${item.position.toLowerCase()}`}>
                        <div className="claim-card-head">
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
                          <button className="text-button danger-text" type="button" onClick={() => removeEvidence(item)}>Delete</button>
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
            <div className="card evidence-empty"><span>Select a claim to review its evidence.</span></div>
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
