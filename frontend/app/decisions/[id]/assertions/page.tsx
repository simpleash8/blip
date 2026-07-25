import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  getAssertionSummary,
  getAssertions,
  getDecisionWorkspace
} from "@/lib/api";
import AssertionEditor from "../evidence/evidence-editor";
import DecisionNavigation from "@/components/decision-navigation";
import { ErrorState, PageHeader } from "@/components/ui";

export default async function AssertionsPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();

  try {
    const [workspace, assertions, summary] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getAssertions(decisionId),
      getAssertionSummary(decisionId)
    ]);

    return (
      <>
        <PageHeader eyebrow="What must be proven?" title="Assertions" subtitle={`${workspace.decision.title} · Evidence, judgement and research health sit beneath each assertion.`} backHref={`/decisions/${id}`} backLabel="Decision Board" primaryAction={<Link className="button button-primary" href={`/decisions/${id}/assertions/inbox`}>
            BLIP Suggestions
            {summary.proposed_blip_suggestions > 0 && (
              <span className="button-count">{summary.proposed_blip_suggestions}</span>
            )}
          </Link>} />
        <DecisionNavigation decisionId={decisionId} current="assertions" />

        <AssertionEditor
          decisionId={decisionId}
          initialAssertions={assertions}
          initialSummary={summary}
        />
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <ErrorState title="We couldn’t load assertions." message={error instanceof Error ? error.message : "Please try again shortly."} backHref={`/decisions/${id}`} backLabel="Return to Decision Board" />
    );
  }
}
