import { getDecisionWorkspace, getMarketIntelligence } from "@/lib/api";
import MarketEditor from "./market-editor";
import DecisionNavigation from "@/components/decision-navigation";
import { PageHeader, StatusBadge } from "@/components/ui";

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
      <PageHeader eyebrow={`${workspace.decision.code} · ${workspace.decision.target_market}`} title="Market Intelligence" subtitle={workspace.decision.title} backHref={`/decisions/${id}`} backLabel="Decision Board" status={<StatusBadge value="ACTIVE" />} />
      <DecisionNavigation decisionId={decisionId} current="market" />

      <MarketEditor initialData={market} decisionId={decisionId} />
    </>
  );
}
