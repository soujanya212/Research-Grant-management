import pytest
from app.models.database import init_db
from app.core.coordinator import coordinator
from app.agents.contracts import FacultyIntakeInput, HumanReviewDecision


def test_coordinator_plan_locking_and_pipeline():
    init_db()

    intake = FacultyIntakeInput(
        faculty_id="FAC-CSE-101",
        faculty_name="Dr. Ramesh Sharma",
        department="CSE",
        research_area="Autonomous Edge AI and Multi-Agent Orchestration",
        technology_areas=["Edge AI", "Distributed Systems"],
        target_scheme="ANRF_CRG",
        project_title_hint="Autonomous Multi-Agent Edge Intelligence for Critical Infrastructure",
        consent_given=True,
    )

    # 1. Verify Plan is built and locked before execution
    plan = coordinator.build_plan(intake)
    assert "plan_hash" in plan
    assert len(plan["plan_hash"]) == 64
    assert plan["currency"] == "INR_LAKHS"
    assert len(plan["stages"]) == 8  # 8 distinct stages including Hard Gate & Distinct Packaging

    # 2. Trigger new run
    run_id = coordinator.new_run(intake)
    assert run_id.startswith("RUN-")

    # 3. Execute pipeline through automated stages
    res = coordinator.execute_pipeline(run_id)
    assert res["validation_passed"] is True
    assert res["status"] == "WAITING_HUMAN_APPROVAL"
    assert res["grand_total_inr_lakhs"] <= res["agency_ceiling_inr_lakhs"]
    assert res["scheme_code"] == "ANRF_CRG"

    # 4. Attempt to publish BEFORE human review -> Must raise error
    with pytest.raises(ValueError, match="APPROVED"):
        coordinator.publish_proposal(run_id)

    # 5. KLE Tech Multi-Tier Human Gate Approval
    decision = HumanReviewDecision(
        run_id=run_id,
        reviewer_role="Dean R&D",
        reviewer_name="Prof. K. Swaminathan (Dean R&D)",
        decision="APPROVE",
        comments="Scientifically rigorous proposal. Scheme-specific budget strictly adheres to ANRF guidelines. Approved for university submission.",
        timestamp="2026-10-26T17:50:00Z",
    )
    review_res = coordinator.submit_human_review(decision)
    assert review_res["status"] == "APPROVED"

    # 6. Governed Publish
    pub_res = coordinator.publish_proposal(run_id, actor="Dean R&D")
    assert pub_res.status == "PUBLISHED"
    assert pub_res.version == 1
    assert pub_res.amount_inr_lakhs > 0

    # 7. Governed Rollback
    rollback_res = coordinator.rollback_publication(
        proposal_id=pub_res.proposal_id,
        to_version=1,
        reason="Administrative revision requested by funding body",
        actor="Dean R&D",
    )
    assert rollback_res["status"] == "ROLLED_BACK"


def test_coordinator_vgst_karnataka_scheme():
    """Verify that VGST scheme uses VGST-specific rules (0% overhead, infrastructure focus)."""
    init_db()

    intake = FacultyIntakeInput(
        faculty_id="FAC-ECE-205",
        faculty_name="Dr. Priya Nair",
        department="ECE",
        research_area="Advanced VLSI Characterization & Embedded Testbeds",
        technology_areas=["VLSI", "Hardware"],
        target_scheme="VGST_KFIST_L1",
        project_title_hint="High-Speed Hardware Testing Infrastructure",
        consent_given=True,
    )

    run_id = coordinator.new_run(intake)
    res = coordinator.execute_pipeline(run_id)
    assert res["validation_passed"] is True
    assert res["grand_total_inr_lakhs"] <= 20.0  # VGST Level 1 Ceiling
    assert res["scheme_code"] == "VGST_KFIST_L1"


def test_coordinator_override_requires_justification():
    """Verify that Dean R&D override mandates an explicit rationale."""
    with pytest.raises(ValueError, match="override_reason is mandatory"):
        HumanReviewDecision(
            run_id="RUN-TEST-001",
            reviewer_role="Dean R&D",
            reviewer_name="Prof. Swaminathan",
            decision="OVERRIDE",
            comments="Overriding policy flag",
            override_reason=None,  # Missing mandatory justification!
            timestamp="2026-10-26T18:00:00Z",
        )
