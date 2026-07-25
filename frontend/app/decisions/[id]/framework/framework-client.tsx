"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Applicability,
  Assertion,
  DecisionFramework,
  Framework,
  FrameworkProgress,
  applyFramework,
  updateApplicability
} from "@/lib/api";

export default function FrameworkClient({
  decisionId,
  available,
  application,
  progress,
  assertions
}: {
  decisionId: number;
  available: Framework[];
  application: DecisionFramework | null;
  progress: FrameworkProgress;
  assertions: Assertion[];
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reasonFor, setReasonFor] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const candidate = available[0];

  async function apply() {
    if (!candidate) return;
    setBusy(true);
    setError("");
    try {
      await applyFramework(decisionId, candidate.id, true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Framework application failed.");
    } finally {
      setBusy(false);
    }
  }

  async function change(assertion: Assertion, applicability: Applicability) {
    if (applicability === "NOT_APPLICABLE" && assertion.framework_required && reasonFor !== assertion.id) {
      setReasonFor(assertion.id);
      setReason("");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await updateApplicability(
        assertion.id,
        applicability,
        applicability === "NOT_APPLICABLE" ? reason || null : null
      );
      setReasonFor(null);
      setReason("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Applicability could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  if (!application) {
    if (!candidate) return <section className="card"><p>No active frameworks are available.</p></section>;
    const domains = candidate.domain_count ?? 0;
    const assertionsCount = candidate.assertion_count ?? 0;
    return (
      <section className="card framework-apply-card">
        <div className="eyebrow">Available framework</div>
        <h2>{candidate.name}</h2>
        <p>{candidate.description}</p>
        <div className="framework-facts">
          <span><strong>{domains}</strong> research domains</span>
          <span><strong>{assertionsCount}</strong> framework assertions</span>
          <span>Thesis template offered only when no thesis exists</span>
        </div>
        {!confirming ? (
          <button className="button button-blue" onClick={() => setConfirming(true)}>Apply Framework</button>
        ) : (
          <div className="apply-confirmation">
            <h3>This will add</h3>
            <ul>
              <li>{domains} research domains</li>
              <li>{assertionsCount} framework assertions</li>
              <li>A thesis template if no thesis exists</li>
            </ul>
            <h3>It will not</h3>
            <ul>
              <li>Add evidence or mark assertions supported</li>
              <li>Overwrite an existing thesis</li>
              <li>Remove User or BLIP assertions</li>
            </ul>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <button className="button button-blue" disabled={busy} onClick={apply}>{busy ? "Applying…" : "Confirm Apply"}</button>
              <button className="text-button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    );
  }

  const groups = application.framework.domains.map((domain) => ({
    domain,
    assertions: assertions.filter((item) => item.framework_domain === domain.name)
  }));
  return (
    <>
      <section className="card">
        <div className="section-head">
          <div><div className="eyebrow">Applied framework</div><h2>{application.framework.name}</h2></div>
          <span className="badge">v{application.framework_version} · {application.status}</span>
        </div>
        <div className="framework-progress-summary">
          <div><strong>{progress.framework_progress ?? "—"}%</strong><span>Framework Progress</span></div>
          <div><strong>{progress.required_assertions_completed}/{progress.required_assertions}</strong><span>Required complete</span></div>
          <div><strong>{progress.assertions_without_evidence}</strong><span>Without evidence</span></div>
        </div>
        <div className="domain-progress-list">
          {progress.progress_by_domain.map((domain) => (
            <div key={domain.code}><span>{domain.name}</span><progress max="100" value={domain.percentage ?? 0} /><strong>{domain.percentage ?? "—"}%</strong></div>
          ))}
        </div>
      </section>
      {error && <p className="form-error" role="alert">{error}</p>}
      {groups.map(({ domain, assertions: domainAssertions }) => (
        <section className="card framework-domain-card" key={domain.id}>
          <div className="eyebrow">{domain.code}</div><h2>{domain.name}</h2>
          <div className="framework-instance-list">
            {domainAssertions.map((assertion) => (
              <article key={assertion.id} className={assertion.applicability !== "ACTIVE" ? "muted-instance" : ""}>
                <strong>{assertion.statement}</strong>
                <p className="subtle">{assertion.framework_rationale}</p>
                <div className="assertion-meta">
                  <span className="origin-badge origin-framework">Framework</span>
                  <span className="badge">{assertion.framework_required ? "Required" : "Optional"}</span>
                  <span>{assertion.importance} importance</span>
                  <span>{assertion.burden_of_proof} burden</span>
                  <span>{assertion.applicability.replace("_", " ")}</span>
                  <span>{assertion.status}</span>
                </div>
                {reasonFor === assertion.id && (
                  <div className="applicability-reason">
                    <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why is this required assertion not applicable?" />
                    <button className="button" disabled={!reason.trim() || busy} onClick={() => change(assertion, "NOT_APPLICABLE")}>Confirm</button>
                  </div>
                )}
                <div className="form-actions">
                  <button className="text-button" disabled={busy || assertion.applicability === "ACTIVE"} onClick={() => change(assertion, "ACTIVE")}>Active</button>
                  <button className="text-button" disabled={busy || assertion.applicability === "NOT_APPLICABLE"} onClick={() => change(assertion, "NOT_APPLICABLE")}>Not Applicable</button>
                  <button className="text-button" disabled={busy || assertion.applicability === "ARCHIVED"} onClick={() => change(assertion, "ARCHIVED")}>Archive</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
