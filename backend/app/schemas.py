from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

class DecisionCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    code: str = Field(min_length=2, max_length=50)
    question: str = Field(min_length=5)
    concept: str = ""
    target_market: str = ""

class DecisionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    title: str
    question: str
    concept: str
    target_market: str
    status: str
    stage: str
    confidence: float
    readiness: float
    owner: str
    created_at: datetime

class ActionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    explanation: str
    priority: str
    completed: bool

class BlockerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    severity: str
    resolved: bool

class DecisionWorkspace(BaseModel):
    decision: DecisionSummary
    workflow: list[dict]
    next_best_action: ActionOut | None
    blockers: list[BlockerOut]
    recommendation: str
    confidence_explanation: str
    readiness_explanation: str

class MarketAnswerUpdate(BaseModel):
    answer: str = ""
    evidence_note: str = ""
    source_url: str = ""
    confidence: int = Field(default=0, ge=0, le=100)

class MarketQuestionOut(BaseModel):
    id: int
    code: str
    section: str
    prompt: str
    guidance: str
    answer_type: str
    weight: float
    required: bool
    answer: str
    evidence_note: str
    source_url: str
    confidence: int
    updated_at: datetime | None = None

class MarketIntelligenceOut(BaseModel):
    decision_id: int
    target_market: str
    questions: list[MarketQuestionOut]
    completion: float
    evidence_coverage: float
    confidence: float
    gate_status: str
    gate_message: str
    answered_count: int
    total_count: int
