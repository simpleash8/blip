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
import DecisionNavigation from "@/components/decision-navigation";
import { ErrorState, PageHeader } from "@/components/ui";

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
        <PageHeader eyebrow="How far have we progressed through the methodology?" title="Decision Framework" subtitle={workspace.decision.title} backHref={`/decisions/${id}`} backLabel="Decision Board" />
        <DecisionNavigation decisionId={decisionId} current="framework" />
        <FrameworkClient decisionId={decisionId} available={available} application={application} progress={progress} assertions={assertions} />
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return <ErrorState title="Framework unavailable" message={error instanceof Error ? error.message : "Please try again."} backHref={`/decisions/${id}`} backLabel="Return to Decision Board" />;
  }
}
