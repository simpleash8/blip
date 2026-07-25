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

export type ClaimCategory = "MARKET" | "AREA" | "SITE" | "FINANCIAL" | "RISK" | "GENERAL";
export type Importance = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ClaimStatus = "OPEN" | "SUPPORTED" | "DISPUTED" | "NEEDS_EVIDENCE";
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

export type Claim = {
  id: number;
  decision_id: number;
  statement: string;
  category: ClaimCategory;
  confidence: number;
  importance: Importance;
  status: ClaimStatus;
  created_at: string;
  updated_at: string;
  evidence: Evidence[];
};

export type EvidenceSummary = {
  total_claims: number;
  claims_with_evidence: number;
  claims_needing_evidence: number;
  supported_claims: number;
  disputed_claims: number;
  weighted_evidence_confidence: number | null;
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

export const getClaims = (decisionId: number) =>
  request<Claim[]>(`/decisions/${decisionId}/claims`);

export const getClaim = (claimId: number) =>
  request<Claim>(`/claims/${claimId}`);

export const createClaim = (
  decisionId: number,
  payload: {
    statement: string;
    category: ClaimCategory;
    confidence: number;
    importance: Importance;
    status?: ClaimStatus;
  }
) =>
  request<Claim>(`/decisions/${decisionId}/claims`, {
    method: "POST",
    body: JSON.stringify(payload)
  });

export const updateClaim = (
  claimId: number,
  payload: Partial<Pick<Claim, "statement" | "category" | "confidence" | "importance" | "status">>
) =>
  request<Claim>(`/claims/${claimId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });

export const deleteClaim = (claimId: number) =>
  request<void>(`/claims/${claimId}`, { method: "DELETE" });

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

export const addEvidence = (claimId: number, payload: EvidencePayload) =>
  request<Evidence>(`/claims/${claimId}/evidence`, {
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

export const getEvidenceSummary = (decisionId: number) =>
  request<EvidenceSummary>(`/decisions/${decisionId}/evidence-summary`);
