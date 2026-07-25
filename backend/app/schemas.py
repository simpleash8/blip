from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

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

class ThesisWrite(BaseModel):
    statement: str = Field(min_length=1)
    objective: Optional[str] = None

    @field_validator("statement")
    @classmethod
    def statement_non_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("thesis statement must not be blank")
        return value

class ThesisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    decision_id: int
    statement: str
    objective: Optional[str]
    created_at: datetime
    updated_at: datetime

class DecisionWorkspace(BaseModel):
    decision: DecisionSummary
    thesis: Optional[ThesisOut] = None
    workflow: list[dict]
    next_best_action: Optional[ActionOut]
    blockers: list[BlockerOut]
    recommendation: str
    confidence_explanation: str
    readiness_explanation: str

class AssertionCategory(str, Enum):
    MARKET = "MARKET"
    AREA = "AREA"
    SITE = "SITE"
    FINANCIAL = "FINANCIAL"
    RISK = "RISK"
    GENERAL = "GENERAL"

class Importance(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"

class AssertionStatus(str, Enum):
    PROPOSED = "PROPOSED"
    ACCEPTED = "ACCEPTED"
    RESEARCHING = "RESEARCHING"
    SUPPORTED = "SUPPORTED"
    DISPUTED = "DISPUTED"
    REJECTED = "REJECTED"
    RESOLVED = "RESOLVED"

class AssertionOrigin(str, Enum):
    FRAMEWORK = "FRAMEWORK"
    BLIP = "BLIP"
    USER = "USER"
    IMPORTED = "IMPORTED"

class BurdenOfProof(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"

class EvidenceType(str, Enum):
    GOVERNMENT = "GOVERNMENT"
    COMPANY = "COMPANY"
    INDUSTRY = "INDUSTRY"
    NEWS = "NEWS"
    INTERVIEW = "INTERVIEW"
    SITE_VISIT = "SITE_VISIT"
    INTERNAL = "INTERNAL"
    OTHER = "OTHER"

class EvidencePosition(str, Enum):
    SUPPORTS = "SUPPORTS"
    CONTRADICTS = "CONTRADICTS"
    NEUTRAL = "NEUTRAL"

class EvidenceQuality(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"

class EvidenceCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    source_name: str = Field(min_length=1, max_length=200)
    source_url: Optional[str] = None
    evidence_type: EvidenceType = EvidenceType.OTHER
    position: EvidencePosition = EvidencePosition.NEUTRAL
    quality: EvidenceQuality = EvidenceQuality.MEDIUM
    notes: Optional[str] = None
    observed_at: Optional[datetime] = None

    @field_validator("title", "source_name")
    @classmethod
    def non_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

class EvidenceUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=240)
    source_name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    source_url: Optional[str] = None
    evidence_type: Optional[EvidenceType] = None
    position: Optional[EvidencePosition] = None
    quality: Optional[EvidenceQuality] = None
    notes: Optional[str] = None
    observed_at: Optional[datetime] = None

    @field_validator("title", "source_name")
    @classmethod
    def non_blank(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            raise ValueError("must not be null")
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("evidence_type", "position", "quality")
    @classmethod
    def enum_not_null(cls, value):
        if value is None:
            raise ValueError("must not be null")
        return value

class EvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    claim_id: int
    title: str
    source_name: str
    source_url: Optional[str]
    evidence_type: EvidenceType
    position: EvidencePosition
    quality: EvidenceQuality
    notes: Optional[str]
    observed_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

class AssertionCreate(BaseModel):
    statement: str = Field(min_length=1)
    category: AssertionCategory = AssertionCategory.GENERAL
    confidence: int = Field(default=50, ge=0, le=100)
    importance: Importance = Importance.MEDIUM
    status: AssertionStatus = AssertionStatus.RESEARCHING
    origin: AssertionOrigin = AssertionOrigin.USER
    burden_of_proof: BurdenOfProof = BurdenOfProof.MEDIUM
    reason: Optional[str] = None

    @field_validator("statement")
    @classmethod
    def statement_non_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("statement must not be blank")
        return value

class AssertionUpdate(BaseModel):
    statement: Optional[str] = Field(default=None, min_length=1)
    category: Optional[AssertionCategory] = None
    confidence: Optional[int] = Field(default=None, ge=0, le=100)
    importance: Optional[Importance] = None
    status: Optional[AssertionStatus] = None
    burden_of_proof: Optional[BurdenOfProof] = None
    reason: Optional[str] = None

    @field_validator("statement")
    @classmethod
    def statement_non_blank(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            raise ValueError("statement must not be null")
        value = value.strip()
        if not value:
            raise ValueError("statement must not be blank")
        return value

    @field_validator("category", "confidence", "importance", "status", "burden_of_proof")
    @classmethod
    def assertion_field_not_null(cls, value):
        if value is None:
            raise ValueError("must not be null")
        return value

class AssertionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    decision_id: int
    statement: str
    category: AssertionCategory
    confidence: int
    importance: Importance
    status: AssertionStatus
    origin: AssertionOrigin
    burden_of_proof: BurdenOfProof
    reason: Optional[str]
    rejected_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    evidence: list[EvidenceOut] = Field(default_factory=list)

class AssertionSummary(BaseModel):
    total_active_assertions: int
    completed_assertions: int
    researching_assertions: int
    proposed_blip_suggestions: int
    rejected_assertions: int
    critical_assertions: int
    assertions_with_evidence: int
    assertions_needing_evidence: int
    disputed_assertions: int
    weighted_evidence_confidence: Optional[float]
    research_completeness: Optional[float]

# Compatibility schemas for the retained /claims routes.
class LegacyClaimStatus(str, Enum):
    OPEN = "OPEN"
    NEEDS_EVIDENCE = "NEEDS_EVIDENCE"
    SUPPORTED = "SUPPORTED"
    DISPUTED = "DISPUTED"

class ClaimCreate(BaseModel):
    statement: str = Field(min_length=1)
    category: AssertionCategory = AssertionCategory.GENERAL
    confidence: int = Field(default=50, ge=0, le=100)
    importance: Importance = Importance.MEDIUM
    status: LegacyClaimStatus = LegacyClaimStatus.NEEDS_EVIDENCE

    @field_validator("statement")
    @classmethod
    def statement_non_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("assertion statement must not be blank")
        return value

class ClaimUpdate(BaseModel):
    statement: Optional[str] = Field(default=None, min_length=1)
    category: Optional[AssertionCategory] = None
    confidence: Optional[int] = Field(default=None, ge=0, le=100)
    importance: Optional[Importance] = None
    status: Optional[LegacyClaimStatus] = None

ClaimOut = AssertionOut
EvidenceSummary = AssertionSummary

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
    updated_at: Optional[datetime] = None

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
