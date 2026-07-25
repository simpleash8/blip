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
    let message = `Request failed with status ${response.status}.`;
    const text = await response.text();

    try {
      const payload = JSON.parse(text) as { detail?: string };
      if (payload.detail) message = payload.detail;
    } catch {
      if (text) message = text;
    }

    throw new ApiError(response.status, message);
  }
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
