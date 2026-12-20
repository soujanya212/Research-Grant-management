"""
End-to-End (E2E) Test Suite for Dean R&D Research Grant Management System (Prompt 10).
Validates:
1. Full hybrid pipeline execution:
   sequential intake gate -> parallel (Funding + Literature) -> drafting ->
   parallel (Budget + Compliance) -> packaging -> validation -> human gate ->
   publish -> dashboard.
2. Checkpoint recording after every stage.
3. Crash simulation and state resumption from checkpoint without duplicate execution.
4. Server-Sent Events (SSE) live streaming over /runs/{id}/events with agent, status, duration, tokens.
5. Real faculty demo case from publications table (Dr. Amit V. Kachavimath, CSE Department).
6. Non-negotiable human approval gate and consent guardrails.
"""

import os
import io
import json
import zipfile
import asyncio
import pytest
import httpx
from httpx import ASGITransport

from app.main import app
from app.models.database import (
    init_db,
    SessionLocal,
    PipelineRunModel,
    RunCheckpointModel,
    GovernedPublicationModel,
)
from app.core.coordinator import coordinator
from app.core.events import event_broadcaster
from app.core.llm import MockProvider
from app.agents.contracts import (
    FacultyIntakeInput,
    HumanReviewDecision,
)


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()


@pytest.fixture
def real_cse_faculty_intake():
    """
    Demo case taken from real faculty profile in publications table:
    Dr. Amit V. Kachavimath (fac_amit-v-kachavimath), CSE Department.
    Publications include:
    - Pub ID 157226: 'A Hybrid Deep Learning Model with Consensus-Based Feature Selection for DDoS Attack Detection'
    - Pub ID 157227: 'An Efficient DDoS Attack Detection in SDN using Multi-Feature Selection'
    """
    return FacultyIntakeInput(
        faculty_id="fac_amit-v-kachavimath",
        faculty_name="Dr. Amit V. Kachavimath",
        department="CSE",
        research_area="Software-Defined Network DDoS Defense using Deep Learning",
        technology_areas=[
            "Software-Defined Networking",
            "Deep Learning",
            "Cybersecurity",
            "Denial-of-service attack",
        ],
        target_scheme="ANRF_CRG",
        project_title_hint="Autonomous Edge-Bounded DDoS Mitigation in Campus SDN Fabrics",
        has_industry_partner=False,
        consent_given=True,
    )


# ==============================================================================
# 1. Full Hybrid Pipeline Execution End-to-End
# ==============================================================================
def test_e2e_full_hybrid_pipeline_with_real_faculty(real_cse_faculty_intake):
    """
    Execute full pipeline end-to-end:
    intake -> parallel(discovery + literature) -> drafting -> parallel(budget + compliance)
    -> packaging -> validation -> human gate -> publish -> dashboard.
    """
    # Force mock LLM provider for deterministic offline execution
    coordinator.llm = MockProvider()

    # Execute full pipeline with automatic institutional sign-off
    result = asyncio.run(coordinator.run_async(real_cse_faculty_intake, auto_approve=True))

    # 1. Pipeline Completion Asserts
    assert result["status"] == "PUBLISHED"
    assert result["current_step"] == "published_dashboard"
    assert result["validation_passed"] is True
    assert result["gate_status"] in ["PASSED", "SELF_HEALED"]
    assert result["tokens_used"] > 0

    # 2. Financial & Scheme Asserts (INR Lakhs)
    assert result["grand_total_inr_lakhs"] > 0
    assert result["grand_total_inr_lakhs"] <= result["agency_ceiling_inr_lakhs"]
    assert result["agency_ceiling_inr_lakhs"] == 60.0  # ANRF CRG ceiling

    # 3. Submission Package Bundling Asserts
    assert result["submission_bundle_id"].startswith("KLE-BUNDLE-")
    assert len(result["package_hash"]) == 64  # SHA-256

    pdf_path = result["pdf_path"]
    docx_path = result["docx_path"]
    zip_path = result["zip_path"]

    assert os.path.exists(pdf_path)
    assert os.path.getsize(pdf_path) > 1000
    with open(pdf_path, "rb") as f:
        assert f.read(4) == b"%PDF"

    assert os.path.exists(docx_path)
    assert os.path.getsize(docx_path) > 1000

    assert os.path.exists(zip_path)
    with zipfile.ZipFile(zip_path, "r") as zf:
        namelist = zf.namelist()
        assert "manifest.json" in namelist
        assert "technical_narrative.md" in namelist
        assert "budget_itemized.json" in namelist
        assert "compliance_checklist.json" in namelist
        # Verify sealed manifest
        manifest_data = json.loads(zf.read("manifest.json").decode("utf-8"))
        assert manifest_data["run_id"] == result["run_id"]
        assert manifest_data["currency"] == "INR_LAKHS"
        assert manifest_data["department"] == "CSE"

    # 4. Checkpoints Verification in Database
    db = SessionLocal()
    try:
        checkpoints = (
            db.query(RunCheckpointModel)
            .filter(RunCheckpointModel.run_id == result["run_id"])
            .order_by(RunCheckpointModel.id.asc())
            .all()
        )
        ckpt_steps = [c.step_name for c in checkpoints]

        # Verify all stages recorded discrete checkpoints
        expected_checkpoints = [
            "faculty_intake",
            "parallel_discovery_and_literature",
            "proposal_drafting",
            "parallel_budget_and_compliance",
            "submission_packaging",
            "hard_validation_gate",
            "human_review_gate",
            "governed_publish",
            "published_dashboard",
        ]
        for step in expected_checkpoints:
            assert step in ckpt_steps, f"Missing required checkpoint stage: {step}"

        # 5. Institutional Registry Publication in Database
        pub = (
            db.query(GovernedPublicationModel)
            .filter(GovernedPublicationModel.run_id == result["run_id"])
            .first()
        )
        assert pub is not None
        assert pub.proposal_id == result["proposal_id"]
        assert pub.is_active is True
        assert pub.status == "PUBLISHED"
        assert pub.department == "CSE"
        assert pub.amount_inr_lakhs == result["grand_total_inr_lakhs"]
    finally:
        db.close()


# ==============================================================================
# 2. Crash Simulation & State Resumption from Checkpoints
# ==============================================================================
def test_e2e_crash_and_resume_from_checkpoint(real_cse_faculty_intake):
    """
    Simulate a system crash midway through the pipeline (after drafting).
    Verify that coordinator.resume_run_async successfully restores state from checkpoint,
    skips previously completed stages, and completes through publication without errors.
    """
    coordinator.llm = MockProvider()

    # 1. Initialize run and execute up to Stage 3 (Drafting)
    run_id = coordinator.new_run(real_cse_faculty_intake)
    db = SessionLocal()
    try:
        run_model = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id).first()
        state = json.loads(run_model.state_json)

        # Stage 2: Parallel Discovery & Literature
        funding_res = coordinator._worker_funding_discovery(real_cse_faculty_intake, run_id)
        state["funding_call"] = funding_res.model_dump()
        lit_res = coordinator._worker_literature_review(real_cse_faculty_intake, run_id)
        state["literature_review"] = lit_res.model_dump()
        coordinator._save_checkpoint(db, run_id, "parallel_discovery_and_literature", state)

        # Stage 3: Proposal Drafting
        selected_call = funding_res.selected_call or funding_res.matched_calls[0]
        proposal_res = coordinator._worker_proposal_drafting(real_cse_faculty_intake, selected_call, lit_res, run_id)
        state["proposal_draft"] = proposal_res.model_dump()
        coordinator._save_checkpoint(db, run_id, "proposal_drafting", state)

        # Simulate a crash: mark state in DB, leave stages 4-9 unexecuted
        run_model.status = "CRASHED_SIMULATED"
        run_model.state_json = json.dumps(state)
        db.commit()
    finally:
        db.close()

    # 2. Call resume_run_async to recover from the crash
    resumed_result = asyncio.run(coordinator.resume_run_async(run_id, auto_approve=True))

    # 3. Assert successful completion after resume
    assert resumed_result["status"] == "PUBLISHED"
    assert resumed_result["current_step"] == "published_dashboard"
    assert resumed_result["validation_passed"] is True
    assert resumed_result["proposal_id"].startswith("KLE-PROP-CSE-")

    # 4. Verify SSE broadcaster received 'RESUMED' and 'SKIPPED_ALREADY_COMPLETED' events
    events = event_broadcaster.get_history(run_id)
    event_agents = [e.agent for e in events]
    event_statuses = [e.status for e in events]

    assert "coordinator" in event_agents
    assert "RESUMED" in event_statuses
    assert "SKIPPED_ALREADY_COMPLETED" in event_statuses

    # 5. Verify all subsequent checkpoints exist in DB
    db = SessionLocal()
    try:
        checkpoints = (
            db.query(RunCheckpointModel)
            .filter(RunCheckpointModel.run_id == run_id)
            .order_by(RunCheckpointModel.id.asc())
            .all()
        )
        step_names = [c.step_name for c in checkpoints]
        assert "submission_packaging" in step_names
        assert "hard_validation_gate" in step_names
        assert "governed_publish" in step_names
        assert "published_dashboard" in step_names
    finally:
        db.close()


# ==============================================================================
# 3. Server-Sent Events (SSE) Live Streaming Telemetry
# ==============================================================================
def test_sse_live_streaming_telemetry(real_cse_faculty_intake):
    """
    Verify that /runs/{id}/events streams SSE events containing:
    agent, status, duration, tokens, total_tokens, timestamp.
    """
    coordinator.llm = MockProvider()

    async def _run_stream_test():
        # Execute a run
        result = await coordinator.run_async(real_cse_faculty_intake, auto_approve=True)
        run_id = result["run_id"]

        # Stream events over ASGI transport test client
        transport = ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            # Test both direct route and API coordinator route
            for endpoint in [f"/runs/{run_id}/events", f"/api/coordinator/runs/{run_id}/events"]:
                response = await client.get(endpoint)
                assert response.status_code == 200
                assert "text/event-stream" in response.headers.get("content-type", "")

                body = response.text
                assert "data:" in body
                assert "event:" in body

                # Parse lines of SSE body
                events_parsed = []
                for line in body.split("\n"):
                    if line.startswith("data:"):
                        raw_json = line[5:].strip()
                        try:
                            parsed = json.loads(raw_json)
                            events_parsed.append(parsed)
                        except json.JSONDecodeError:
                            pass

                assert len(events_parsed) >= 8

                # Verify every event contains required telemetry fields
                for ev in events_parsed:
                    assert "agent" in ev
                    assert "status" in ev
                    assert "duration" in ev
                    assert isinstance(ev["duration"], (int, float))
                    assert "tokens" in ev
                    assert "total_tokens" in ev
                    assert "timestamp" in ev
                    assert ev["run_id"] == run_id

                # Verify key agents participated in the event stream
                agents_present = {ev["agent"] for ev in events_parsed}
                assert "intake_gate" in agents_present
                assert "funding_discovery_agent" in agents_present
                assert "literature_review_agent" in agents_present
                assert "proposal_drafting_agent" in agents_present
                assert "budget_planning_agent" in agents_present
                assert "compliance_checking_agent" in agents_present
                assert "submission_agent" in agents_present
                assert "validation_agent" in agents_present
                assert "governed_publish" in agents_present
                assert "coordinator" in agents_present

    asyncio.run(_run_stream_test())


# ==============================================================================
# 4. Guardrail: Affirmative Faculty Consent Enforcement
# ==============================================================================
def test_orchestrator_consent_guardrail_blocks_unauthorized_profiling():
    """
    Guardrail: If consent_given is False, sequential intake gate MUST halt immediately
    and refuse to profile faculty publication embeddings or match funding calls.
    """
    with pytest.raises((ValueError, Exception), match="consent"):
        FacultyIntakeInput(
            faculty_id="fac_amit-v-kachavimath",
            faculty_name="Dr. Amit V. Kachavimath",
            department="CSE",
            research_area="Software-Defined Network DDoS Defense using Deep Learning",
            technology_areas=["Deep Learning"],
            target_scheme="ANRF_CRG",
            consent_given=False,  # REJECTED CONSENT
        )


# ==============================================================================
# 5. Non-Negotiable Human Gate Before Publication
# ==============================================================================
def test_human_gate_mandatory_approval_before_publish(real_cse_faculty_intake):
    """
    Guardrail: When auto_approve=False, the pipeline halts at WAITING_HUMAN_APPROVAL.
    Any attempt to publish before human approval must be strictly rejected.
    """
    coordinator.llm = MockProvider()

    # 1. Run without auto-approval
    result = asyncio.run(coordinator.run_async(real_cse_faculty_intake, auto_approve=False))
    run_id = result["run_id"]

    assert result["status"] == "WAITING_HUMAN_APPROVAL"
    assert result["current_step"] == "human_review_gate"

    # 2. Attempt to publish prematurely -> MUST raise error
    with pytest.raises(ValueError, match="APPROVED"):
        coordinator.publish_proposal(run_id)

    # 3. Dean R&D approves via Human Review Gate
    decision = HumanReviewDecision(
        run_id=run_id,
        reviewer_role="Dean R&D",
        reviewer_name="Prof. Swaminathan (Dean R&D)",
        decision="APPROVE",
        comments="Formally approved after institutional statutory audit.",
        timestamp="2026-10-26T18:00:00Z",
    )
    coordinator.submit_human_review(decision)

    # 4. Now publication is permitted
    pub = coordinator.publish_proposal(run_id, actor="Dean R&D")
    assert pub.status == "PUBLISHED"
    assert pub.is_active is True
    assert pub.approved_by == "Dean R&D"
