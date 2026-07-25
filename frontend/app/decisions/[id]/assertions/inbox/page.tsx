import { notFound } from "next/navigation";
import { ApiError, getAssertionInbox, getDecisionWorkspace } from "@/lib/api";
import AssertionInbox from "./assertion-inbox";
import { ErrorState, PageHeader, StatusBadge } from "@/components/ui";

export default async function AssertionInboxPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  if (!Number.isInteger(decisionId) || decisionId <= 0) notFound();

  try {
    const [workspace, suggestions] = await Promise.all([
      getDecisionWorkspace(decisionId),
      getAssertionInbox(decisionId)
    ]);
    return (
      <>
        <PageHeader eyebrow="What is BLIP suggesting we investigate?" title="Assertion Inbox" subtitle={`BLIP has identified additional matters that may influence ${workspace.decision.title}. These are suggestions to investigate, not established facts.`} backHref={`/decisions/${id}/assertions`} backLabel="Assertions" status={<StatusBadge value="BLIP Suggestions" kind="origin" />} />
        <AssertionInbox initialSuggestions={suggestions} />
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <ErrorState title="We couldn’t load BLIP Suggestions." message={error instanceof Error ? error.message : "Please try again."} backHref={`/decisions/${id}/assertions`} backLabel="Return to Assertions" />
    );
  }
}
