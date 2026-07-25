import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  getAssertionInbox,
  getAssertionSummary,
  getAssertions,
  getDecisionWorkspace
} from "@/lib/api";
import { getDecisionBoardAction } from "@/lib/decision-board";
import ThesisCard from "./thesis-card";

function percent(value: number | null) {
  return value === null ? "—" : `${value}%`;
}

export default async function DecisionPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();

  try {
    const [workspace, assertions, summary, suggestions] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getAssertions(decisionId),
      getAssertionSummary(decisionId),
      getAssertionInbox(decisionId)
    ]);
    const criticalAssertions = assertions.filter((item) => item.importance === "CRITICAL");
    const evidenceGaps = assertions.filter(
      (item) => item.evidence.length === 0 || item.status === "RESEARCHING"
    );
    const nextAction = getDecisionBoardAction(summary, assertions, workspace);

    return (
      <>
        <div className="decision-head">
          <div>
            <Link className="subtle" href="/">← All decisions</Link>
            <h1>{workspace.decision.title}</h1>
            <div className="subtle">
              {workspace.decision.code} · {workspace.decision.target_market}
            </div>
            <p className="board-question">{workspace.decision.question}</p>
          </div>
          <span className="badge">{workspace.decision.status}</span>
        </div>

        <nav className="module-tabs" aria-label="Decision Board modules">
          <Link className="module-tab active" href={`/decisions/${id}`}>Overview</Link>
          <Link className="module-tab" href={`/decisions/${id}/market`}>Market</Link>
          <span className="module-tab disabled" aria-disabled="true">Areas</span>
          <span className="module-tab disabled" aria-disabled="true">Sites</span>
          <span className="module-tab disabled" aria-disabled="true">Financial</span>
          <Link className="module-tab" href={`/decisions/${id}/assertions`}>Assertions</Link>
          <span className="module-tab disabled" aria-disabled="true">Decision</span>
        </nav>

        <ThesisCard decisionId={decisionId} initialThesis={workspace.thesis} />

        <section className="board-metrics" aria-label="Decision metrics">
          <div className="card">
            <div className="metric-label">Overall Decision Confidence</div>
            <div className="metric-value">{workspace.decision.confidence}%</div>
            <p className="subtle">Existing stored decision metric.</p>
          </div>
          <div className="card evidence-confidence-card">
            <div className="metric-label">Evidence Confidence</div>
            <div className="metric-value">{percent(summary.weighted_evidence_confidence)}</div>
            <p className="subtle">Importance-weighted assertion confidence.</p>
          </div>
          <div className="card research-completeness-card">
            <div className="metric-label">Research Completeness</div>
            <div className="metric-value">{percent(summary.research_completeness)}</div>
            <p className="subtle">Completed active assertions only; confidence is not used.</p>
          </div>
          <div className="card">
            <div className="metric-label">Decision Readiness</div>
            <div className="metric-value">{workspace.decision.readiness}%</div>
            <p className="subtle">Existing stored readiness metric.</p>
          </div>
        </section>

        <div className="workflow">
          {workspace.workflow.map((stage) => (
            <div key={stage.code} className={`stage ${stage.state.toLowerCase()}`}>
              {stage.label}
            </div>
          ))}
        </div>

        <div className="board-grid">
          <section className="card">
            <div className="section-head">
              <div>
                <div className="eyebrow">Critical Assertions</div>
                <h2>Highest-burden questions</h2>
              </div>
              <Link className="text-button" href={`/decisions/${id}/assertions`}>View all</Link>
            </div>
            {!criticalAssertions.length ? (
              <p className="evidence-empty-inline">No active critical assertions have been recorded.</p>
            ) : criticalAssertions.map((assertion) => (
              <Link className="board-assertion" href={`/decisions/${id}/assertions`} key={assertion.id}>
                <strong>{assertion.statement}</strong>
                <div className="assertion-meta">
                  <span className="badge">{assertion.status}</span>
                  <span>{assertion.confidence}% confidence</span>
                  <span>{assertion.evidence.length} evidence</span>
                  <span>{assertion.burden_of_proof} burden</span>
                  <span className={`origin-badge origin-${assertion.origin.toLowerCase()}`}>{assertion.origin}</span>
                </div>
              </Link>
            ))}
          </section>

          <section className="card">
            <div className="eyebrow">Outstanding Evidence Gaps</div>
            <h2>Research still required</h2>
            {!evidenceGaps.length ? (
              <p className="evidence-empty-inline">No outstanding assertion evidence gaps.</p>
            ) : evidenceGaps.slice(0, 5).map((assertion) => (
              <Link className="gap-item" href={`/decisions/${id}/assertions`} key={assertion.id}>
                <strong>{assertion.statement}</strong>
                <span>{assertion.evidence.length === 0 ? "No evidence attached" : "Researching"}</span>
              </Link>
            ))}
          </section>

          <section className="card blip-suggestions-card">
            <div className="section-head">
              <div>
                <div className="eyebrow">BLIP Suggestions</div>
                <h2>{summary.proposed_blip_suggestions} awaiting review</h2>
              </div>
              <span className="origin-badge origin-blip">BLIP</span>
            </div>
            {!suggestions.length ? (
              <p className="evidence-empty-inline">No new BLIP suggestions are waiting for review.</p>
            ) : (
              <div className="suggestion-previews">
                {suggestions.slice(0, 3).map((assertion) => (
                  <p key={assertion.id}>{assertion.statement}</p>
                ))}
              </div>
            )}
            <Link className="button button-blue" href={`/decisions/${id}/assertions/inbox`}>
              Review Suggestions
            </Link>
          </section>

          <section className="card action-card">
            <div className="eyebrow">Next Best Action</div>
            <div className="action-title">{nextAction.title}</div>
            <p className="subtle">{nextAction.explanation}</p>
            {nextAction.href && <Link className="button" href={nextAction.href}>Continue</Link>}
          </section>
        </div>
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <section className="card workspace-error" role="alert">
        <div className="eyebrow">Decision Board unavailable</div>
        <h1>We couldn&apos;t load this decision.</h1>
        <p className="subtle">{error instanceof Error ? error.message : "Please try again."}</p>
        <Link className="button" href="/">Return to dashboard</Link>
      </section>
    );
  }
}
