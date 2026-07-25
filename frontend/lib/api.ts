function getApiUrl(): string {
  if (typeof window === "undefined") {
    return process.env.API_INTERNAL_URL || "http://backend:8000";
  }

  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
}

export const API_URL = getApiUrl();

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type Decision = {
  id: number;
  code: string;
  title: string;
  question: string;
  concept: string;
  target_market: string;
  status: string;
  stage: string;
  confidence: number;
  readiness: number;
  owner: string;
  created_at: string;
};

export type DecisionWorkspace = {
  decision: Decision;
  thesis: Thesis | null;
  workflow: Array<{
    code: string;
    label: string;
    state: "COMPLETE" | "CURRENT" | "UPCOMING";
  }>;
  next_best_action: null | {
    id: number;
    title: string;
    explanation: string;
    priority: string;
    completed: boolean;
  };
  blockers: Array<{
    id: number;
    title: string;
    severity: string;
    resolved: boolean;
  }>;
  recommendation: string;
  confidence_explanation: string;
  readiness_explanation: string;
};

export type MarketQuestion = {
  id: number;
  code: string;
  section: string;
  prompt: string;
  guidance: string;
  answer_type: string;
  weight: number;
  required: boolean;
  answer: string;
  evidence_note: string;
  source_url: string;
  confidence: number;
  updated_at: string | null;
};

export type MarketIntelligence = {
  decision_id: number;
  target_market: string;
  questions: MarketQuestion[];
  completion: number;
  evidence_coverage: number;
  confidence: number;
  gate_status: "READY" | "DEVELOPING" | "NOT_READY";
  gate_message: string;
  answered_count: number;
  total_count: number;
};

export type Thesis = {
  id: number;
  decision_id: number;
  statement: string;
  objective: string | null;
  created_at: string;
  updated_at: string;
};

export type AssertionCategory = "MARKET" | "AREA" | "SITE" | "FINANCIAL" | "RISK" | "GENERAL";
export type Importance = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type AssertionStatus =
  | "PROPOSED"
  | "ACCEPTED"
  | "RESEARCHING"
  | "SUPPORTED"
  | "DISPUTED"
  | "REJECTED"
  | "RESOLVED";
export type AssertionOrigin = "FRAMEWORK" | "BLIP" | "USER" | "IMPORTED";
export type BurdenOfProof = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type Applicability = "ACTIVE" | "NOT_APPLICABLE" | "ARCHIVED";
export type EvidenceType =
  | "GOVERNMENT"
  | "COMPANY"
  | "INDUSTRY"
  | "NEWS"
  | "INTERVIEW"
  | "SITE_VISIT"
  | "INTERNAL"
  | "OTHER";
export type EvidencePosition = "SUPPORTS" | "CONTRADICTS" | "NEUTRAL";
export type EvidenceQuality = "LOW" | "MEDIUM" | "HIGH";

export type Evidence = {
  id: number;
  claim_id: number;
  title: string;
  source_name: string;
  source_url: string | null;
  evidence_type: EvidenceType;
  position: EvidencePosition;
  quality: EvidenceQuality;
  notes: string | null;
  observed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Assertion = {
  id: number;
  decision_id: number;
  statement: string;
  category: AssertionCategory;
  confidence: number;
  importance: Importance;
  status: AssertionStatus;
  origin: AssertionOrigin;
  burden_of_proof: BurdenOfProof;
  reason: string | null;
  rejected_at: string | null;
  framework_assertion_id: number | null;
  framework_name: string | null;
  framework_domain: string | null;
  framework_required: boolean | null;
  framework_rationale: string | null;
  applicability: Applicability;
  applicability_reason: string | null;
  created_at: string;
  updated_at: string;
  evidence: Evidence[];
};

export type AssertionSummary = {
  total_active_assertions: number;
  completed_assertions: number;
  researching_assertions: number;
  proposed_blip_suggestions: number;
  rejected_assertions: number;
  critical_assertions: number;
  assertions_with_evidence: number;
  assertions_needing_evidence: number;
  disputed_assertions: number;
  weighted_evidence_confidence: number | null;
  research_completeness: number | null;
};

export type FrameworkAssertion = {
  id: number;
  framework_domain_id: number;
  code: string;
  statement_template: string;
  rationale: string;
  category: AssertionCategory;
  default_importance: Importance;
  default_burden_of_proof: BurdenOfProof;
  required: boolean;
  sort_order: number;
};

export type FrameworkDomain = {
  id: number;
  framework_id: number;
  code: string;
  name: string;
  description: string;
  sort_order: number;
  assertions: FrameworkAssertion[];
};

export type Framework = {
  id: number;
  code: string;
  name: string;
  description: string;
  version: string;
  decision_type: string;
  concept_type: string;
  status: string;
  thesis_template: string | null;
  created_at: string;
  updated_at: string;
  domain_count?: number;
  assertion_count?: number;
  domains?: FrameworkDomain[];
};

export type DecisionFramework = {
  id: number;
  decision_id: number;
  framework_id: number;
  framework_version: string;
  applied_at: string;
  status: string;
  framework: Framework & { domains: FrameworkDomain[] };
};

export type DomainProgress = {
  code: string;
  name: string;
  total_active: number;
  completed: number;
  percentage: number | null;
};

export type FrameworkProgress = {
  framework_applied: boolean;
  framework_name: string | null;
  framework_version: string | null;
  framework_status: string | null;
  total_framework_assertions: number;
  active_framework_assertions: number;
  completed_framework_assertions: number;
  researching_framework_assertions: number;
  required_assertions: number;
  required_assertions_completed: number;
  not_applicable_assertions: number;
  archived_assertions: number;
  assertions_without_evidence: number;
  framework_progress: number | null;
  progress_by_domain: DomainProgress[];
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {})
    },
    cache: "no-store"
  });

  if (!response.ok) {
    const text = await response.text();
    let message = `Request failed with status ${response.status}.`;
    try {
      const parsed = JSON.parse(text) as {
        detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>;
      };
      if (typeof parsed.detail === "string") {
        message = parsed.detail;
      } else if (Array.isArray(parsed.detail)) {
        message = parsed.detail
          .map((item) => {
            const field = item.loc?.at(-1);
            return `${field ? `${field}: ` : ""}${item.msg ?? "Invalid value"}`;
          })
          .join(" ");
      }
    } catch {
      if (text) message = text;
    }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const getDecisions = () => request<Decision[]>("/decisions");
export const getDecisionWorkspace = (id: number) =>
  request<DecisionWorkspace>(`/decisions/${id}/workspace`);
export const getMarketIntelligence = (id: number) =>
  request<MarketIntelligence>(`/decisions/${id}/market`);

export const updateMarketAnswer = (
  decisionId: number,
  questionId: number,
  payload: {
    answer: string;
    evidence_note: string;
    source_url: string;
    confidence: number;
  }
) =>
  request<MarketIntelligence>(`/decisions/${decisionId}/market/${questionId}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });

export const createDecision = (payload: {
  title: string;
  code: string;
  question: string;
  concept: string;
  target_market: string;
}) =>
  request<Decision>("/decisions", {
    method: "POST",
    body: JSON.stringify(payload)
  });

export const getThesis = (decisionId: number) =>
  request<Thesis | null>(`/decisions/${decisionId}/thesis`);

export const saveThesis = (
  decisionId: number,
  payload: { statement: string; objective: string | null }
) =>
  request<Thesis>(`/decisions/${decisionId}/thesis`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });

export const getAssertions = (decisionId: number) =>
  request<Assertion[]>(`/decisions/${decisionId}/assertions`);

export const getAssertion = (assertionId: number) =>
  request<Assertion>(`/assertions/${assertionId}`);

export const createAssertion = (
  decisionId: number,
  payload: {
    statement: string;
    category: AssertionCategory;
    confidence: number;
    importance: Importance;
    burden_of_proof: BurdenOfProof;
    origin?: AssertionOrigin;
    status?: AssertionStatus;
    reason?: string | null;
  }
) =>
  request<Assertion>(`/decisions/${decisionId}/assertions`, {
    method: "POST",
    body: JSON.stringify(payload)
  });

export const updateAssertion = (
  assertionId: number,
  payload: Partial<Pick<Assertion, "statement" | "category" | "confidence" | "importance" | "status" | "burden_of_proof" | "reason">>
) =>
  request<Assertion>(`/assertions/${assertionId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });

export const deleteAssertion = (assertionId: number) =>
  request<void>(`/assertions/${assertionId}`, { method: "DELETE" });

export type EvidencePayload = {
  title: string;
  source_name: string;
  source_url: string | null;
  evidence_type: EvidenceType;
  position: EvidencePosition;
  quality: EvidenceQuality;
  notes: string | null;
  observed_at: string | null;
};

export const addEvidence = (assertionId: number, payload: EvidencePayload) =>
  request<Evidence>(`/assertions/${assertionId}/evidence`, {
    method: "POST",
    body: JSON.stringify(payload)
  });

export const updateEvidence = (
  evidenceId: number,
  payload: Partial<EvidencePayload>
) =>
  request<Evidence>(`/evidence/${evidenceId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });

export const deleteEvidence = (evidenceId: number) =>
  request<void>(`/evidence/${evidenceId}`, { method: "DELETE" });

export const getAssertionSummary = (decisionId: number) =>
  request<AssertionSummary>(`/decisions/${decisionId}/assertion-summary`);

export const getAssertionInbox = (decisionId: number) =>
  request<Assertion[]>(`/decisions/${decisionId}/assertion-inbox`);

export const acceptAssertion = (assertionId: number) =>
  request<Assertion>(`/assertions/${assertionId}/accept`, { method: "POST" });

export const rejectAssertion = (assertionId: number) =>
  request<Assertion>(`/assertions/${assertionId}/reject`, { method: "POST" });

export const getFrameworks = () => request<Framework[]>("/frameworks");
export const getFramework = (frameworkId: number) =>
  request<Framework & { domains: FrameworkDomain[] }>(`/frameworks/${frameworkId}`);
export const getDecisionFramework = (decisionId: number) =>
  request<DecisionFramework | null>(`/decisions/${decisionId}/framework`);
export const getFrameworkProgress = (decisionId: number) =>
  request<FrameworkProgress>(`/decisions/${decisionId}/framework-progress`);
export const applyFramework = (
  decisionId: number,
  frameworkId: number,
  createThesisIfAbsent = true
) =>
  request<{
    application: DecisionFramework;
    assertions_created: number;
    thesis_created: boolean;
    duplicate: boolean;
  }>(`/decisions/${decisionId}/frameworks/${frameworkId}/apply`, {
    method: "POST",
    body: JSON.stringify({ create_thesis_if_absent: createThesisIfAbsent })
  });
export const updateApplicability = (
  assertionId: number,
  applicability: Applicability,
  reason: string | null
) =>
  request<Assertion>(`/assertions/${assertionId}/applicability`, {
    method: "PATCH",
    body: JSON.stringify({ applicability, reason })
  });
