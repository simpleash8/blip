import { Assertion, AssertionSummary, DecisionWorkspace, FrameworkProgress } from "./api";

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
  workspace: DecisionWorkspace,
  framework?: FrameworkProgress
) {
  if (summary.proposed_blip_suggestions > 0) {
    return {
      title: "Review BLIP Suggestions",
      explanation: `${summary.proposed_blip_suggestions} proposed assertion${summary.proposed_blip_suggestions === 1 ? "" : "s"} await review.`,
      href: `/decisions/${workspace.decision.id}/assertions/inbox`
    };
  }
  const unsupportedCritical = assertions.find(
    (item) =>
      item.origin === "FRAMEWORK" &&
      item.framework_required &&
      item.importance === "CRITICAL" &&
      item.applicability === "ACTIVE" &&
      item.evidence.length === 0
  );
  if (unsupportedCritical) {
    return {
      title: "Investigate an unsupported critical assertion",
      explanation: unsupportedCritical.statement,
      href: `/decisions/${workspace.decision.id}/assertions`
    };
  }
  const weakestDomain = framework?.progress_by_domain
    .filter((item) => item.total_active > 0 && (item.percentage ?? 0) < 100)
    .sort((a, b) => (a.percentage ?? 0) - (b.percentage ?? 0))[0];
  if (weakestDomain) {
    return {
      title: `Advance ${weakestDomain.name} framework research`,
      explanation: `${weakestDomain.completed} of ${weakestDomain.total_active} active assertions are complete in the weakest framework domain.`,
      href: `/decisions/${workspace.decision.id}/framework`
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
