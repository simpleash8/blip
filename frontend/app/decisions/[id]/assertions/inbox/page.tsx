import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, getAssertionInbox, getDecisionWorkspace } from "@/lib/api";
import AssertionInbox from "./assertion-inbox";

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
        <div className="decision-head">
          <div>
            <Link className="subtle" href={`/decisions/${id}/assertions`}>← Assertions</Link>
            <h1>Assertion Inbox</h1>
            <p className="subtle">
              Review provisional matters BLIP suggests investigating for {workspace.decision.title}.
            </p>
          </div>
          <span className="badge">BLIP Suggestions</span>
        </div>
        <AssertionInbox initialSuggestions={suggestions} />
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <section className="card workspace-error" role="alert">
        <div className="eyebrow">Assertion inbox unavailable</div>
        <h1>We couldn&apos;t load BLIP Suggestions.</h1>
        <p className="subtle">{error instanceof Error ? error.message : "Please try again."}</p>
      </section>
    );
  }
}
