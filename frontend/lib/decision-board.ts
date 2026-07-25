import { Assertion, AssertionSummary, DecisionWorkspace } from "./api";

const STAGE_FALLBACKS: Record<string, string> = {
  OPPORTUNITY: "Complete opportunity intake.",
  MARKET: "Complete priority market research.",
  AREA: "Compare candidate areas using consistent evidence.",
  SITE: "Complete the shortlisted site comparison.",
  FINANCIAL: "Build downside, base and upside financial scenarios.",
  DECISION: "Review blockers and prepare the decision recommendation."
};

export function getDecisionBoardAction(
  summary: AssertionSummary,
  assertions: Assertion[],
  workspace: DecisionWorkspace
) {
  if (summary.proposed_blip_suggestions > 0) {
    return {
      title: "Review BLIP Suggestions",
      explanation: `${summary.proposed_blip_suggestions} proposed assertion${summary.proposed_blip_suggestions === 1 ? "" : "s"} await review.`,
      href: `/decisions/${workspace.decision.id}/assertions/inbox`
    };
  }
  const unsupportedCritical = assertions.find(
    (item) => item.importance === "CRITICAL" && item.evidence.length === 0
  );
  if (unsupportedCritical) {
    return {
      title: "Investigate an unsupported critical assertion",
      explanation: unsupportedCritical.statement,
      href: `/decisions/${workspace.decision.id}/assertions`
    };
  }
  const disputedCritical = assertions.find(
    (item) => item.importance === "CRITICAL" && item.status === "DISPUTED"
  );
  if (disputedCritical) {
    return {
      title: "Review a disputed critical assertion",
      explanation: disputedCritical.statement,
      href: `/decisions/${workspace.decision.id}/assertions`
    };
  }
  if (workspace.next_best_action) {
    return {
      title: workspace.next_best_action.title,
      explanation: workspace.next_best_action.explanation,
      href: null
    };
  }
  return {
    title: STAGE_FALLBACKS[workspace.decision.stage] ?? "Review the decision evidence and confirm the next step.",
    explanation: "Stage-based guidance until a more specific action is recorded.",
    href: null
  };
}
