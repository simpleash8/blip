import Link from "next/link";
import { getDecisionWorkspace, getMarketIntelligence } from "@/lib/api";
import MarketEditor from "./market-editor";

export default async function MarketPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decisionId = Number(id);
  const [workspace, market] = await Promise.all([
    getDecisionWorkspace(decisionId),
    getMarketIntelligence(decisionId)
  ]);

  return (
    <>
      <div className="decision-head">
        <div>
          <Link className="subtle" href="/">← All decisions</Link>
          <h1>{workspace.decision.title}</h1>
          <div className="subtle">
            {workspace.decision.code} · {workspace.decision.target_market}
          </div>
        </div>
        <span className="badge">MARKET INTELLIGENCE</span>
      </div>

      <div className="module-tabs">
        <Link className="module-tab" href={`/decisions/${id}`}>Overview</Link>
        <Link className="module-tab" href={`/decisions/${id}/framework`}>Framework</Link>
        <Link className="module-tab active" href={`/decisions/${id}/market`}>Market</Link>
        <span className="module-tab disabled">Areas</span>
        <span className="module-tab disabled">Sites</span>
        <span className="module-tab disabled">Financial</span>
        <Link className="module-tab" href={`/decisions/${id}/assertions`}>Assertions</Link>
        <span className="module-tab disabled">Decision</span>
      </div>

      <MarketEditor initialData={market} decisionId={decisionId} />
    </>
  );
}
