import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, getDecisionWorkspace, getEvidenceSummary } from "@/lib/api";

export default async function DecisionPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();

  let data;
  let evidenceSummary;
  try {
    [data, evidenceSummary] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getEvidenceSummary(decisionId)
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <section className="card workspace-error" role="alert">
        <div className="eyebrow">Decision workspace unavailable</div>
        <h1>We couldn&apos;t load this decision.</h1>
        <p className="subtle">
          {error instanceof Error ? error.message : "Please try again shortly."}
        </p>
        <Link className="button" href="/">Return to dashboard</Link>
      </section>
    );
  }

  return (
    <>
      <div className="decision-head">
        <div>
          <Link className="subtle" href="/">← All decisions</Link>
          <h1>{data.decision.title}</h1>
          <div className="subtle">
            {data.decision.code} · {data.decision.target_market}
          </div>
        </div>
        <span className="badge">{data.decision.status}</span>
      </div>

      <div className="module-tabs">
        <Link className="module-tab active" href={`/decisions/${id}`}>Overview</Link>
        <Link className="module-tab" href={`/decisions/${id}/evidence`}>Evidence</Link>
        <Link className="module-tab" href={`/decisions/${id}/market`}>Market</Link>
        <span className="module-tab disabled">Areas</span>
        <span className="module-tab disabled">Sites</span>
        <span className="module-tab disabled">Financial</span>
        <span className="module-tab disabled">Decision</span>
      </div>

      <div className="workflow">
        {data.workflow.map((stage) => (
          <div key={stage.code} className={`stage ${stage.state.toLowerCase()}`}>
            {stage.label}
          </div>
        ))}
      </div>

      <div className="command-grid">
        <div className="stack">
          <section className="card">
            <div className="eyebrow">Decision question</div>
            <div className="decision-question">{data.decision.question}</div>
          </section>
          <section className="card action-card">
            <div className="eyebrow">Next best action</div>
            {data.next_best_action ? (
              <>
                <div className="action-title">{data.next_best_action.title}</div>
                <div className="subtle">{data.next_best_action.explanation}</div>
              </>
            ) : <div className="subtle">No outstanding action.</div>}
          </section>
          <section className="card recommendation">
            <div className="eyebrow">Current recommendation</div>
            <div className="action-title">{data.recommendation}</div>
          </section>
          <section className="card workspace-evidence-card">
            <div className="eyebrow">Evidence Engine</div>
            <div className="evidence-card-heading">
              <div>
                <div className="metric-label">Evidence Confidence</div>
                <div className="metric-value">
                  {evidenceSummary.weighted_evidence_confidence === null
                    ? "—"
                    : `${evidenceSummary.weighted_evidence_confidence}%`}
                </div>
              </div>
              <div className="evidence-card-stats">
                <span><strong>{evidenceSummary.claims_needing_evidence}</strong> need evidence</span>
                <span><strong>{evidenceSummary.disputed_claims}</strong> disputed</span>
              </div>
            </div>
            <p className="subtle">Evidence Confidence is separate from Overall Decision Confidence.</p>
            <Link className="button evidence-review-button" href={`/decisions/${id}/evidence`}>
              Review Evidence
            </Link>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="metric-label">Confidence</div>
            <div className="score-large">{data.decision.confidence}%</div>
            <div className="progress"><div style={{ width: `${data.decision.confidence}%` }} /></div>
            <div className="subtle">{data.confidence_explanation}</div>
          </section>
          <section className="card">
            <div className="metric-label">Decision readiness</div>
            <div className="score-large">{data.decision.readiness}%</div>
            <div className="progress"><div style={{ width: `${data.decision.readiness}%` }} /></div>
            <div className="subtle">{data.readiness_explanation}</div>
          </section>
          <section className="card">
            <div className="eyebrow">Decision blockers</div>
            {data.blockers.map((blocker) => (
              <div className="blocker" key={blocker.id}>
                <div className="blocker-title">{blocker.title}</div>
                <div className={`severity ${blocker.severity}`}>{blocker.severity}</div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
