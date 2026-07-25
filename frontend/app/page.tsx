import Link from "next/link";
import {
  getAssertionSummary, getAssertions, getDecisions, getDecisionWorkspace, getFrameworkProgress
} from "@/lib/api";
import { getDecisionBoardAction } from "@/lib/decision-board";
import {
  EmptyState, MetricCard, PageHeader, ProgressBar, SectionHeader, StatusBadge
} from "@/components/ui";

export default async function Dashboard() {
  const decisions = await getDecisions();
  const active = decisions.filter((item) => item.status === "ACTIVE");
  const details = await Promise.all(active.map(async (decision) => {
    const [workspace, assertions, summary, framework] = await Promise.all([
      getDecisionWorkspace(decision.id), getAssertions(decision.id),
      getAssertionSummary(decision.id), getFrameworkProgress(decision.id)
    ]);
    return { decision, summary, framework, action: getDecisionBoardAction(summary, assertions, workspace, framework) };
  }));
  const averageConfidence = active.length ? Math.round(active.reduce((sum, item) => sum + item.confidence, 0) / active.length) : 0;
  const averageReadiness = active.length ? Math.round(active.reduce((sum, item) => sum + item.readiness, 0) / active.length) : 0;

  return (
    <>
      <PageHeader
        eyebrow="What needs attention?"
        title="Decision portfolio"
        subtitle="A calm view of active capital decisions, unresolved research and the next responsible action."
        primaryAction={<Link className="button button-primary" href="/decisions/new">New Decision</Link>}
      />
      <section className="metrics" aria-label="Portfolio metrics">
        <MetricCard label="Active Decisions" value={active.length} description="Decisions currently under investigation." />
        <MetricCard label="Average Overall Confidence" value={`${averageConfidence}%`} progress={averageConfidence} semantic="primary" description="Average of each decision’s existing overall confidence measure." />
        <MetricCard label="Average Decision Readiness" value={`${averageReadiness}%`} progress={averageReadiness} semantic="warning" description="Average existing readiness across active decisions." />
        <MetricCard label="Ready for Review" value={active.filter((item) => item.readiness >= 70).length} description="Decisions currently at or above the existing review threshold." />
      </section>
      <section>
        <SectionHeader label="Active work" title="Decisions requiring attention" description="Research gaps remain visible alongside confidence and progress." />
        {!details.length ? (
          <EmptyState title="No active decisions." explanation="Create a decision to begin defining its thesis, methodology and evidence standard." primaryAction={<Link className="button button-primary" href="/decisions/new">New Decision</Link>} />
        ) : (
          <div className="decision-grid">
            {details.map(({ decision, summary, framework, action }) => (
              <article className="card decision-card-system" key={decision.id}>
                <div className="decision-card-top"><StatusBadge value={decision.status} /><StatusBadge value={decision.stage} /></div>
                <div><h2>{decision.title}</h2><p className="decision-market">{decision.target_market}</p></div>
                <p className="decision-question-card">{decision.question}</p>
                <div className="decision-card-metrics">
                  <ProgressBar value={decision.confidence} label="Overall Confidence" compact />
                  <ProgressBar value={summary.research_completeness} label="Research Completeness" semantic="warning" completed={summary.completed_assertions} total={summary.total_active_assertions} compact />
                  <ProgressBar value={framework.framework_progress} label={framework.framework_applied ? "Framework Progress" : "No framework applied"} semantic="framework" compact />
                </div>
                <div className="decision-next-action"><span>Next Best Action</span><strong>{action.title}</strong><p>{action.explanation}</p></div>
                <Link className="button button-secondary" href={`/decisions/${decision.id}`}>Open Decision</Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
