import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Decision


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    with testing_session() as db:
        decision = Decision(
            code="TEST-001",
            title="Test decision",
            question="Should this decision proceed?",
            target_market="Test market",
        )
        db.add(decision)
        db.commit()
        db.refresh(decision)
        decision_id = decision.id

    def override_get_db():
        with testing_session() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client, decision_id
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def create_claim(client, decision_id, **overrides):
    payload = {
        "statement": "The target market can sustain the concept.",
        "category": "MARKET",
        "confidence": 60,
        "importance": "HIGH",
        "status": "NEEDS_EVIDENCE",
        **overrides,
    }
    return client.post(f"/decisions/{decision_id}/claims", json=payload)


def add_evidence(client, claim_id, position):
    return client.post(
        f"/claims/{claim_id}/evidence",
        json={
            "title": f"{position.title()} evidence",
            "source_name": "Verified source",
            "evidence_type": "INDUSTRY",
            "position": position,
            "quality": "HIGH",
            "notes": "Evidence note.",
        },
    )


def test_creating_claim(client):
    test_client, decision_id = client
    response = create_claim(test_client, decision_id)
    assert response.status_code == 201
    assert response.json()["confidence"] == 60
    assert response.json()["evidence"] == []


@pytest.mark.parametrize("confidence", [-1, 101])
def test_rejects_out_of_range_confidence(client, confidence):
    test_client, decision_id = client
    response = create_claim(test_client, decision_id, confidence=confidence)
    assert response.status_code == 422
    assert "confidence" in response.text


def test_adds_supporting_and_contradicting_evidence(client):
    test_client, decision_id = client
    claim_id = create_claim(test_client, decision_id).json()["id"]

    supporting = add_evidence(test_client, claim_id, "SUPPORTS")
    contradicting = add_evidence(test_client, claim_id, "CONTRADICTS")

    assert supporting.status_code == 201
    assert supporting.json()["position"] == "SUPPORTS"
    assert contradicting.status_code == 201
    assert contradicting.json()["position"] == "CONTRADICTS"


def test_retrieves_claim_with_evidence(client):
    test_client, decision_id = client
    claim_id = create_claim(test_client, decision_id).json()["id"]
    add_evidence(test_client, claim_id, "SUPPORTS")

    response = test_client.get(f"/claims/{claim_id}")

    assert response.status_code == 200
    assert len(response.json()["evidence"]) == 1
    assert response.json()["evidence"][0]["source_name"] == "Verified source"


def test_evidence_summary_weighted_confidence(client):
    test_client, decision_id = client
    create_claim(test_client, decision_id, confidence=20, importance="LOW")
    create_claim(test_client, decision_id, confidence=80, importance="HIGH")

    response = test_client.get(f"/decisions/{decision_id}/evidence-summary")

    assert response.status_code == 200
    assert response.json()["total_claims"] == 2
    assert response.json()["weighted_evidence_confidence"] == 65.0


def test_deleting_evidence(client):
    test_client, decision_id = client
    claim_id = create_claim(test_client, decision_id).json()["id"]
    evidence_id = add_evidence(test_client, claim_id, "SUPPORTS").json()["id"]

    assert test_client.delete(f"/evidence/{evidence_id}").status_code == 204
    assert test_client.get(f"/claims/{claim_id}").json()["evidence"] == []


def test_invalid_decision_id(client):
    test_client, _ = client
    response = test_client.get("/decisions/999999/claims")
    assert response.status_code == 404
    assert response.json()["detail"] == "Decision not found."


def test_invalid_claim_id(client):
    test_client, _ = client
    assert test_client.get("/claims/999999").status_code == 404
    response = add_evidence(test_client, 999999, "SUPPORTS")
    assert response.status_code == 404
    assert response.json()["detail"] == "Claim not found."


def test_rejects_blank_claim_and_invalid_enum(client):
    test_client, decision_id = client
    blank = create_claim(test_client, decision_id, statement="   ")
    invalid = create_claim(test_client, decision_id, category="UNKNOWN")

    assert blank.status_code == 422
    assert "statement" in blank.text
    assert invalid.status_code == 422
    assert "category" in invalid.text


def test_rejects_blank_evidence_fields(client):
    test_client, decision_id = client
    claim_id = create_claim(test_client, decision_id).json()["id"]
    response = test_client.post(
        f"/claims/{claim_id}/evidence",
        json={
            "title": " ",
            "source_name": "",
            "evidence_type": "OTHER",
            "position": "NEUTRAL",
            "quality": "MEDIUM",
        },
    )

    assert response.status_code == 422
    assert "title" in response.text
    assert "source_name" in response.text
