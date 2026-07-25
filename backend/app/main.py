import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Optional
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session, selectinload

from .database import Base, SessionLocal, engine, get_db
from .models import (
    Action, Assertion, Decision, DecisionFramework, Evidence, Framework,
    FrameworkAssertion, FrameworkDomain, MarketAnswer, MarketQuestion, Thesis,
)
from .schemas import (
    ApplicabilityUpdate,
    AssertionCreate,
    AssertionOut,
    AssertionSummary,
    AssertionUpdate,
    ClaimCreate,
    ClaimOut,
    ClaimUpdate,
    DecisionCreate,
    DecisionFrameworkOut,
    DecisionSummary,
    DecisionWorkspace,
    EvidenceCreate,
    EvidenceOut,
    EvidenceSummary,
    EvidenceUpdate,
    FrameworkApplyOut,
    FrameworkApplyRequest,
    FrameworkDetailOut,
    FrameworkProgressOut,
    FrameworkSummaryOut,
    MarketAnswerUpdate,
    MarketIntelligenceOut,
    MarketQuestionOut,
    ThesisOut,
    ThesisWrite,
)
from .seed import ensure_answers, seed_database

STAGES = [
    ("OPPORTUNITY", "Opportunity"),
    ("MARKET", "Market"),
    ("AREA", "Areas"),
    ("SITE", "Sites"),
    ("FINANCIAL", "Financial"),
    ("DECISION", "Decision"),
    ("OUTCOME", "Outcome"),
]

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    migrate_assertion_schema()
    with SessionLocal() as db:
        seed_database(db)
    yield

def migrate_assertion_schema() -> None:
    """Small compatibility migration for databases created by Sprint 2."""
    inspector = inspect(engine)
    if "claims" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("claims")}
    additions = {
        "origin": "VARCHAR(30) NOT NULL DEFAULT 'USER'",
        "burden_of_proof": "VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'",
        "reason": "TEXT",
        "rejected_at": "DATETIME",
        "framework_assertion_id": "INTEGER REFERENCES framework_assertions(id)",
        "applicability": "VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'",
        "applicability_reason": "TEXT",
    }
    with engine.begin() as connection:
        for name, definition in additions.items():
            if name not in columns:
                connection.exec_driver_sql(
                    f"ALTER TABLE claims ADD COLUMN {name} {definition}"
                )
        connection.exec_driver_sql(
            "UPDATE claims SET status = 'RESEARCHING' "
            "WHERE status IN ('OPEN', 'NEEDS_EVIDENCE')"
        )
        connection.exec_driver_sql(
            "UPDATE claims SET applicability = 'ACTIVE' "
            "WHERE applicability IS NULL"
        )

app = FastAPI(
    title="BLIP API",
    version="0.2.0",
    description="BLIP Decision Workspace and Market Intelligence.",
    lifespan=lifespan,
)

origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin, "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok", "product": "BLIP", "version": "0.2.0"}

@app.get("/decisions", response_model=list[DecisionSummary])
def list_decisions(db: Session = Depends(get_db)):
    return db.scalars(select(Decision).order_by(Decision.created_at.desc())).all()

@app.post("/decisions", response_model=DecisionSummary, status_code=201)
def create_decision(payload: DecisionCreate, db: Session = Depends(get_db)):
    duplicate = db.scalar(select(Decision).where(Decision.code == payload.code.upper()))
    if duplicate:
        raise HTTPException(status_code=409, detail="A decision with this code already exists.")

    decision = Decision(
        code=payload.code.upper(),
        title=payload.title,
        question=payload.question,
        concept=payload.concept,
        target_market=payload.target_market,
    )
    decision.actions = [
        Action(
            title="Complete opportunity intake",
            explanation="Define the decision boundaries, capital range, target timing and initial assumptions.",
            priority="HIGH",
        )
    ]
    db.add(decision)
    db.commit()
    db.refresh(decision)
    ensure_answers(db, decision)
    return decision

@app.get("/decisions/{decision_id}/workspace", response_model=DecisionWorkspace)
def decision_workspace(decision_id: int, db: Session = Depends(get_db)):
    stmt = (
        select(Decision)
        .where(Decision.id == decision_id)
        .options(
            selectinload(Decision.actions),
            selectinload(Decision.blockers),
            selectinload(Decision.thesis),
        )
    )
    decision = db.scalar(stmt)
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found.")

    current_index = next((i for i, stage in enumerate(STAGES) if stage[0] == decision.stage), 0)
    workflow = []
    for index, (code, label) in enumerate(STAGES):
        state = "COMPLETE" if index < current_index else "CURRENT" if index == current_index else "UPCOMING"
        workflow.append({"code": code, "label": label, "state": state})

    actions = [item for item in decision.actions if not item.completed]
    priority_rank = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
    actions.sort(key=lambda item: priority_rank.get(item.priority, 9))
    blockers = [item for item in decision.blockers if not item.resolved]

    recommendation = (
        "The decision is approaching a responsible approval point."
        if decision.readiness >= 75
        else "Continue investigation. Do not commit capital until material gaps are closed."
        if decision.readiness >= 50
        else "The decision is not yet ready for capital approval."
    )

    return DecisionWorkspace(
        decision=decision,
        thesis=decision.thesis,
        workflow=workflow,
        next_best_action=actions[0] if actions else None,
        blockers=blockers,
        recommendation=recommendation,
        confidence_explanation=f"{decision.confidence:.0f}% of the current conclusion is supported by sufficiently credible evidence.",
        readiness_explanation=f"{decision.readiness:.0f}% of the evidence required for a responsible decision is complete.",
    )

def require_decision(decision_id: int, db: Session) -> Decision:
    decision = db.get(Decision, decision_id)
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found.")
    return decision

def get_framework_or_404(framework_id: int, db: Session) -> Framework:
    framework = db.scalar(
        select(Framework)
        .where(Framework.id == framework_id)
        .options(
            selectinload(Framework.domains)
            .selectinload(FrameworkDomain.assertions)
        )
    )
    if not framework:
        raise HTTPException(status_code=404, detail="Framework not found.")
    return framework

@app.get("/frameworks", response_model=list[FrameworkSummaryOut])
def list_frameworks(db: Session = Depends(get_db)):
    frameworks = db.scalars(
        select(Framework)
        .options(
            selectinload(Framework.domains)
            .selectinload(FrameworkDomain.assertions)
        )
        .order_by(Framework.name)
    ).all()
    return [
        FrameworkSummaryOut(
            **{
                key: getattr(item, key)
                for key in (
                    "id", "code", "name", "description", "version",
                    "decision_type", "concept_type", "status",
                    "thesis_template", "created_at", "updated_at",
                )
            },
            domain_count=len(item.domains),
            assertion_count=sum(len(domain.assertions) for domain in item.domains),
        )
        for item in frameworks
    ]

@app.get("/frameworks/{framework_id}", response_model=FrameworkDetailOut)
def get_framework(framework_id: int, db: Session = Depends(get_db)):
    return get_framework_or_404(framework_id, db)

def get_decision_framework_record(
    decision_id: int, db: Session
) -> Optional[DecisionFramework]:
    return db.scalar(
        select(DecisionFramework)
        .where(
            DecisionFramework.decision_id == decision_id,
            DecisionFramework.status == "ACTIVE",
        )
        .options(
            selectinload(DecisionFramework.framework)
            .selectinload(Framework.domains)
            .selectinload(FrameworkDomain.assertions)
        )
    )

@app.get(
    "/decisions/{decision_id}/framework",
    response_model=Optional[DecisionFrameworkOut],
)
def get_decision_framework(decision_id: int, db: Session = Depends(get_db)):
    require_decision(decision_id, db)
    return get_decision_framework_record(decision_id, db)

def resolve_thesis_template(template: str, decision: Decision) -> str:
    return (
        template
        .replace("[Concept]", decision.concept.strip() or "[Concept]")
        .replace("[Market]", decision.target_market.strip() or "[Market]")
    )

@app.post(
    "/decisions/{decision_id}/frameworks/{framework_id}/apply",
    response_model=FrameworkApplyOut,
    status_code=201,
)
def apply_framework(
    decision_id: int,
    framework_id: int,
    payload: FrameworkApplyRequest,
    db: Session = Depends(get_db),
):
    decision = require_decision(decision_id, db)
    framework = get_framework_or_404(framework_id, db)
    if framework.status != "ACTIVE":
        raise HTTPException(status_code=409, detail="Only an active framework can be applied.")
    existing = db.scalar(select(DecisionFramework).where(
        DecisionFramework.decision_id == decision_id,
        DecisionFramework.framework_id == framework_id,
    ))
    if existing:
        raise HTTPException(
            status_code=409,
            detail="This framework has already been applied to the decision.",
        )

    thesis_created = False
    created = 0
    try:
        application = DecisionFramework(
            decision_id=decision_id,
            framework_id=framework_id,
            framework_version=framework.version,
            status="ACTIVE",
        )
        db.add(application)
        db.flush()
        for domain in framework.domains:
            for definition in domain.assertions:
                duplicate = db.scalar(select(Assertion.id).where(
                    Assertion.decision_id == decision_id,
                    Assertion.framework_assertion_id == definition.id,
                ))
                if duplicate:
                    continue
                db.add(Assertion(
                    decision_id=decision_id,
                    statement=definition.statement_template,
                    category=definition.category,
                    confidence=50,
                    importance=definition.default_importance,
                    status="RESEARCHING",
                    origin="FRAMEWORK",
                    burden_of_proof=definition.default_burden_of_proof,
                    reason=definition.rationale,
                    framework_assertion_id=definition.id,
                    applicability="ACTIVE",
                ))
                created += 1
        thesis = db.scalar(select(Thesis).where(Thesis.decision_id == decision_id))
        if payload.create_thesis_if_absent and thesis is None and framework.thesis_template:
            db.add(Thesis(
                decision_id=decision_id,
                statement=resolve_thesis_template(framework.thesis_template, decision),
                objective="Starting template from the applied framework; edit it to define the decision thesis.",
            ))
            thesis_created = True
        db.commit()
    except Exception:
        db.rollback()
        raise

    application = get_decision_framework_record(decision_id, db)
    return FrameworkApplyOut(
        application=application,
        assertions_created=created,
        thesis_created=thesis_created,
    )

@app.patch("/assertions/{assertion_id}/applicability", response_model=AssertionOut)
def update_assertion_applicability(
    assertion_id: int,
    payload: ApplicabilityUpdate,
    db: Session = Depends(get_db),
):
    assertion = get_assertion_or_404(assertion_id, db)
    if assertion.origin != "FRAMEWORK" or assertion.framework_assertion_id is None:
        raise HTTPException(
            status_code=409,
            detail="Applicability can only be changed for framework assertions.",
        )
    definition = db.get(FrameworkAssertion, assertion.framework_assertion_id)
    reason = payload.reason.strip() if payload.reason else None
    if (
        payload.applicability.value == "NOT_APPLICABLE"
        and definition
        and definition.required
        and not reason
    ):
        raise HTTPException(
            status_code=422,
            detail="A reason is required when a required assertion is marked Not Applicable.",
        )
    assertion.applicability = payload.applicability.value
    assertion.applicability_reason = reason
    db.commit()
    return get_assertion_or_404(assertion_id, db)

def build_framework_progress(decision_id: int, db: Session) -> FrameworkProgressOut:
    require_decision(decision_id, db)
    application = get_decision_framework_record(decision_id, db)
    if not application:
        return FrameworkProgressOut(
            framework_applied=False,
            total_framework_assertions=0,
            active_framework_assertions=0,
            completed_framework_assertions=0,
            researching_framework_assertions=0,
            required_assertions=0,
            required_assertions_completed=0,
            not_applicable_assertions=0,
            archived_assertions=0,
            assertions_without_evidence=0,
            framework_progress=None,
            progress_by_domain=[],
        )
    assertions = list(db.scalars(
        select(Assertion)
        .where(
            Assertion.decision_id == decision_id,
            Assertion.origin == "FRAMEWORK",
            Assertion.framework_assertion_id.is_not(None),
        )
        .options(
            selectinload(Assertion.evidence),
            selectinload(Assertion.framework_assertion)
            .selectinload(FrameworkAssertion.domain),
        )
    ).all())
    complete_statuses = {"SUPPORTED", "DISPUTED", "RESOLVED"}
    active = [
        item for item in assertions
        if item.applicability == "ACTIVE"
        and item.status not in {"PROPOSED", "REJECTED"}
    ]
    completed = [item for item in active if item.status in complete_statuses]
    required = [
        item for item in active
        if item.framework_assertion and item.framework_assertion.required
    ]
    domain_rows = []
    for domain in application.framework.domains:
        domain_active = [
            item for item in active
            if item.framework_assertion
            and item.framework_assertion.framework_domain_id == domain.id
        ]
        domain_complete = [
            item for item in domain_active if item.status in complete_statuses
        ]
        domain_rows.append({
            "code": domain.code,
            "name": domain.name,
            "total_active": len(domain_active),
            "completed": len(domain_complete),
            "percentage": (
                round(len(domain_complete) / len(domain_active) * 100, 1)
                if domain_active else None
            ),
        })
    return FrameworkProgressOut(
        framework_applied=True,
        framework_name=application.framework.name,
        framework_version=application.framework_version,
        framework_status=application.status,
        total_framework_assertions=len(assertions),
        active_framework_assertions=len(active),
        completed_framework_assertions=len(completed),
        researching_framework_assertions=sum(
            item.status in {"ACCEPTED", "RESEARCHING"} for item in active
        ),
        required_assertions=len(required),
        required_assertions_completed=sum(
            item.status in complete_statuses for item in required
        ),
        not_applicable_assertions=sum(
            item.applicability == "NOT_APPLICABLE" for item in assertions
        ),
        archived_assertions=sum(
            item.applicability == "ARCHIVED" for item in assertions
        ),
        assertions_without_evidence=sum(not item.evidence for item in active),
        framework_progress=(
            round(len(completed) / len(active) * 100, 1) if active else None
        ),
        progress_by_domain=domain_rows,
    )

@app.get(
    "/decisions/{decision_id}/framework-progress",
    response_model=FrameworkProgressOut,
)
def framework_progress(decision_id: int, db: Session = Depends(get_db)):
    return build_framework_progress(decision_id, db)

def get_assertion_or_404(assertion_id: int, db: Session) -> Assertion:
    assertion = db.scalar(
        select(Assertion)
        .where(Assertion.id == assertion_id)
        .options(
            selectinload(Assertion.evidence),
            selectinload(Assertion.framework_assertion)
            .selectinload(FrameworkAssertion.domain)
            .selectinload(FrameworkDomain.framework),
        )
    )
    if not assertion:
        raise HTTPException(status_code=404, detail="Assertion not found.")
    return assertion

@app.get("/decisions/{decision_id}/thesis", response_model=Optional[ThesisOut])
def get_thesis(decision_id: int, db: Session = Depends(get_db)):
    require_decision(decision_id, db)
    return db.scalar(select(Thesis).where(Thesis.decision_id == decision_id))

@app.put("/decisions/{decision_id}/thesis", response_model=ThesisOut)
def put_thesis(
    decision_id: int, payload: ThesisWrite, db: Session = Depends(get_db)
):
    require_decision(decision_id, db)
    thesis = db.scalar(select(Thesis).where(Thesis.decision_id == decision_id))
    if thesis:
        thesis.statement = payload.statement
        thesis.objective = payload.objective
    else:
        thesis = Thesis(decision_id=decision_id, **payload.model_dump())
        db.add(thesis)
    db.commit()
    db.refresh(thesis)
    return thesis

@app.get(
    "/decisions/{decision_id}/assertions",
    response_model=list[AssertionOut],
)
def list_assertions(decision_id: int, db: Session = Depends(get_db)):
    require_decision(decision_id, db)
    return list(db.scalars(
        select(Assertion)
        .where(
            Assertion.decision_id == decision_id,
            Assertion.status.notin_(["PROPOSED", "REJECTED"]),
        )
        .options(
            selectinload(Assertion.evidence),
            selectinload(Assertion.framework_assertion)
            .selectinload(FrameworkAssertion.domain)
            .selectinload(FrameworkDomain.framework),
        )
        .order_by(Assertion.updated_at.desc())
    ).all())

@app.post(
    "/decisions/{decision_id}/assertions",
    response_model=AssertionOut,
    status_code=201,
)
def create_assertion(
    decision_id: int, payload: AssertionCreate, db: Session = Depends(get_db)
):
    require_decision(decision_id, db)
    assertion = Assertion(decision_id=decision_id, **payload.model_dump())
    db.add(assertion)
    db.commit()
    return get_assertion_or_404(assertion.id, db)

@app.get("/assertions/{assertion_id}", response_model=AssertionOut)
def get_assertion(assertion_id: int, db: Session = Depends(get_db)):
    return get_assertion_or_404(assertion_id, db)

@app.patch("/assertions/{assertion_id}", response_model=AssertionOut)
def update_assertion(
    assertion_id: int, payload: AssertionUpdate, db: Session = Depends(get_db)
):
    assertion = get_assertion_or_404(assertion_id, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(assertion, field, value)
    if assertion.status != "REJECTED":
        assertion.rejected_at = None
    db.commit()
    return get_assertion_or_404(assertion_id, db)

@app.delete("/assertions/{assertion_id}", status_code=204)
def delete_assertion(assertion_id: int, db: Session = Depends(get_db)):
    assertion = get_assertion_or_404(assertion_id, db)
    if assertion.origin == "FRAMEWORK":
        raise HTTPException(
            status_code=409,
            detail="Framework assertions should be archived rather than deleted.",
        )
    db.delete(assertion)
    db.commit()

@app.post(
    "/assertions/{assertion_id}/evidence",
    response_model=EvidenceOut,
    status_code=201,
)
def add_assertion_evidence(
    assertion_id: int, payload: EvidenceCreate, db: Session = Depends(get_db)
):
    get_assertion_or_404(assertion_id, db)
    evidence = Evidence(claim_id=assertion_id, **payload.model_dump())
    db.add(evidence)
    db.commit()
    db.refresh(evidence)
    return evidence

@app.get(
    "/decisions/{decision_id}/assertion-inbox",
    response_model=list[AssertionOut],
)
def assertion_inbox(decision_id: int, db: Session = Depends(get_db)):
    require_decision(decision_id, db)
    return list(db.scalars(
        select(Assertion)
        .where(
            Assertion.decision_id == decision_id,
            Assertion.origin == "BLIP",
            Assertion.status == "PROPOSED",
        )
        .options(selectinload(Assertion.evidence))
        .order_by(Assertion.created_at)
    ).all())

@app.post("/assertions/{assertion_id}/accept", response_model=AssertionOut)
def accept_assertion(assertion_id: int, db: Session = Depends(get_db)):
    assertion = get_assertion_or_404(assertion_id, db)
    if assertion.origin != "BLIP" or assertion.status != "PROPOSED":
        raise HTTPException(
            status_code=409, detail="Only proposed BLIP assertions can be accepted."
        )
    assertion.status = "ACCEPTED"
    assertion.rejected_at = None
    db.commit()
    return get_assertion_or_404(assertion_id, db)

@app.post("/assertions/{assertion_id}/reject", response_model=AssertionOut)
def reject_assertion(assertion_id: int, db: Session = Depends(get_db)):
    assertion = get_assertion_or_404(assertion_id, db)
    if assertion.origin != "BLIP" or assertion.status != "PROPOSED":
        raise HTTPException(
            status_code=409, detail="Only proposed BLIP assertions can be rejected."
        )
    assertion.status = "REJECTED"
    assertion.rejected_at = datetime.utcnow()
    db.commit()
    return get_assertion_or_404(assertion_id, db)

@app.patch("/evidence/{evidence_id}", response_model=EvidenceOut)
def update_evidence(
    evidence_id: int, payload: EvidenceUpdate, db: Session = Depends(get_db)
):
    evidence = db.get(Evidence, evidence_id)
    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(evidence, field, value)
    db.commit()
    db.refresh(evidence)
    return evidence

@app.delete("/evidence/{evidence_id}", status_code=204)
def delete_evidence(evidence_id: int, db: Session = Depends(get_db)):
    evidence = db.get(Evidence, evidence_id)
    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence not found.")
    db.delete(evidence)
    db.commit()

def build_assertion_summary(
    decision_id: int, db: Session
) -> tuple[AssertionSummary, list[Assertion]]:
    require_decision(decision_id, db)
    assertions = list(db.scalars(
        select(Assertion)
        .where(Assertion.decision_id == decision_id)
        .options(selectinload(Assertion.evidence))
    ).all())
    active = [
        assertion for assertion in assertions
        if assertion.status not in {"PROPOSED", "REJECTED"}
        and assertion.applicability == "ACTIVE"
    ]
    importance_weights = {"LOW": 1, "MEDIUM": 2, "HIGH": 3, "CRITICAL": 4}
    total_weight = sum(
        importance_weights[assertion.importance] for assertion in active
    )
    weighted_confidence = (
        round(sum(
            assertion.confidence * importance_weights[assertion.importance]
            for assertion in active
        ) / total_weight, 1)
        if total_weight
        else None
    )
    complete = [
        assertion for assertion in active
        if assertion.status in {"SUPPORTED", "DISPUTED", "RESOLVED"}
    ]
    summary = AssertionSummary(
        total_active_assertions=len(active),
        completed_assertions=len(complete),
        researching_assertions=sum(
            assertion.status in {"ACCEPTED", "RESEARCHING"}
            for assertion in active
        ),
        proposed_blip_suggestions=sum(
            assertion.origin == "BLIP" and assertion.status == "PROPOSED"
            for assertion in assertions
        ),
        rejected_assertions=sum(
            assertion.status == "REJECTED" for assertion in assertions
        ),
        critical_assertions=sum(
            assertion.importance == "CRITICAL" for assertion in active
        ),
        assertions_with_evidence=sum(bool(assertion.evidence) for assertion in active),
        assertions_needing_evidence=sum(
            not assertion.evidence or assertion.status == "RESEARCHING"
            for assertion in active
        ),
        disputed_assertions=sum(
            assertion.status == "DISPUTED" for assertion in active
        ),
        weighted_evidence_confidence=weighted_confidence,
        research_completeness=(
            round(len(complete) / len(active) * 100, 1) if active else None
        ),
    )
    return summary, assertions

@app.get(
    "/decisions/{decision_id}/assertion-summary",
    response_model=AssertionSummary,
)
def assertion_summary(decision_id: int, db: Session = Depends(get_db)):
    return build_assertion_summary(decision_id, db)[0]

# Sprint 2 compatibility routes. They share the same durable records and
# delegate to the canonical assertion logic.
LEGACY_STATUS_MAP = {
    "OPEN": "RESEARCHING",
    "NEEDS_EVIDENCE": "RESEARCHING",
    "SUPPORTED": "SUPPORTED",
    "DISPUTED": "DISPUTED",
}

@app.get("/decisions/{decision_id}/claims", response_model=list[ClaimOut])
def list_claims(decision_id: int, db: Session = Depends(get_db)):
    return list_assertions(decision_id, db)

@app.post("/decisions/{decision_id}/claims", response_model=ClaimOut, status_code=201)
def create_claim(decision_id: int, payload: ClaimCreate, db: Session = Depends(get_db)):
    canonical = AssertionCreate(
        **payload.model_dump(exclude={"status"}),
        status=LEGACY_STATUS_MAP[payload.status.value],
    )
    return create_assertion(decision_id, canonical, db)

@app.get("/claims/{claim_id}", response_model=ClaimOut)
def get_claim(claim_id: int, db: Session = Depends(get_db)):
    return get_assertion_or_404(claim_id, db)

@app.patch("/claims/{claim_id}", response_model=ClaimOut)
def update_claim(claim_id: int, payload: ClaimUpdate, db: Session = Depends(get_db)):
    values = payload.model_dump(exclude_unset=True)
    if "status" in values:
        values["status"] = LEGACY_STATUS_MAP[values["status"].value]
    return update_assertion(claim_id, AssertionUpdate(**values), db)

@app.delete("/claims/{claim_id}", status_code=204)
def delete_claim(claim_id: int, db: Session = Depends(get_db)):
    return delete_assertion(claim_id, db)

@app.post("/claims/{claim_id}/evidence", response_model=EvidenceOut, status_code=201)
def add_evidence(claim_id: int, payload: EvidenceCreate, db: Session = Depends(get_db)):
    return add_assertion_evidence(claim_id, payload, db)

@app.get("/decisions/{decision_id}/evidence-summary")
def evidence_summary(decision_id: int, db: Session = Depends(get_db)):
    summary, assertions = build_assertion_summary(decision_id, db)
    active = [
        item for item in assertions
        if item.status not in {"PROPOSED", "REJECTED"}
        and item.applicability == "ACTIVE"
    ]
    return {
        "total_claims": len(active),
        "claims_with_evidence": sum(bool(item.evidence) for item in active),
        "claims_needing_evidence": sum(
            not item.evidence or item.status == "RESEARCHING" for item in active
        ),
        "supported_claims": sum(item.status == "SUPPORTED" for item in active),
        "disputed_claims": sum(item.status == "DISPUTED" for item in active),
        "weighted_evidence_confidence": summary.weighted_evidence_confidence,
    }

def build_market_payload(decision: Decision, answers: list[MarketAnswer]) -> MarketIntelligenceOut:
    total_weight = sum(a.question.weight for a in answers) or 1
    answered_weight = sum(a.question.weight for a in answers if a.answer.strip())
    evidence_weight = sum(
        a.question.weight for a in answers
        if a.answer.strip() and (a.evidence_note.strip() or a.source_url.strip())
    )
    confidence_weight = sum(
        a.question.weight * (a.confidence / 100)
        for a in answers if a.answer.strip()
    )

    completion = round(answered_weight / total_weight * 100, 1)
    evidence_coverage = round(evidence_weight / total_weight * 100, 1)
    confidence = round(confidence_weight / total_weight * 100, 1)

    if completion >= 80 and evidence_coverage >= 65 and confidence >= 60:
        gate_status = "READY"
        gate_message = "The market is sufficiently understood to progress to Area Intelligence."
    elif completion >= 50:
        gate_status = "DEVELOPING"
        gate_message = "The market picture is developing, but material evidence gaps remain."
    else:
        gate_status = "NOT_READY"
        gate_message = "Complete the priority market questions before progressing."

    questions = [
        MarketQuestionOut(
            id=a.question.id,
            code=a.question.code,
            section=a.question.section,
            prompt=a.question.prompt,
            guidance=a.question.guidance,
            answer_type=a.question.answer_type,
            weight=a.question.weight,
            required=a.question.required,
            answer=a.answer,
            evidence_note=a.evidence_note,
            source_url=a.source_url,
            confidence=a.confidence,
            updated_at=a.updated_at,
        )
        for a in answers
    ]

    return MarketIntelligenceOut(
        decision_id=decision.id,
        target_market=decision.target_market,
        questions=questions,
        completion=completion,
        evidence_coverage=evidence_coverage,
        confidence=confidence,
        gate_status=gate_status,
        gate_message=gate_message,
        answered_count=sum(1 for a in answers if a.answer.strip()),
        total_count=len(answers),
    )

@app.get("/decisions/{decision_id}/market", response_model=MarketIntelligenceOut)
def get_market_intelligence(decision_id: int, db: Session = Depends(get_db)):
    decision = db.get(Decision, decision_id)
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found.")

    ensure_answers(db, decision)
    stmt = (
        select(MarketAnswer)
        .where(MarketAnswer.decision_id == decision_id)
        .options(selectinload(MarketAnswer.question))
        .join(MarketQuestion)
        .order_by(MarketQuestion.sort_order)
    )
    answers = list(db.scalars(stmt).all())
    return build_market_payload(decision, answers)

@app.put("/decisions/{decision_id}/market/{question_id}", response_model=MarketIntelligenceOut)
def update_market_answer(
    decision_id: int,
    question_id: int,
    payload: MarketAnswerUpdate,
    db: Session = Depends(get_db),
):
    decision = db.get(Decision, decision_id)
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found.")

    answer = db.scalar(
        select(MarketAnswer).where(
            MarketAnswer.decision_id == decision_id,
            MarketAnswer.question_id == question_id,
        )
    )
    if not answer:
        raise HTTPException(status_code=404, detail="Market question not found.")

    answer.answer = payload.answer.strip()
    answer.evidence_note = payload.evidence_note.strip()
    answer.source_url = payload.source_url.strip()
    answer.confidence = payload.confidence
    db.commit()

    stmt = (
        select(MarketAnswer)
        .where(MarketAnswer.decision_id == decision_id)
        .options(selectinload(MarketAnswer.question))
        .join(MarketQuestion)
        .order_by(MarketQuestion.sort_order)
    )
    answers = list(db.scalars(stmt).all())
    return build_market_payload(decision, answers)
