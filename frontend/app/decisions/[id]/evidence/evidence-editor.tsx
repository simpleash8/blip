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
import ConfirmationDialog from "@/components/confirmation-dialog";
import { AssertionCard, EmptyState, InlineAlert, MetricCard, SectionHeader, StatusBadge } from "@/components/ui";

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
  const [success, setSuccess] = useState("");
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
  const confirmingEvidence = selectedAssertion?.evidence.find(
    (item) => item.id === confirmingEvidenceId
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
    setSuccess("");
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
      setSuccess("Assertion changes saved.");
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
      setSuccess("Assertion deleted.");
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
      setSuccess("Evidence attached.");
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
      setSuccess("Evidence changes saved.");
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
      setSuccess("Evidence deleted.");
    });
  }

  return (
    <>
      <section className="evidence-summary-grid" aria-label="Assertion summary">
        <MetricCard label="Research Completeness" value={summary.research_completeness === null ? null : `${summary.research_completeness}%`} progress={summary.research_completeness} semantic="warning" description="Active assertions in a completed research state." explanation="Completed active assertions divided by all active assertions, excluding proposed, rejected, Not Applicable and archived assertions." />
        <MetricCard label="Evidence Confidence" value={summary.weighted_evidence_confidence === null ? null : `${summary.weighted_evidence_confidence}%`} semantic="positive" description="Importance-weighted confidence across active assertions." explanation="Importance-weighted average of active assertion confidence values." />
        <MetricCard label="Active Assertions" value={summary.total_active_assertions} description="All active matters currently being tested." />
        <MetricCard label="Assertions Needing Evidence" value={summary.assertions_needing_evidence} semantic="warning" description="Active assertions with no evidence or still in Researching." />
        <MetricCard label="Disputed Assertions" value={summary.disputed_assertions} semantic="contradiction" description="Assertions whose research judgement is disputed." />
        <MetricCard label="Assertions With Evidence" value={summary.assertions_with_evidence} semantic="positive" description="Active assertions with at least one evidence item." />
      </section>

      <ErrorMessage message={error} />
      {success && <InlineAlert type="success">{success}</InlineAlert>}

      <div className="evidence-layout">
        <section>
          <SectionHeader label="Research structure" title="Decision assertions" description="Select an assertion to review its judgement and evidence." action={<button className="button button-secondary" type="button" onClick={() => setShowAssertionForm(!showAssertionForm)}>
              {showAssertionForm ? "Cancel" : "Add assertion"}
            </button>} />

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
            <EmptyState title="No active assertions have been recorded." explanation="Add an assertion or review BLIP suggestions to begin testing the thesis." />
          ) : (
            <div className="assertion-list">
              {assertions.map((assertion) => <AssertionCard key={assertion.id} assertion={assertion} selected={assertion.id === selectedAssertionId} onSelect={() => { setSelectedAssertionId(assertion.id); setSelectedEvidenceId(null); }} />)}
            </div>
          )}
        </section>

        <aside>
          {selectedAssertion ? (
            <div className="stack">
              <section className="card assertion-detail">
                <div className="eyebrow">Assertion detail</div>
                <h2>{selectedAssertion.statement}</h2>
                <div className="assertion-badges"><StatusBadge value={selectedAssertion.status} /><StatusBadge value={selectedAssertion.origin} kind="origin" /><StatusBadge value={selectedAssertion.importance} kind="importance" /><StatusBadge value={selectedAssertion.burden_of_proof} kind="burden" /></div>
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
                    <small>Current judgement based on available evidence.</small>
                  </label>
                  <label className="field">
                    <span>Importance</span>
                    <select name="importance" defaultValue={selectedAssertion.importance}>
                      {importances.map((value) => <option key={value}>{value}</option>)}
                    </select>
                    <small>How much this assertion matters to the decision.</small>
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
                    <small>How much evidence is required before it should be accepted.</small>
                  </label>
                  <div className="form-actions">
                    <button className="button button-primary" disabled={saving}>Save Assertion</button>
                    {selectedAssertion.origin !== "FRAMEWORK" && (
                      <button className="text-button danger-text" type="button" onClick={() => setConfirmingAssertionDelete(true)}>Delete Assertion</button>
                    )}
                  </div>
                </form>
              </section>

              <section className="card">
                <div className="eyebrow">Attached evidence</div>
                {!selectedAssertion.evidence.length ? (
                  <EmptyState compact title="This assertion has not yet been tested with evidence." explanation="Add supporting, contradicting or neutral evidence to explain why the assertion deserves its current confidence." />
                ) : (
                  <div className="evidence-list">
                    {selectedAssertion.evidence.map((item) => (
                      <article key={item.id} className={`evidence-item position-${item.position.toLowerCase()}`}>
                        <div className="assertion-card-head"><StatusBadge value={item.position} kind="position" /><StatusBadge value={item.quality} kind="quality" /></div>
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
                          <button className="text-button danger-text" type="button" onClick={() => setConfirmingEvidenceId(item.id)}>Delete</button>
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
      <ConfirmationDialog
        open={confirmingAssertionDelete}
        title="Delete this assertion?"
        description="The assertion and all attached evidence will be permanently removed. This action cannot be undone."
        confirmLabel="Delete Assertion"
        destructive
        busy={saving}
        onCancel={() => setConfirmingAssertionDelete(false)}
        onConfirm={removeAssertion}
      />
      <ConfirmationDialog
        open={confirmingEvidence !== null}
        title="Delete this evidence?"
        description={`“${confirmingEvidence?.title ?? "This evidence"}” will be permanently removed from the assertion.`}
        confirmLabel="Delete Evidence"
        destructive
        busy={saving}
        onCancel={() => setConfirmingEvidenceId(null)}
        onConfirm={() => { if (confirmingEvidence) removeEvidence(confirmingEvidence); }}
      />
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
