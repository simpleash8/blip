import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import (
    Assertion, Decision, DecisionFramework, Evidence, Framework,
    FrameworkAssertion, FrameworkDomain, Thesis,
)
from app.seed import ensure_framework_library


@pytest.fixture()
def framework_client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    testing_session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)
    with testing_session() as db:
        framework = ensure_framework_library(db)
        decision = Decision(
            code="FRAMEWORK-TEST",
            title="Framework test decision",
            question="Should the concept expand?",
            concept="Test Concept",
            target_market="Test Market",
        )
        db.add(decision)
        db.commit()
        db.refresh(decision)
        values = (decision.id, framework.id)

    def override_get_db():
        with testing_session() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, values, testing_session
    app.dependency_overrides.clear()


def apply(client, decision_id, framework_id):
    return client.post(
        f"/decisions/{decision_id}/frameworks/{framework_id}/apply",
        json={"create_thesis_if_absent": True},
    )


def test_lists_and_retrieves_seeded_framework(framework_client):
    client, (_, framework_id), _ = framework_client
    listing = client.get("/frameworks")
    assert listing.status_code == 200
    assert listing.json()[0]["name"] == "Premium Steakhouse Expansion"
    assert listing.json()[0]["domain_count"] == 5
    assert listing.json()[0]["assertion_count"] == 31
    detail = client.get(f"/frameworks/{framework_id}")
    assert detail.status_code == 200
    assert len(detail.json()["domains"]) == 5
    assert sum(len(item["assertions"]) for item in detail.json()["domains"]) == 31


def test_applies_framework_and_instantiates_definitions(framework_client):
    client, (decision_id, framework_id), session_factory = framework_client
    response = apply(client, decision_id, framework_id)
    assert response.status_code == 201
    assert response.json()["assertions_created"] == 31
    assertions = client.get(f"/decisions/{decision_id}/assertions").json()
    assert len(assertions) == 31
    assert all(item["origin"] == "FRAMEWORK" for item in assertions)
    assert all(item["status"] == "RESEARCHING" for item in assertions)
    assert all(item["confidence"] == 50 for item in assertions)
    assert all(item["framework_assertion_id"] for item in assertions)
    assert all(item["evidence"] == [] for item in assertions)
    with session_factory() as db:
        instance = db.scalar(select(Assertion).where(Assertion.decision_id == decision_id))
        definition = db.get(FrameworkAssertion, instance.framework_assertion_id)
        assert instance.importance == definition.default_importance
        assert instance.burden_of_proof == definition.default_burden_of_proof
        assert db.scalar(select(func.count(Evidence.id))) == 0


def test_duplicate_application_is_blocked_without_duplicates(framework_client):
    client, (decision_id, framework_id), session_factory = framework_client
    assert apply(client, decision_id, framework_id).status_code == 201
    duplicate = apply(client, decision_id, framework_id)
    assert duplicate.status_code == 409
    assert "already been applied" in duplicate.json()["detail"]
    with session_factory() as db:
        assert db.scalar(select(func.count(DecisionFramework.id))) == 1
        assert db.scalar(select(func.count(Assertion.id)).where(
            Assertion.decision_id == decision_id,
            Assertion.origin == "FRAMEWORK",
        )) == 31


def test_preserves_existing_thesis_user_and_blip_assertions(framework_client):
    client, (decision_id, framework_id), session_factory = framework_client
    with session_factory() as db:
        db.add(Thesis(decision_id=decision_id, statement="User-edited thesis"))
        db.add_all([
            Assertion(decision_id=decision_id, statement="User assertion", origin="USER"),
            Assertion(
                decision_id=decision_id, statement="BLIP assertion",
                origin="BLIP", status="PROPOSED",
            ),
        ])
        db.commit()
    assert apply(client, decision_id, framework_id).status_code == 201
    assert client.get(f"/decisions/{decision_id}/thesis").json()["statement"] == "User-edited thesis"
    with session_factory() as db:
        assert db.scalar(select(func.count(Assertion.id)).where(
            Assertion.decision_id == decision_id,
            Assertion.origin == "USER",
        )) == 1
        assert db.scalar(select(func.count(Assertion.id)).where(
            Assertion.decision_id == decision_id,
            Assertion.origin == "BLIP",
        )) == 1


def test_creates_resolved_thesis_template_only_when_absent(framework_client):
    client, (decision_id, framework_id), _ = framework_client
    response = apply(client, decision_id, framework_id)
    assert response.json()["thesis_created"] is True
    thesis = client.get(f"/decisions/{decision_id}/thesis").json()
    assert "Test Concept" in thesis["statement"]
    assert "Test Market" in thesis["statement"]
    assert "Starting template" in thesis["objective"]


def test_not_applicable_requires_reason_and_changes_progress(framework_client):
    client, (decision_id, framework_id), _ = framework_client
    apply(client, decision_id, framework_id)
    assertions = client.get(f"/decisions/{decision_id}/assertions").json()
    required = next(item for item in assertions if item["framework_required"])
    missing = client.patch(
        f"/assertions/{required['id']}/applicability",
        json={"applicability": "NOT_APPLICABLE", "reason": None},
    )
    assert missing.status_code == 422
    changed = client.patch(
        f"/assertions/{required['id']}/applicability",
        json={"applicability": "NOT_APPLICABLE", "reason": "Outside this decision scope."},
    )
    assert changed.status_code == 200
    assert changed.json()["applicability"] == "NOT_APPLICABLE"
    progress = client.get(f"/decisions/{decision_id}/framework-progress").json()
    assert progress["active_framework_assertions"] == 30
    assert progress["not_applicable_assertions"] == 1
    summary = client.get(f"/decisions/{decision_id}/assertion-summary").json()
    assert summary["total_active_assertions"] == 30


def test_framework_and_domain_progress_counts(framework_client):
    client, (decision_id, framework_id), _ = framework_client
    apply(client, decision_id, framework_id)
    assertions = client.get(f"/decisions/{decision_id}/assertions").json()
    market = [item for item in assertions if item["framework_domain"] == "Market"]
    for assertion in market[:2]:
        client.patch(f"/assertions/{assertion['id']}", json={"status": "SUPPORTED"})
    progress = client.get(f"/decisions/{decision_id}/framework-progress").json()
    assert progress["total_framework_assertions"] == 31
    assert progress["completed_framework_assertions"] == 2
    assert progress["framework_progress"] == pytest.approx(6.5, abs=0.1)
    market_progress = next(item for item in progress["progress_by_domain"] if item["code"] == "MARKET")
    assert market_progress == {
        "code": "MARKET", "name": "Market", "total_active": 7,
        "completed": 2, "percentage": 28.6,
    }
    assert progress["required_assertions"] > 0
    assert progress["required_assertions_completed"] == 2


def test_null_progress_without_applied_framework(framework_client):
    client, (decision_id, _), _ = framework_client
    progress = client.get(f"/decisions/{decision_id}/framework-progress")
    assert progress.status_code == 200
    assert progress.json()["framework_applied"] is False
    assert progress.json()["framework_progress"] is None


def test_invalid_ids_do_not_create_partial_application(framework_client):
    client, (decision_id, framework_id), session_factory = framework_client
    assert apply(client, 999999, framework_id).status_code == 404
    assert apply(client, decision_id, 999999).status_code == 404
    with session_factory() as db:
        assert db.scalar(select(func.count(DecisionFramework.id))) == 0
        assert db.scalar(select(func.count(Assertion.id))) == 0


def test_seed_is_deterministic(framework_client):
    _, (_, framework_id), session_factory = framework_client
    with session_factory() as db:
        ensure_framework_library(db)
        ensure_framework_library(db)
        assert db.scalar(select(func.count(Framework.id))) == 1
        assert db.scalar(select(func.count(FrameworkDomain.id)).where(
            FrameworkDomain.framework_id == framework_id
        )) == 5
        assert db.scalar(select(func.count(FrameworkAssertion.id))) == 31
