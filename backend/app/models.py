from __future__ import annotations

from datetime import datetime
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base

class Decision(Base):
    __tablename__ = "decisions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    question: Mapped[str] = mapped_column(Text)
    concept: Mapped[str] = mapped_column(String(120), default="")
    target_market: Mapped[str] = mapped_column(String(160), default="")
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE")
    stage: Mapped[str] = mapped_column(String(40), default="OPPORTUNITY")
    confidence: Mapped[float] = mapped_column(Float, default=0)
    readiness: Mapped[float] = mapped_column(Float, default=0)
    owner: Mapped[str] = mapped_column(String(120), default="Ashley Ahmet")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    actions: Mapped[list["Action"]] = relationship(
        back_populates="decision", cascade="all, delete-orphan"
    )
    blockers: Mapped[list["Blocker"]] = relationship(
        back_populates="decision", cascade="all, delete-orphan"
    )
    market_answers: Mapped[list["MarketAnswer"]] = relationship(
        back_populates="decision", cascade="all, delete-orphan"
    )
    assertions: Mapped[list["Assertion"]] = relationship(
        back_populates="decision", cascade="all, delete-orphan"
    )
    thesis: Mapped[Optional["Thesis"]] = relationship(
        back_populates="decision", cascade="all, delete-orphan", uselist=False
    )
    frameworks: Mapped[list["DecisionFramework"]] = relationship(
        back_populates="decision", cascade="all, delete-orphan"
    )

class Action(Base):
    __tablename__ = "actions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    decision_id: Mapped[int] = mapped_column(ForeignKey("decisions.id"))
    title: Mapped[str] = mapped_column(String(240))
    explanation: Mapped[str] = mapped_column(Text, default="")
    priority: Mapped[str] = mapped_column(String(20), default="HIGH")
    completed: Mapped[bool] = mapped_column(Boolean, default=False)

    decision: Mapped[Decision] = relationship(back_populates="actions")

class Blocker(Base):
    __tablename__ = "blockers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    decision_id: Mapped[int] = mapped_column(ForeignKey("decisions.id"))
    title: Mapped[str] = mapped_column(String(240))
    severity: Mapped[str] = mapped_column(String(20), default="MATERIAL")
    resolved: Mapped[bool] = mapped_column(Boolean, default=False)

    decision: Mapped[Decision] = relationship(back_populates="blockers")

class MarketQuestion(Base):
    __tablename__ = "market_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    section: Mapped[str] = mapped_column(String(80))
    prompt: Mapped[str] = mapped_column(String(300))
    guidance: Mapped[str] = mapped_column(Text, default="")
    answer_type: Mapped[str] = mapped_column(String(30), default="TEXT")
    weight: Mapped[float] = mapped_column(Float, default=1)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    required: Mapped[bool] = mapped_column(Boolean, default=True)

    answers: Mapped[list["MarketAnswer"]] = relationship(back_populates="question")

class MarketAnswer(Base):
    __tablename__ = "market_answers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    decision_id: Mapped[int] = mapped_column(ForeignKey("decisions.id"), index=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("market_questions.id"), index=True)
    answer: Mapped[str] = mapped_column(Text, default="")
    evidence_note: Mapped[str] = mapped_column(Text, default="")
    source_url: Mapped[str] = mapped_column(Text, default="")
    confidence: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    decision: Mapped[Decision] = relationship(back_populates="market_answers")
    question: Mapped[MarketQuestion] = relationship(back_populates="answers")

class Thesis(Base):
    __tablename__ = "theses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    decision_id: Mapped[int] = mapped_column(
        ForeignKey("decisions.id"), unique=True, index=True
    )
    statement: Mapped[str] = mapped_column(Text)
    objective: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    decision: Mapped[Decision] = relationship(back_populates="thesis")

class Framework(Base):
    __tablename__ = "frameworks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    version: Mapped[str] = mapped_column(String(30))
    decision_type: Mapped[str] = mapped_column(String(100))
    concept_type: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(30), default="DRAFT")
    thesis_template: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    domains: Mapped[list["FrameworkDomain"]] = relationship(
        back_populates="framework", cascade="all, delete-orphan",
        order_by="FrameworkDomain.sort_order"
    )
    applications: Mapped[list["DecisionFramework"]] = relationship(
        back_populates="framework"
    )

class FrameworkDomain(Base):
    __tablename__ = "framework_domains"
    __table_args__ = (
        UniqueConstraint("framework_id", "code", name="uq_framework_domain_code"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    framework_id: Mapped[int] = mapped_column(ForeignKey("frameworks.id"), index=True)
    code: Mapped[str] = mapped_column(String(30))
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    framework: Mapped[Framework] = relationship(back_populates="domains")
    assertions: Mapped[list["FrameworkAssertion"]] = relationship(
        back_populates="domain", cascade="all, delete-orphan",
        order_by="FrameworkAssertion.sort_order"
    )

class FrameworkAssertion(Base):
    __tablename__ = "framework_assertions"
    __table_args__ = (
        UniqueConstraint("framework_domain_id", "code", name="uq_framework_assertion_code"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    framework_domain_id: Mapped[int] = mapped_column(
        ForeignKey("framework_domains.id"), index=True
    )
    code: Mapped[str] = mapped_column(String(80))
    statement_template: Mapped[str] = mapped_column(Text)
    rationale: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30))
    default_importance: Mapped[str] = mapped_column(String(20))
    default_burden_of_proof: Mapped[str] = mapped_column(String(20))
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    domain: Mapped[FrameworkDomain] = relationship(back_populates="assertions")
    instances: Mapped[list["Assertion"]] = relationship(
        back_populates="framework_assertion"
    )

class DecisionFramework(Base):
    __tablename__ = "decision_frameworks"
    __table_args__ = (
        UniqueConstraint("decision_id", "framework_id", name="uq_decision_framework"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    decision_id: Mapped[int] = mapped_column(ForeignKey("decisions.id"), index=True)
    framework_id: Mapped[int] = mapped_column(ForeignKey("frameworks.id"), index=True)
    framework_version: Mapped[str] = mapped_column(String(30))
    applied_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    decision: Mapped[Decision] = relationship(back_populates="frameworks")
    framework: Mapped[Framework] = relationship(back_populates="applications")

class Assertion(Base):
    # Compatibility: the durable table remains "claims" so existing evidence
    # foreign keys and development data are preserved without a risky rename.
    __tablename__ = "claims"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    decision_id: Mapped[int] = mapped_column(ForeignKey("decisions.id"), index=True)
    statement: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30), default="GENERAL")
    confidence: Mapped[int] = mapped_column(Integer, default=50)
    importance: Mapped[str] = mapped_column(String(20), default="MEDIUM")
    status: Mapped[str] = mapped_column(String(30), default="RESEARCHING")
    origin: Mapped[str] = mapped_column(String(30), default="USER")
    burden_of_proof: Mapped[str] = mapped_column(String(20), default="MEDIUM")
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    rejected_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    framework_assertion_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("framework_assertions.id"), nullable=True, index=True
    )
    applicability: Mapped[str] = mapped_column(String(30), default="ACTIVE")
    applicability_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    decision: Mapped[Decision] = relationship(back_populates="assertions")
    evidence: Mapped[list["Evidence"]] = relationship(
        back_populates="assertion", cascade="all, delete-orphan"
    )
    framework_assertion: Mapped[Optional[FrameworkAssertion]] = relationship(
        back_populates="instances"
    )

    @property
    def framework_name(self) -> Optional[str]:
        if not self.framework_assertion:
            return None
        return self.framework_assertion.domain.framework.name

    @property
    def framework_domain(self) -> Optional[str]:
        if not self.framework_assertion:
            return None
        return self.framework_assertion.domain.name

    @property
    def framework_required(self) -> Optional[bool]:
        return (
            self.framework_assertion.required
            if self.framework_assertion else None
        )

    @property
    def framework_rationale(self) -> Optional[str]:
        return (
            self.framework_assertion.rationale
            if self.framework_assertion else None
        )

class Evidence(Base):
    __tablename__ = "evidence"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    claim_id: Mapped[int] = mapped_column(ForeignKey("claims.id"), index=True)
    title: Mapped[str] = mapped_column(String(240))
    source_name: Mapped[str] = mapped_column(String(200))
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence_type: Mapped[str] = mapped_column(String(30), default="OTHER")
    position: Mapped[str] = mapped_column(String(30), default="NEUTRAL")
    quality: Mapped[str] = mapped_column(String(20), default="MEDIUM")
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    assertion: Mapped[Assertion] = relationship(back_populates="evidence")

# Temporary backend import alias for legacy code using the former product term.
Claim = Assertion
