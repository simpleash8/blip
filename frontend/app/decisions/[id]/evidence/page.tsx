import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  getClaims,
  getDecisionWorkspace,
  getEvidenceSummary
} from "@/lib/api";
import EvidenceEditor from "./evidence-editor";

export default async function EvidencePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();

  try {
    const [workspace, claims, summary] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getClaims(decisionId),
      getEvidenceSummary(decisionId)
    ]);

    return (
      <>
        <div className="decision-head">
          <div>
            <Link className="subtle" href={`/decisions/${id}`}>← Decision workspace</Link>
            <h1>Evidence</h1>
            <div className="subtle">
              {workspace.decision.title} · {workspace.decision.code}
            </div>
          </div>
          <span className="badge">Evidence Engine</span>
        </div>

        <nav className="module-tabs" aria-label="Decision workspace modules">
          <Link className="module-tab" href={`/decisions/${id}`}>Overview</Link>
          <Link className="module-tab active" href={`/decisions/${id}/evidence`}>Evidence</Link>
          <Link className="module-tab" href={`/decisions/${id}/market`}>Market</Link>
          <span className="module-tab disabled" aria-disabled="true">Areas</span>
          <span className="module-tab disabled" aria-disabled="true">Sites</span>
          <span className="module-tab disabled" aria-disabled="true">Financial</span>
          <span className="module-tab disabled" aria-disabled="true">Decision</span>
        </nav>

        <EvidenceEditor
          decisionId={decisionId}
          initialClaims={claims}
          initialSummary={summary}
        />
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <section className="card workspace-error" role="alert">
        <div className="eyebrow">Evidence unavailable</div>
        <h1>We couldn&apos;t load the evidence for this decision.</h1>
        <p className="subtle">
          {error instanceof Error ? error.message : "Please try again shortly."}
        </p>
        <Link className="button" href={`/decisions/${id}`}>Return to workspace</Link>
      </section>
    );
  }
}
