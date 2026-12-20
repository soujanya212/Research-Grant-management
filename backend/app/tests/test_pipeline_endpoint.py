import pytest
from app.models.database import SessionLocal, PipelineRunModel
from app.routes.coordinator import get_funding_pipeline, move_pipeline_card, MoveCardRequest


@pytest.fixture(scope="module")
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_get_funding_pipeline_returns_five_stages(db_session):
    """Verify funding pipeline aggregates real records into the 5 Kanban stages."""
    result = get_funding_pipeline(department=None, agency=None, db=db_session)
    assert "total_cards" in result
    assert "cards" in result
    assert result["total_cards"] > 0

    stages = set(card["stage"] for card in result["cards"])
    expected_stages = {"discovered", "drafting", "compliance", "review", "submitted"}
    for st in expected_stages:
        assert st in stages, f"Stage {st} missing from pipeline cards"

    # Verify card structure
    sample = result["cards"][0]
    assert "id" in sample
    assert "title" in sample
    assert "piName" in sample
    assert "amountLakhs" in sample
    assert "deadlineDays" in sample
    assert "compliance" in sample
    assert "percentage" in sample["compliance"]


def test_move_pipeline_card(db_session):
    """Verify proposal card can transition between stages."""
    # Find a run in review or drafting
    run = db_session.query(PipelineRunModel).first()
    assert run is not None

    req = MoveCardRequest(card_id=run.run_id, target_stage="compliance", actor="Dean R&D Test")
    move_res = move_pipeline_card(request=req, db=db_session)
    assert move_res["success"] is True
    assert move_res["new_stage"] == "compliance"
