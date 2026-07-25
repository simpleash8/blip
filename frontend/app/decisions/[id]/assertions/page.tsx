import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  getAssertionSummary,
  getAssertions,
  getDecisionWorkspace
} from "@/lib/api";
import AssertionEditor from "../evidence/evidence-editor";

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
        <div className="decision-head">
          <div>
            <Link className="subtle" href={`/decisions/${id}`}>← Decision Board</Link>
            <h1>Assertions</h1>
            <div className="subtle">
              {workspace.decision.title} · Evidence sits beneath each assertion.
            </div>
          </div>
          <Link className="button button-blue" href={`/decisions/${id}/assertions/inbox`}>
            BLIP Suggestions
            {summary.proposed_blip_suggestions > 0 && (
              <span className="button-count">{summary.proposed_blip_suggestions}</span>
            )}
          </Link>
        </div>

        <nav className="module-tabs" aria-label="Decision workspace modules">
          <Link className="module-tab" href={`/decisions/${id}`}>Overview</Link>
          <Link className="module-tab" href={`/decisions/${id}/framework`}>Framework</Link>
          <Link className="module-tab" href={`/decisions/${id}/market`}>Market</Link>
          <span className="module-tab disabled" aria-disabled="true">Areas</span>
          <span className="module-tab disabled" aria-disabled="true">Sites</span>
          <span className="module-tab disabled" aria-disabled="true">Financial</span>
          <Link className="module-tab active" href={`/decisions/${id}/assertions`}>Assertions</Link>
          <span className="module-tab disabled" aria-disabled="true">Decision</span>
        </nav>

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
      <section className="card workspace-error" role="alert">
        <div className="eyebrow">Assertions unavailable</div>
        <h1>We couldn&apos;t load assertions for this decision.</h1>
        <p className="subtle">
          {error instanceof Error ? error.message : "Please try again shortly."}
        </p>
        <Link className="button" href={`/decisions/${id}`}>Return to Decision Board</Link>
      </section>
    );
  }
}
