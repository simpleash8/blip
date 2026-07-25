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
import ConfirmationDialog from "@/components/confirmation-dialog";
import { AssertionCard, DomainProgressCard, EmptyState, InlineAlert, MetricCard, SectionHeader, StatusBadge } from "@/components/ui";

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
    if (!candidate) return <EmptyState title="No active frameworks are available." explanation="Return to the Framework Library when a methodology becomes active." />;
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
        <SectionHeader label="Applied framework" title={application.framework.name} description={`Version ${application.framework_version} · ${application.status}`} action={<StatusBadge value={application.status} kind="framework" />} />
        <div className="framework-metric-grid">
          <MetricCard label="Framework Progress" value={progress.framework_progress === null ? null : `${progress.framework_progress}%`} progress={progress.framework_progress} semantic="framework" description="Completion of active assertions from this methodology." explanation="Completed active framework assertions divided by all active framework assertions." />
          <MetricCard label="Required Assertions" value={`${progress.required_assertions_completed}/${progress.required_assertions}`} description="Required active assertions that have reached a completed state." />
          <MetricCard label="Active Assertions" value={progress.active_framework_assertions} description="Framework assertions currently included in research." />
          <MetricCard label="Without Evidence" value={progress.assertions_without_evidence} semantic="warning" description="Active framework assertions that have not yet been tested with evidence." />
          <MetricCard label="Applicability Exclusions" value={progress.not_applicable_assertions + progress.archived_assertions} description={`${progress.not_applicable_assertions} Not Applicable · ${progress.archived_assertions} Archived`} />
        </div>
        <SectionHeader label="Progress by domain" title="Methodology coverage" description="Each domain remains visible so gaps are not hidden by overall progress." />
        <div className="domain-progress-grid">{progress.progress_by_domain.map((domain) => {
          const attention = assertions.find((item) => item.framework_domain === domain.name && item.applicability === "ACTIVE" && item.evidence.length === 0);
          return <DomainProgressCard key={domain.code} name={domain.name} value={domain.percentage} completed={domain.completed} total={domain.total_active} attention={attention?.statement} href={`/decisions/${decisionId}/assertions#${domain.code.toLowerCase()}`} />;
        })}</div>
      </section>
      {error && <InlineAlert type="error">{error}</InlineAlert>}
      {groups.map(({ domain, assertions: domainAssertions }) => (
        <section className="card framework-domain-card" key={domain.id}>
          <div className="eyebrow">{domain.code}</div><h2>{domain.name}</h2>
          <div className="framework-instance-list">
            {domainAssertions.map((assertion) => (
              <article key={assertion.id} className={assertion.applicability !== "ACTIVE" ? "muted-instance" : ""}>
                <AssertionCard compact assertion={assertion} href={`/decisions/${decisionId}/assertions#assertion-${assertion.id}`} />
                <p className="subtle">{assertion.framework_rationale}</p>
                <div className="assertion-meta">
                  <span className="origin-badge origin-framework">Framework</span>
                  <span className="badge">{assertion.framework_required ? "Required" : "Optional"}</span>
                  <span>{assertion.importance} importance</span>
                  <span>{assertion.burden_of_proof} burden</span>
                  <span>{assertion.applicability.replace("_", " ")}</span>
                  <span>{assertion.status}</span>
                </div>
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
      <ConfirmationDialog
        open={reasonFor !== null}
        title="Mark required assertion Not Applicable?"
        description="This removes the assertion from active Framework Progress and Research Completeness. Record why it does not apply to this decision."
        confirmLabel="Mark Not Applicable"
        busy={busy}
        confirmDisabled={!reason.trim()}
        onCancel={() => { setReasonFor(null); setReason(""); }}
        onConfirm={() => {
          const target = assertions.find((item) => item.id === reasonFor);
          if (target) change(target, "NOT_APPLICABLE");
        }}
      >
        <label className="field"><span>Reason</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} required /></label>
      </ConfirmationDialog>
    </>
  );
}
