import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  DecisionWorkspace,
  getDecisionWorkspace
} from "@/lib/api";

const STAGE_ACTION_FALLBACKS: Record<string, string> = {
  OPPORTUNITY: "Complete opportunity intake.",
  MARKET: "Complete priority market research.",
  AREA: "Compare candidate areas using consistent evidence.",
  SITE: "Complete the shortlisted site comparison.",
  FINANCIAL: "Build downside, base and upside financial scenarios.",
  DECISION: "Review blockers and prepare the decision recommendation."
};

function LoadError({ message }: { message: string }) {
  return (
    <section className="card workspace-error" role="alert">
      <div className="eyebrow">Decision workspace unavailable</div>
      <h1>We couldn&apos;t load this decision.</h1>
      <p className="subtle">{message}</p>
      <Link className="button" href="/">Return to dashboard</Link>
    </section>
  );
}

function Workspace({ data, id }: { data: DecisionWorkspace; id: string }) {
  const currentStage =
    data.workflow.find((stage) => stage.state === "CURRENT")?.label
    ?? data.decision.stage;
  const fallbackAction = STAGE_ACTION_FALLBACKS[data.decision.stage]
    ?? "Review the available evidence and confirm the next step.";
  const marketAvailable = data.decision.stage === "MARKET";

  return (
    <>
      <div className="decision-head">
        <div className="decision-heading-copy">
          <Link className="subtle" href="/">← All decisions</Link>
          <div className="decision-title-row">
            <h1>{data.decision.title}</h1>
            <span className="badge">{data.decision.status}</span>
          </div>
          <div className="decision-meta">
            <span>{data.decision.code}</span>
            <span>{data.decision.target_market}</span>
          </div>
          <p className="decision-question">{data.decision.question}</p>
        </div>
      </div>

      <nav className="module-tabs" aria-label="Decision workspace modules">
        <Link className="module-tab active" href={`/decisions/${id}`}>Overview</Link>
        <Link className="module-tab" href={`/decisions/${id}/market`}>Market</Link>
        <span className="module-tab disabled" aria-disabled="true">Areas</span>
        <span className="module-tab disabled" aria-disabled="true">Sites</span>
        <span className="module-tab disabled" aria-disabled="true">Financial</span>
        <span className="module-tab disabled" aria-disabled="true">Decision</span>
      </nav>

      <div className="workflow" aria-label="Decision workflow">
        {data.workflow.map((stage) => (
          <div key={stage.code} className={`stage ${stage.state.toLowerCase()}`}>
            <span className="stage-marker" aria-hidden="true" />
            <span>{stage.label}</span>
          </div>
        ))}
      </div>

      <div className="workspace-summary-grid">
        <section className="card summary-card">
          <div className="metric-label">Confidence</div>
          <div className="summary-value">{data.decision.confidence}%</div>
          <div className="progress"><div style={{ width: `${data.decision.confidence}%` }} /></div>
        </section>
        <section className="card summary-card">
          <div className="metric-label">Decision readiness</div>
          <div className="summary-value">{data.decision.readiness}%</div>
          <div className="progress"><div style={{ width: `${data.decision.readiness}%` }} /></div>
        </section>
        <section className="card summary-card">
          <div className="metric-label">Current stage</div>
          <div className="summary-value summary-value-text">{currentStage}</div>
          <div className="subtle">The highlighted step in the workflow.</div>
        </section>
        <section className="card summary-card">
          <div className="metric-label">Current recommendation</div>
          <div className="summary-recommendation">{data.recommendation}</div>
        </section>
      </div>

      <div className="command-grid">
        <div className="stack">
          <section className="card action-card">
            <div className="eyebrow">Next best action</div>
            {data.next_best_action ? (
              <>
                <div className="action-title">{data.next_best_action.title}</div>
                <div className="subtle">{data.next_best_action.explanation}</div>
              </>
            ) : (
              <>
                <div className="action-title">{fallbackAction}</div>
                <div className="subtle">
                  Temporary stage-based guidance until an action is recorded.
                </div>
              </>
            )}
            <div className="continue-row">
              {marketAvailable ? (
                <Link className="button button-blue" href={`/decisions/${id}/market`}>
                  Continue to Market Intelligence
                </Link>
              ) : (
                <>
                  <button className="button button-disabled" type="button" disabled>
                    Continue
                  </button>
                  <span className="subtle">
                    {currentStage} Intelligence is not available yet. Continue working from this overview.
                  </span>
                </>
              )}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="eyebrow">Decision blockers</div>
            {data.blockers.length ? (
              data.blockers.map((blocker) => (
                <div className="blocker" key={blocker.id}>
                  <div className="blocker-title">{blocker.title}</div>
                  <div className={`severity ${blocker.severity}`}>{blocker.severity}</div>
                </div>
              ))
            ) : (
              <p className="empty-state">No active decision blockers have been recorded.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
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
    const data = await getDecisionWorkspace(decisionId);
    return <Workspace data={data} id={id} />;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();

    return (
      <LoadError
        message={
          error instanceof Error
            ? error.message
            : "The decision service did not return a readable response. Please try again."
        }
      />
    );
  }
}
