import os
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .database import Base, SessionLocal, engine, get_db
from .models import Action, Claim, Decision, Evidence, MarketAnswer, MarketQuestion
from .schemas import (
    ClaimCreate,
    ClaimOut,
    ClaimUpdate,
    DecisionCreate,
    DecisionSummary,
    DecisionWorkspace,
    EvidenceCreate,
    EvidenceOut,
    EvidenceSummary,
    EvidenceUpdate,
    MarketAnswerUpdate,
    MarketIntelligenceOut,
    MarketQuestionOut,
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
    with SessionLocal() as db:
        seed_database(db)
    yield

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
        .options(selectinload(Decision.actions), selectinload(Decision.blockers))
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
        workflow=workflow,
        next_best_action=actions[0] if actions else None,
        blockers=blockers,
        recommendation=recommendation,
        confidence_explanation=f"{decision.confidence:.0f}% of the current conclusion is supported by sufficiently credible evidence.",
        readiness_explanation=f"{decision.readiness:.0f}% of the evidence required for a responsible decision is complete.",
    )

def get_claim_or_404(claim_id: int, db: Session) -> Claim:
    claim = db.scalar(
        select(Claim)
        .where(Claim.id == claim_id)
        .options(selectinload(Claim.evidence))
    )
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    return claim

@app.get("/decisions/{decision_id}/claims", response_model=list[ClaimOut])
def list_claims(decision_id: int, db: Session = Depends(get_db)):
    if not db.get(Decision, decision_id):
        raise HTTPException(status_code=404, detail="Decision not found.")
    return list(db.scalars(
        select(Claim)
        .where(Claim.decision_id == decision_id)
        .options(selectinload(Claim.evidence))
        .order_by(Claim.updated_at.desc())
    ).all())

@app.post("/decisions/{decision_id}/claims", response_model=ClaimOut, status_code=201)
def create_claim(decision_id: int, payload: ClaimCreate, db: Session = Depends(get_db)):
    if not db.get(Decision, decision_id):
        raise HTTPException(status_code=404, detail="Decision not found.")
    claim = Claim(decision_id=decision_id, **payload.model_dump())
    db.add(claim)
    db.commit()
    return get_claim_or_404(claim.id, db)

@app.get("/claims/{claim_id}", response_model=ClaimOut)
def get_claim(claim_id: int, db: Session = Depends(get_db)):
    return get_claim_or_404(claim_id, db)

@app.patch("/claims/{claim_id}", response_model=ClaimOut)
def update_claim(claim_id: int, payload: ClaimUpdate, db: Session = Depends(get_db)):
    claim = get_claim_or_404(claim_id, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(claim, field, value)
    db.commit()
    return get_claim_or_404(claim_id, db)

@app.delete("/claims/{claim_id}", status_code=204)
def delete_claim(claim_id: int, db: Session = Depends(get_db)):
    claim = get_claim_or_404(claim_id, db)
    db.delete(claim)
    db.commit()

@app.post("/claims/{claim_id}/evidence", response_model=EvidenceOut, status_code=201)
def add_evidence(claim_id: int, payload: EvidenceCreate, db: Session = Depends(get_db)):
    get_claim_or_404(claim_id, db)
    evidence = Evidence(claim_id=claim_id, **payload.model_dump())
    db.add(evidence)
    db.commit()
    db.refresh(evidence)
    return evidence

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

@app.get("/decisions/{decision_id}/evidence-summary", response_model=EvidenceSummary)
def evidence_summary(decision_id: int, db: Session = Depends(get_db)):
    if not db.get(Decision, decision_id):
        raise HTTPException(status_code=404, detail="Decision not found.")
    claims = list(db.scalars(
        select(Claim)
        .where(Claim.decision_id == decision_id)
        .options(selectinload(Claim.evidence))
    ).all())
    importance_weights = {"LOW": 1, "MEDIUM": 2, "HIGH": 3, "CRITICAL": 4}
    total_weight = sum(importance_weights[claim.importance] for claim in claims)
    weighted_confidence = (
        round(sum(
            claim.confidence * importance_weights[claim.importance]
            for claim in claims
        ) / total_weight, 1)
        if total_weight
        else None
    )
    return EvidenceSummary(
        total_claims=len(claims),
        claims_with_evidence=sum(bool(claim.evidence) for claim in claims),
        claims_needing_evidence=sum(
            claim.status == "NEEDS_EVIDENCE" for claim in claims
        ),
        supported_claims=sum(claim.status == "SUPPORTED" for claim in claims),
        disputed_claims=sum(claim.status == "DISPUTED" for claim in claims),
        weighted_evidence_confidence=weighted_confidence,
    )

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
