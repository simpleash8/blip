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


def create_assertion(client, decision_id, **overrides):
    payload = {
        "statement": "The target market can sustain the concept.",
        "category": "MARKET",
        "confidence": 60,
        "importance": "HIGH",
        "status": "RESEARCHING",
        **overrides,
    }
    return client.post(f"/decisions/{decision_id}/assertions", json=payload)


def add_evidence(client, assertion_id, position):
    return client.post(
        f"/assertions/{assertion_id}/evidence",
        json={
            "title": f"{position.title()} evidence",
            "source_name": "Verified source",
            "evidence_type": "INDUSTRY",
            "position": position,
            "quality": "HIGH",
            "notes": "Evidence note.",
        },
    )


def test_creating_assertion(client):
    test_client, decision_id = client
    response = create_assertion(test_client, decision_id)
    assert response.status_code == 201
    assert response.json()["confidence"] == 60
    assert response.json()["evidence"] == []


@pytest.mark.parametrize("confidence", [-1, 101])
def test_rejects_out_of_range_confidence(client, confidence):
    test_client, decision_id = client
    response = create_assertion(test_client, decision_id, confidence=confidence)
    assert response.status_code == 422
    assert "confidence" in response.text


def test_adds_supporting_and_contradicting_evidence(client):
    test_client, decision_id = client
    assertion_id = create_assertion(test_client, decision_id).json()["id"]

    supporting = add_evidence(test_client, assertion_id, "SUPPORTS")
    contradicting = add_evidence(test_client, assertion_id, "CONTRADICTS")

    assert supporting.status_code == 201
    assert supporting.json()["position"] == "SUPPORTS"
    assert contradicting.status_code == 201
    assert contradicting.json()["position"] == "CONTRADICTS"


def test_retrieves_assertion_with_evidence(client):
    test_client, decision_id = client
    assertion_id = create_assertion(test_client, decision_id).json()["id"]
    add_evidence(test_client, assertion_id, "SUPPORTS")

    response = test_client.get(f"/assertions/{assertion_id}")

    assert response.status_code == 200
    assert len(response.json()["evidence"]) == 1
    assert response.json()["evidence"][0]["source_name"] == "Verified source"


def test_evidence_summary_weighted_confidence(client):
    test_client, decision_id = client
    create_assertion(test_client, decision_id, confidence=20, importance="LOW")
    create_assertion(test_client, decision_id, confidence=80, importance="HIGH")

    response = test_client.get(f"/decisions/{decision_id}/assertion-summary")

    assert response.status_code == 200
    assert response.json()["total_active_assertions"] == 2
    assert response.json()["weighted_evidence_confidence"] == 65.0


def test_deleting_evidence(client):
    test_client, decision_id = client
    assertion_id = create_assertion(test_client, decision_id).json()["id"]
    evidence_id = add_evidence(test_client, assertion_id, "SUPPORTS").json()["id"]

    assert test_client.delete(f"/evidence/{evidence_id}").status_code == 204
    assert test_client.get(f"/assertions/{assertion_id}").json()["evidence"] == []


def test_invalid_decision_id(client):
    test_client, _ = client
    response = test_client.get("/decisions/999999/assertions")
    assert response.status_code == 404
    assert response.json()["detail"] == "Decision not found."


def test_invalid_assertion_id(client):
    test_client, _ = client
    assert test_client.get("/assertions/999999").status_code == 404
    response = add_evidence(test_client, 999999, "SUPPORTS")
    assert response.status_code == 404
    assert response.json()["detail"] == "Assertion not found."


def test_rejects_blank_assertion_and_invalid_enum(client):
    test_client, decision_id = client
    blank = create_assertion(test_client, decision_id, statement="   ")
    invalid = create_assertion(test_client, decision_id, category="UNKNOWN")

    assert blank.status_code == 422
    assert "statement" in blank.text
    assert invalid.status_code == 422
    assert "category" in invalid.text


def test_rejects_blank_evidence_fields(client):
    test_client, decision_id = client
    assertion_id = create_assertion(test_client, decision_id).json()["id"]
    response = test_client.post(
        f"/assertions/{assertion_id}/evidence",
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


def test_creates_and_updates_thesis(client):
    test_client, decision_id = client
    created = test_client.put(
        f"/decisions/{decision_id}/thesis",
        json={"statement": "The first thesis.", "objective": "Test the proposition."},
    )
    updated = test_client.put(
        f"/decisions/{decision_id}/thesis",
        json={"statement": "The revised thesis.", "objective": None},
    )

    assert created.status_code == 200
    assert updated.status_code == 200
    assert updated.json()["id"] == created.json()["id"]
    assert test_client.get(
        f"/decisions/{decision_id}/thesis"
    ).json()["statement"] == "The revised thesis."


def test_rejects_blank_thesis_and_invalid_decision(client):
    test_client, decision_id = client
    blank = test_client.put(
        f"/decisions/{decision_id}/thesis", json={"statement": "   "}
    )
    missing = test_client.put(
        "/decisions/999999/thesis", json={"statement": "Valid statement"}
    )

    assert blank.status_code == 422
    assert "thesis statement" in blank.text
    assert missing.status_code == 404


def test_creates_user_assertion_with_defaults(client):
    test_client, decision_id = client
    response = test_client.post(
        f"/decisions/{decision_id}/assertions",
        json={"statement": "A user assertion."},
    )

    assert response.status_code == 201
    assert response.json()["origin"] == "USER"
    assert response.json()["burden_of_proof"] == "MEDIUM"
    assert response.json()["confidence"] == 50
    assert response.json()["importance"] == "MEDIUM"
    assert response.json()["status"] == "RESEARCHING"


def proposed_blip_assertion(test_client, decision_id):
    return test_client.post(
        f"/decisions/{decision_id}/assertions",
        json={
            "statement": "A provisional matter to investigate.",
            "origin": "BLIP",
            "status": "PROPOSED",
            "reason": "Suggested to test a material assumption.",
            "burden_of_proof": "HIGH",
        },
    )


def test_edits_and_accepts_proposed_blip_assertion(client):
    test_client, decision_id = client
    proposed = proposed_blip_assertion(test_client, decision_id)
    assertion_id = proposed.json()["id"]
    edited = test_client.patch(
        f"/assertions/{assertion_id}",
        json={
            "statement": "An edited provisional matter to investigate.",
            "reason": "Edited before acceptance.",
            "importance": "HIGH",
            "burden_of_proof": "CRITICAL",
        },
    )
    accepted = test_client.post(f"/assertions/{assertion_id}/accept")

    assert proposed.status_code == 201
    assert edited.json()["statement"].startswith("An edited")
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "ACCEPTED"
    assert accepted.json()["origin"] == "BLIP"
    assert test_client.get(
        f"/decisions/{decision_id}/assertion-inbox"
    ).json() == []


def test_rejects_proposed_assertion_without_deletion(client):
    test_client, decision_id = client
    assertion_id = proposed_blip_assertion(test_client, decision_id).json()["id"]

    rejected = test_client.post(f"/assertions/{assertion_id}/reject")
    detail = test_client.get(f"/assertions/{assertion_id}")

    assert rejected.status_code == 200
    assert rejected.json()["status"] == "REJECTED"
    assert rejected.json()["rejected_at"] is not None
    assert detail.status_code == 200
    assert detail.json()["origin"] == "BLIP"


def test_validates_burden_of_proof(client):
    test_client, decision_id = client
    response = test_client.post(
        f"/decisions/{decision_id}/assertions",
        json={"statement": "Invalid burden.", "burden_of_proof": "EXTREME"},
    )
    assert response.status_code == 422
    assert "burden_of_proof" in response.text


def test_research_completeness_and_summary_counts(client):
    test_client, decision_id = client
    create_assertion(test_client, decision_id, status="SUPPORTED", importance="CRITICAL")
    create_assertion(test_client, decision_id, status="DISPUTED")
    create_assertion(test_client, decision_id, status="RESEARCHING")
    proposed_blip_assertion(test_client, decision_id)
    rejected_id = proposed_blip_assertion(test_client, decision_id).json()["id"]
    test_client.post(f"/assertions/{rejected_id}/reject")

    summary = test_client.get(
        f"/decisions/{decision_id}/assertion-summary"
    ).json()

    assert summary["total_active_assertions"] == 3
    assert summary["completed_assertions"] == 2
    assert summary["researching_assertions"] == 1
    assert summary["research_completeness"] == pytest.approx(66.7)
    assert summary["proposed_blip_suggestions"] == 1
    assert summary["rejected_assertions"] == 1
    assert summary["critical_assertions"] == 1
    assert summary["assertions_needing_evidence"] == 3
    assert summary["weighted_evidence_confidence"] == 60.0


def test_null_completeness_with_no_active_assertions(client):
    test_client, decision_id = client
    proposed_blip_assertion(test_client, decision_id)
    summary = test_client.get(
        f"/decisions/{decision_id}/assertion-summary"
    ).json()
    assert summary["total_active_assertions"] == 0
    assert summary["research_completeness"] is None


def test_legacy_claim_routes_map_status_and_share_records(client):
    test_client, decision_id = client
    legacy = test_client.post(
        f"/decisions/{decision_id}/claims",
        json={
            "statement": "Legacy assertion record.",
            "status": "NEEDS_EVIDENCE",
        },
    )
    assertion_id = legacy.json()["id"]

    assert legacy.status_code == 201
    assert legacy.json()["status"] == "RESEARCHING"
    assert test_client.get(f"/assertions/{assertion_id}").status_code == 200
    assert len(test_client.get(f"/decisions/{decision_id}/claims").json()) == 1
