import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApiError,
  getAssertions,
  getDecisionFramework,
  getDecisionWorkspace,
  getFrameworkProgress,
  getFrameworks
} from "@/lib/api";
import FrameworkClient from "./framework-client";

export default async function DecisionFrameworkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();
  try {
    const [workspace, available, application, progress, assertions] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getFrameworks(),
      getDecisionFramework(decisionId),
      getFrameworkProgress(decisionId),
      getAssertions(decisionId)
    ]);
    return (
      <>
        <div className="decision-head">
          <div><Link className="subtle" href={`/decisions/${id}`}>← Decision Board</Link><h1>Framework</h1><p className="subtle">{workspace.decision.title}</p></div>
        </div>
        <nav className="module-tabs" aria-label="Decision modules">
          <Link className="module-tab" href={`/decisions/${id}`}>Overview</Link>
          <Link className="module-tab active" href={`/decisions/${id}/framework`}>Framework</Link>
          <Link className="module-tab" href={`/decisions/${id}/market`}>Market</Link>
          <span className="module-tab disabled">Areas</span><span className="module-tab disabled">Sites</span><span className="module-tab disabled">Financial</span>
          <Link className="module-tab" href={`/decisions/${id}/assertions`}>Assertions</Link><span className="module-tab disabled">Decision</span>
        </nav>
        <FrameworkClient decisionId={decisionId} available={available} application={application} progress={progress} assertions={assertions} />
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return <section className="card workspace-error"><h1>Framework unavailable</h1><p>{error instanceof Error ? error.message : "Please try again."}</p></section>;
  }
}
