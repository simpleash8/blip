import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  getAssertionInbox,
  getAssertionSummary,
  getAssertions,
  getDecisionWorkspace,
  getDecisionFramework,
  getFrameworkProgress
} from "@/lib/api";
import { getDecisionBoardAction } from "@/lib/decision-board";
import ThesisCard from "./thesis-card";
import DecisionNavigation from "@/components/decision-navigation";
import {
  AssertionCard, DomainProgressCard, EmptyState, ErrorState, MetricCard,
  PageHeader, SectionHeader, StatusBadge
} from "@/components/ui";

export default async function DecisionPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();

  try {
    const [workspace, assertions, summary, suggestions, appliedFramework, frameworkProgress] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getAssertions(decisionId),
      getAssertionSummary(decisionId),
      getAssertionInbox(decisionId),
      getDecisionFramework(decisionId),
      getFrameworkProgress(decisionId)
    ]);
    const criticalAssertions = assertions.filter((item) => item.importance === "CRITICAL");
    const evidenceGaps = assertions.filter(
      (item) => item.evidence.length === 0 || item.status === "RESEARCHING"
    );
    const nextAction = getDecisionBoardAction(summary, assertions, workspace, frameworkProgress);
    const weakestDomain = frameworkProgress.progress_by_domain
      .filter((item) => item.total_active > 0)
      .sort((a, b) => (a.percentage ?? 0) - (b.percentage ?? 0))[0];

    return (
      <>
        <PageHeader eyebrow={`${workspace.decision.code} · ${workspace.decision.target_market}`} title={workspace.decision.title} subtitle={<><strong className="decision-question-label">Decision question</strong><span className="board-question">{workspace.decision.question}</span></>} backHref="/" backLabel="All decisions" status={<StatusBadge value={workspace.decision.status} />} />
        <DecisionNavigation decisionId={decisionId} current="overview" />

        <ThesisCard decisionId={decisionId} initialThesis={workspace.thesis} />

        <section className="board-metrics" aria-label="Decision metrics">
          <MetricCard label="Overall Decision Confidence" value={`${workspace.decision.confidence}%`} progress={workspace.decision.confidence} description="The decision’s existing overall confidence measure." />
          <MetricCard label="Evidence Confidence" value={summary.weighted_evidence_confidence === null ? null : `${summary.weighted_evidence_confidence}%`} description="Importance-weighted confidence across active assertions." explanation="Importance-weighted average of active assertion confidence values." semantic="positive" />
          <MetricCard label="Research Completeness" value={summary.research_completeness === null ? null : `${summary.research_completeness}%`} progress={summary.research_completeness} description="Active assertions that have reached a completed research state." explanation="Completed active assertions divided by all active assertions, excluding proposed, rejected, Not Applicable and archived assertions." semantic="warning" />
          <MetricCard label="Decision Readiness" value={`${workspace.decision.readiness}%`} progress={workspace.decision.readiness} description="The existing measure of whether the decision is ready to progress." />
        </section>

        <section aria-label="Decision workflow"><SectionHeader label="Decision workflow" title="Current stage and path to outcome" description="Stage completion reflects the decision’s stored current stage." /><div className="workflow">
          {workspace.workflow.map((stage) => (
            <div key={stage.code} className={`stage ${stage.state.toLowerCase()}`}>
              <span className="stage-marker" aria-hidden="true">{stage.state === "COMPLETE" ? "✓" : stage.state === "CURRENT" ? "●" : "○"}</span>{stage.label}<small>{stage.state.toLowerCase()}</small>
            </div>
          ))}
        </div></section>

        <section className="card decision-framework-card board-framework-section">
          {!appliedFramework ? (
            <EmptyState compact title="No decision framework has been applied." explanation="Apply a framework to define the minimum research standard for this decision." primaryAction={<Link className="button button-primary" href={`/decisions/${id}/framework`}>Choose Framework</Link>} />
          ) : (
            <>
              <div className="section-head">
                <div><div className="eyebrow">Decision Framework</div><h2>{appliedFramework.framework.name}</h2><p className="subtle">Version {appliedFramework.framework_version} · {appliedFramework.status}</p></div>
                <Link className="button button-secondary" href={`/decisions/${id}/framework`}>Review Framework</Link>
              </div>
              <div className="framework-progress-summary">
                <div><strong>{frameworkProgress.framework_progress ?? "—"}%</strong><span>Framework Progress</span></div>
                <div><strong>{frameworkProgress.required_assertions_completed}/{frameworkProgress.required_assertions}</strong><span>Required complete</span></div>
                <div><strong>{weakestDomain?.name ?? "—"}</strong><span>Current weakest domain</span></div>
              </div>
              <div className="domain-progress-grid">{frameworkProgress.progress_by_domain.map((domain) => <DomainProgressCard key={domain.code} name={domain.name} value={domain.percentage} completed={domain.completed} total={domain.total_active} href={`/decisions/${id}/assertions#${domain.code.toLowerCase()}`} />)}</div>
            </>
          )}
        </section>

        <div className="board-grid">
          <section className="card">
            <div className="section-head">
              <div><div className="eyebrow">Critical Assertions</div><h2>Highest-impact matters to prove</h2></div>
              <Link className="text-button" href={`/decisions/${id}/assertions`}>View all</Link>
            </div>
            {!criticalAssertions.length ? (
              <EmptyState compact title="No active critical assertions." explanation="Critical matters will appear here when they are recorded." />
            ) : criticalAssertions.map((assertion) => (
              <AssertionCard compact assertion={assertion} href={`/decisions/${id}/assertions#assertion-${assertion.id}`} key={assertion.id} />
            ))}
          </section>

          <section className="card">
            <div className="eyebrow">Outstanding Evidence Gaps</div>
            <h2>Research still required</h2>
            {!evidenceGaps.length ? (
              <EmptyState compact title="No outstanding evidence gaps." explanation="All active assertions currently have evidence and are beyond Researching." />
            ) : evidenceGaps.slice(0, 5).map((assertion) => (
              <AssertionCard compact assertion={assertion} href={`/decisions/${id}/assertions#assertion-${assertion.id}`} key={assertion.id} />
            ))}
          </section>

          <section className="card blip-suggestions-card">
            <div className="section-head">
              <div>
                <div className="eyebrow">BLIP Suggestions</div>
                <h2>Suggested matters to investigate</h2>
              </div>
              <span className="origin-badge origin-blip">BLIP</span>
            </div>
            {!suggestions.length ? (
              <EmptyState compact title="No new BLIP suggestions." explanation="No provisional suggestions are waiting for review." />
            ) : (
              <div className="suggestion-previews">
                <p>BLIP has identified {summary.proposed_blip_suggestions} additional assertion{summary.proposed_blip_suggestions === 1 ? "" : "s"} that may materially influence this decision.</p>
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
      <ErrorState title="We couldn’t load this decision." message={error instanceof Error ? error.message : "Please try again."} backHref="/" backLabel="Return to dashboard" />
    );
  }
}
