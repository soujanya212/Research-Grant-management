"""
Comprehensive Unit & Failure-Injection Tests for Submission Packaging,
Hard Validation Gate with Self-Healing & Escalation, Multi-Tier Human Review Gate (RBAC),
and Institutional Governance (Rollback, Post-Sign-Off Invalidation, Audit Export).

Guardrails Verified:
1. SubmissionAgent: Packages proposal + budget + checklist as PDF, DOCX, and sealed ZIP with SHA-256 hash.
2. ValidationAgent: Enforces budget reconciliation, statutory compliance, deadline tracking, and draft watermarks.
3. Self-Healing: Automatically repairs budget ceiling violations within bounded retries (MAX=3).
4. Escalation: Injected unhealable statutory violation exhausts 3 retries and escalates to Dean R&D with Diagnostic Report.
5. Deadline Tracking: Expired call deadline is blocked by the hard validation gate.
6. No Submission Without Human Approval: Cannot publish proposal before human review sign-off.
7. Human Gate & RBAC: Overrides require mandatory justification; Faculty cannot approve; HoD cannot review other depts.
8. Department Confidentiality: Departments cannot view each other's drafts (e.g. ECE blocked from CSE).
9. Post-Sign-Off Invalidation: Any edit to an approved/published proposal invalidates sign-off and re-triggers review.
10. Versioned Publish & One-Click Rollback: Tracks version history and supports one-click rollback.
11. Audit Export: Exports tamper-evident audit log in both JSON and CSV formats.
"""

import os
import io
import csv
import json
import zipfile
import pytest
from app.models.database import init_db
from app.core.coordinator import coordinator
from app.core.audit import audit_logger
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    ProposalDraftingOutput,
    BudgetPlanningOutput,
    BudgetLineItem,
    ComplianceCheckingOutput,
    ComplianceCheckResult,
    HumanReviewDecision,
)
from app.agents.submission import submission_agent
from app.agents.validation import validation_agent


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()


@pytest.fixture
def mock_call():
    return FundingCallItem(
        call_id="ANRF-CRG-2026-ENG",
        title="ANRF Core Research Grant (CRG) - Engineering Sciences",
        funding_body="Anusandhan National Research Foundation (ANRF)",
        agency="Anusandhan National Research Foundation (ANRF)",
        scheme_code="ANRF_CRG",
        status="active",
        max_budget_lakhs=60.0,
        deadline="2026-11-30",
        budget_rules="ANRF_CRG",
        eligibility_summary="Regular faculty in recognized Indian universities.",
        url="https://www.anrfonline.in/ANRF/crg_guidelines",
    )


@pytest.fixture
def mock_intake():
    return FacultyIntakeInput(
        faculty_id="FAC-CSE-102",
        faculty_name="Dr. Amit V. Kachavimath",
        department="CSE",
        research_area="Software-Defined Network DDoS Defense using Deep Learning",
        technology_areas=["Software-Defined Networking", "Deep Learning", "Cybersecurity"],
        target_scheme="ANRF_CRG",
        project_title_hint="Autonomous DDoS Mitigation in Campus SDN Fabrics",
        has_industry_partner=False,
        consent_given=True,
    )


@pytest.fixture
def mock_proposal():
    return ProposalDraftingOutput(
        run_id="RUN-GOV-001",
        title="[DRAFT] Autonomous DDoS Mitigation in Campus SDN Fabrics",
        abstract="[DRAFT] Formulates an autonomous high-throughput SDN defense controller.",
        sections={
            "1. Objectives": "[DRAFT] 1. Formulate mathematical models. 2. Implement bounded retries.",
            "2. Background and Novelty": "[DRAFT] Evidence [@kachavimath2024hybrid] indicates SDN vulnerability.",
            "3. Methodology": "[DRAFT] Deep neural packet inspection pipeline on OpenFlow switches.",
            "4. Work Plan": "[DRAFT] 36-month timeline with quarterly milestones.",
            "5. Expected Outcomes": "[DRAFT] 3 Q1 journal publications and 1 patent disclosure.",
        },
        is_draft_watermarked=True,
        watermark_label="Sections Watermarked with [DRAFT]",
        section_word_counts={"Abstract": 120, "Total": 850},
        agency_page_limits={"max_pages": 12, "abstract_words": 300, "total_word_ceiling": 4000},
        timestamp="2026-10-26T18:00:00Z",
    )


@pytest.fixture
def mock_budget():
    items = [
        BudgetLineItem(
            category="Equipment",
            description="High-Speed SDN Switch Testbed",
            quantity=1,
            unit_cost_inr_lakhs=22.0,
            total_inr_lakhs=22.0,
            basis_or_calculation="4 OpenFlow Switches @ 5.5L each = 22.0L",
        ),
        BudgetLineItem(
            category="Personnel",
            description="JRF for 36 months",
            quantity=1,
            unit_cost_inr_lakhs=15.72,
            total_inr_lakhs=15.72,
            basis_or_calculation="DST JRF scale: Rs 37k + 18% HRA * 36 months",
        ),
        BudgetLineItem(
            category="Consumables",
            description="Sensors and transceivers",
            quantity=1,
            unit_cost_inr_lakhs=4.0,
            total_inr_lakhs=4.0,
            basis_or_calculation="Optic transceivers and cables",
        ),
        BudgetLineItem(
            category="Travel",
            description="National Conferences",
            quantity=1,
            unit_cost_inr_lakhs=2.5,
            total_inr_lakhs=2.5,
            basis_or_calculation="4 trips",
        ),
        BudgetLineItem(
            category="Contingency",
            description="Unforeseen expenses",
            quantity=1,
            unit_cost_inr_lakhs=1.5,
            total_inr_lakhs=1.5,
            basis_or_calculation="Contingency budget",
        ),
        BudgetLineItem(
            category="Overheads",
            description="Institutional Overheads",
            quantity=1,
            unit_cost_inr_lakhs=2.37,
            total_inr_lakhs=2.37,
            basis_or_calculation="10% of recurring cost (23.72L)",
        ),
    ]
    return BudgetPlanningOutput(
        run_id="RUN-GOV-001",
        scheme_code="ANRF_CRG",
        line_items=items,
        recurring_total_lakhs=23.72,
        non_recurring_total_lakhs=22.0,
        overheads_lakhs=2.37,
        grand_total_lakhs=48.09,
        agency_ceiling_lakhs=60.0,
        ceiling_exceeded=False,
        flagged_items_count=0,
        reconciled_by_code=True,
        applied_rules_summary="ANRF CRG guidelines.",
        reconciliation_formula="Grand Total (48.09L) = Recurring (23.72L) + Non-Recurring (22.00L) + Overheads (2.37L)",
        timestamp="2026-10-26T18:00:00Z",
    )


@pytest.fixture
def mock_compliance():
    checks = [
        ComplianceCheckResult(
            rule_id="RULE_01_ELIGIBILITY",
            rule_name="Faculty Eligibility",
            status="PASS",
            evidence="Verified: Regular faculty member in CSE.",
            message="Eligible",
        ),
        ComplianceCheckResult(
            rule_id="RULE_02_PAGE_LIMITS",
            rule_name="Page Limits",
            status="PASS",
            evidence="Verified within limits: 850 words < 4000 words.",
            message="Conforms",
        ),
        ComplianceCheckResult(
            rule_id="RULE_03_MANDATORY_DOCUMENTS",
            rule_name="Mandatory Documents",
            status="PASS",
            evidence="Verified: Technical Narrative, Endorsement from Dean R&D present.",
            message="Complete",
        ),
        ComplianceCheckResult(
            rule_id="RULE_05_DRAFT_WATERMARK",
            rule_name="Draft Watermarking",
            status="PASS",
            evidence="Verified: All sections watermarked [DRAFT].",
            message="Watermarked",
        ),
        ComplianceCheckResult(
            rule_id="RULE_06_BUDGET_CEILINGS",
            rule_name="Budget Ceilings",
            status="PASS",
            evidence="Verified within statutory limits: 48.09L <= 60.0L.",
            message="Complies",
        ),
    ]
    return ComplianceCheckingOutput(
        run_id="RUN-GOV-001",
        passed=True,
        overall_status="PASS",
        checks=checks,
        flagged_reasons=[],
        mandatory_documents_verified=["Technical Narrative", "Endorsement from Dean R&D"],
        missing_mandatory_documents=[],
        is_hard_gate_cleared=True,
        timestamp="2026-10-26T18:00:00Z",
    )


# ==============================================================================
# 1. SubmissionAgent Packaging (PDF, DOCX, ZIP, Version-Controlled)
# ==============================================================================
def test_submission_agent_packages_pdf_docx_and_sealed_zip(
    mock_intake, mock_call, mock_proposal, mock_budget, mock_compliance
):
    """Verify SubmissionAgent generates valid PDF, DOCX, and ZIP bundle with checksum."""
    pkg = submission_agent.package(
        intake=mock_intake,
        call=mock_call,
        proposal=mock_proposal,
        budget=mock_budget,
        compliance=mock_compliance,
        run_id="RUN-TEST-PKG-01",
        version=1,
    )

    assert pkg.version == 1
    assert pkg.status == "READY_FOR_HUMAN_REVIEW"
    assert pkg.package_hash is not None and len(pkg.package_hash) == 64
    assert pkg.submission_bundle_id.startswith("KLE-BUNDLE-")

    # 1. Verify PDF exists and has valid PDF magic header
    assert pkg.pdf_path is not None and os.path.exists(pkg.pdf_path)
    assert os.path.getsize(pkg.pdf_path) > 1000
    with open(pkg.pdf_path, "rb") as f:
        header = f.read(4)
        assert header == b"%PDF"

    # 2. Verify DOCX exists and has valid ZIP/DOCX magic header
    assert pkg.docx_path is not None and os.path.exists(pkg.docx_path)
    assert os.path.getsize(pkg.docx_path) > 1000
    with open(pkg.docx_path, "rb") as f:
        header = f.read(2)
        assert header == b"PK"  # Zip archive header used by docx

    # 3. Verify ZIP archive contents
    assert pkg.zip_path is not None and os.path.exists(pkg.zip_path)
    with zipfile.ZipFile(pkg.zip_path, "r") as zf:
        namelist = zf.namelist()
        assert any(n.endswith(".pdf") for n in namelist)
        assert any(n.endswith(".docx") for n in namelist)
        assert "manifest.json" in namelist
        assert "technical_narrative.md" in namelist
        assert "budget_itemized.json" in namelist
        assert "compliance_checklist.json" in namelist


# ==============================================================================
# 2. Hard Gate: Self-Healing Budget Ceiling Violation
# ==============================================================================
def test_hard_gate_self_healing_repairs_budget_ceiling_violation(
    mock_intake, mock_call, mock_proposal, mock_budget, mock_compliance
):
    """
    Failure Injection: Inject a budget exceeding the agency ceiling (₹68.0L on ₹60.0L cap).
    The self-healing mechanism should programmatically trim allocations down to <= 60.0L,
    re-reconcile totals by code, and pass the gate with gate_status='SELF_HEALED'.
    """
    violating_budget = mock_budget.model_copy(deep=True)
    violating_budget.grand_total_lakhs = 68.09
    violating_budget.ceiling_exceeded = True
    violating_budget.line_items[0].total_inr_lakhs = 42.0  # Excess equipment

    violating_compliance = mock_compliance.model_copy(deep=True)
    violating_compliance.overall_status = "FAIL"
    violating_compliance.is_hard_gate_cleared = False
    violating_compliance.checks[-1].status = "FAIL"
    violating_compliance.checks[-1].evidence = "Budget 68.09L exceeds ceiling 60.0L."

    gate_out, healed_prop, healed_bud, healed_comp = validation_agent.validate(
        intake=mock_intake,
        call=mock_call,
        proposal=mock_proposal,
        budget=violating_budget,
        compliance=violating_compliance,
        run_id="RUN-HEAL-TEST-01",
        current_retry=0,
    )

    # Assert Self-Healing Succeeded
    assert gate_out.gate_status == "SELF_HEALED"
    assert gate_out.cleared_for_packaging is True
    assert gate_out.retry_count >= 1
    assert gate_out.retry_count <= 3
    assert gate_out.self_healing_notes is not None
    assert "Trimmed" in gate_out.self_healing_notes or "reduction" in gate_out.self_healing_notes

    # Assert Healed Budget conforms to ceiling
    assert healed_bud.grand_total_lakhs <= mock_call.max_budget_lakhs
    assert healed_bud.ceiling_exceeded is False


# ==============================================================================
# 3. Hard Gate: Bounded Retries Exhaustion & Escalation with Diagnosis
# ==============================================================================
def test_hard_gate_unhealable_document_failure_escalates_to_human_with_diagnosis(
    mock_intake, mock_call, mock_proposal, mock_budget, mock_compliance
):
    """
    Failure Injection: Injected missing mandatory document that cannot be synthesized
    without human administrative sign-off ('Endorsement from Head of Institution').
    Bounded retries must exhaust (MAX=3), then escalate to Dean R&D with DiagnosticReport.
    """
    fatal_compliance = mock_compliance.model_copy(deep=True)
    fatal_compliance.overall_status = "FAIL"
    fatal_compliance.is_hard_gate_cleared = False
    fatal_compliance.missing_mandatory_documents = ["Endorsement from Head of Institution (Dean R&D)"]
    fatal_compliance.checks[2].status = "FAIL"
    fatal_compliance.checks[2].evidence = "Missing 1 mandatory document: Endorsement from Head of Institution."

    gate_out, _, _, _ = validation_agent.validate(
        intake=mock_intake,
        call=mock_call,
        proposal=mock_proposal,
        budget=mock_budget,
        compliance=fatal_compliance,
        run_id="RUN-ESCALATE-TEST-01",
        current_retry=0,
    )

    # Must NOT clear packaging
    assert gate_out.cleared_for_packaging is False
    assert gate_out.gate_status == "ESCALATED_TO_HUMAN"
    assert gate_out.retry_count == 3  # MAX_RETRIES exhausted

    # Verify Diagnostic Report
    diag = gate_out.diagnosis
    assert diag is not None
    assert "Endorsement" in diag.root_cause
    assert diag.failing_stage == "MANDATORY_DOCUMENTS_OR_ELIGIBILITY"
    assert diag.retry_attempts_exhausted == 3
    assert len(diag.attempted_actions) >= 3
    assert "Dean R&D" in diag.escalated_to
    assert len(diag.recommended_human_action) > 15


# ==============================================================================
# 4. Hard Gate: Deadline Tracking Guardrail
# ==============================================================================
def test_hard_gate_blocks_expired_call_deadline(
    mock_intake, mock_proposal, mock_budget, mock_compliance
):
    """Failure Injection: Attempting to validate a proposal against an expired call."""
    expired_call = FundingCallItem(
        call_id="EXPIRED-CALL-2023",
        title="Expired Call 2023",
        funding_body="DST",
        scheme_code="DST_EXPIRED",
        status="expired",
        max_budget_lakhs=50.0,
        deadline="2023-01-01",
    )

    gate_out, _, _, _ = validation_agent.validate(
        intake=mock_intake,
        call=expired_call,
        proposal=mock_proposal,
        budget=mock_budget,
        compliance=mock_compliance,
        run_id="RUN-EXPIRED-TEST-01",
        current_retry=0,
    )

    assert gate_out.cleared_for_packaging is False
    assert gate_out.gate_status == "ESCALATED_TO_HUMAN"
    assert "expired" in gate_out.diagnosis.root_cause.lower()


# ==============================================================================
# 5. Governance: No Submission Without Human Approval
# ==============================================================================
def test_no_publication_without_prior_human_approval(mock_intake):
    """Guardrail: Attempting to publish before human approval must raise ValueError."""
    run_id = coordinator.new_run(mock_intake)

    with pytest.raises(ValueError, match="APPROVED"):
        coordinator.publish_proposal(run_id)


# ==============================================================================
# 6. Human Gate: Override Requires Mandatory Justification
# ==============================================================================
def test_human_override_requires_explicit_justification(mock_intake):
    """Guardrail: Dean R&D override without justification must be strictly rejected."""
    run_id = coordinator.new_run(mock_intake)

    # Empty override_reason should fail validation
    with pytest.raises(ValueError, match="override_reason"):
        decision = HumanReviewDecision(
            run_id=run_id,
            reviewer_role="Dean R&D",
            reviewer_name="Prof. Swaminathan (Dean R&D)",
            decision="OVERRIDE",
            comments="Overriding compliance flag",
            override_reason="",  # Illegal empty reason
            timestamp="2026-10-26T18:00:00Z",
        )
        coordinator.submit_human_review(decision)


# ==============================================================================
# 7. Human Gate & RBAC: Faculty Cannot Approve; HoD Department Isolation
# ==============================================================================
def test_rbac_roles_and_departmental_confidentiality(mock_intake):
    """
    Guardrail:
    1. Faculty role cannot execute APPROVE or OVERRIDE.
    2. Reviewer or actor from Department ECE cannot access or review CSE proposal drafts.
    """
    run_id = coordinator.new_run(mock_intake)  # Intake is for CSE Department

    # 1. Faculty attempts to execute APPROVE -> Denied
    faculty_decision = HumanReviewDecision(
        run_id=run_id,
        reviewer_role="Faculty",
        reviewer_name="Dr. Amit V. Kachavimath",
        decision="APPROVE",
        comments="I approve my own proposal",
        timestamp="2026-10-26T18:00:00Z",
    )
    with pytest.raises(PermissionError, match="Faculty cannot execute"):
        coordinator.submit_human_review(faculty_decision)

    # 2. HoD from ECE attempts to review CSE proposal -> Denied by Department Confidentiality
    hod_ece_decision = HumanReviewDecision(
        run_id=run_id,
        reviewer_role="HoD",
        reviewer_name="Dr. ECE HoD",
        decision="APPROVE",
        comments="Looks good from ECE perspective",
        timestamp="2026-10-26T18:00:00Z",
    )
    with pytest.raises(PermissionError, match="Confidentiality Violation"):
        coordinator.submit_human_review(hod_ece_decision, reviewer_dept="ECE")

    # 3. Actor from ECE attempts to view CSE draft -> Denied
    with pytest.raises(PermissionError, match="Confidentiality Violation"):
        coordinator.get_proposal_draft(run_id=run_id, actor_role="Faculty", actor_dept="ECE")

    # 4. Dean R&D can access all departments
    draft = coordinator.get_proposal_draft(run_id=run_id, actor_role="Dean R&D", actor_dept="Research Office")
    assert draft["department"] == "CSE"


# ==============================================================================
# 8. Governance: Edit After Sign-Off Re-triggers Review & Packaging
# ==============================================================================
def test_edit_after_signoff_retriggers_review_and_invalidates_approval(mock_intake):
    """
    Guardrail: Any edit after sign-off immediately revokes approval/publish,
    increments version to v2, generates fresh artifacts, and resets status to WAITING_HUMAN_APPROVAL.
    """
    run_id = coordinator.new_run(mock_intake)
    coordinator.execute_pipeline(run_id)

    # Human sign-off by Dean R&D
    approve_dec = HumanReviewDecision(
        run_id=run_id,
        reviewer_role="Dean R&D",
        reviewer_name="Prof. Swaminathan",
        decision="APPROVE",
        comments="Statutory criteria met. Approved.",
        timestamp="2026-10-26T18:00:00Z",
    )
    coordinator.submit_human_review(approve_dec)

    # Proposal is now APPROVED
    run_state = coordinator.get_run_state(run_id)
    assert run_state["status"] == "APPROVED"

    # Now, an edit is introduced after sign-off
    edit_res = coordinator.edit_proposal_after_signoff(
        run_id=run_id,
        modified_fields={
            "title": "[DRAFT] Autonomous DDoS Mitigation with Enhanced Hybrid CNN-LSTM",
        },
        actor_role="Faculty",
        actor_name="Dr. Amit V. Kachavimath",
        actor_dept="CSE",
    )

    # Verification: Sign-off revoked, re-review mandated, version incremented to 2
    assert edit_res["version"] == 2
    assert edit_res["re_review_required"] is True
    assert edit_res["status"] == "WAITING_HUMAN_APPROVAL"
    assert edit_res["previous_status"] == "APPROVED"
    assert os.path.exists(edit_res["pdf_path"])
    assert os.path.exists(edit_res["docx_path"])
    assert os.path.exists(edit_res["zip_path"])

    # Attempting to publish without new human approval MUST fail
    with pytest.raises(ValueError, match="APPROVED"):
        coordinator.publish_proposal(run_id)


# ==============================================================================
# 9. Governance: Versioned Publish & One-Click Rollback
# ==============================================================================
def test_versioned_publish_and_one_click_rollback(mock_intake):
    """
    Guardrail: Versioned publication with one-click rollback to a prior version.
    """
    run_id = coordinator.new_run(mock_intake)
    coordinator.execute_pipeline(run_id)

    # Approve
    dec = HumanReviewDecision(
        run_id=run_id,
        reviewer_role="Dean R&D",
        reviewer_name="Prof. Swaminathan",
        decision="APPROVE",
        comments="Approved for publish",
        timestamp="2026-10-26T18:00:00Z",
    )
    coordinator.submit_human_review(dec)

    # Publish v1
    pub = coordinator.publish_proposal(run_id, actor="Dean R&D", version=1)
    assert pub.status == "PUBLISHED"
    assert pub.version == 1

    # Execute Rollback
    rollback_res = coordinator.rollback_publication(
        proposal_id=pub.proposal_id,
        to_version=1,
        reason="Administrative audit requested rollback",
        actor="Dean R&D",
    )

    assert rollback_res["status"] == "ROLLED_BACK"
    assert rollback_res["rolled_back_to"] == 1
    assert rollback_res["actor"] == "Dean R&D"


# ==============================================================================
# 10. Governance: Tamper-Evident Audit Export (CSV and JSON)
# ==============================================================================
def test_tamper_evident_audit_log_export_json_and_csv():
    """Verify audit export in both JSON and RFC-4180 CSV formats."""
    # 1. JSON Export
    json_entries = coordinator.export_audit_log(format="json")
    assert isinstance(json_entries, list)
    assert len(json_entries) > 0

    first_entry = json_entries[0]
    assert "entry_hash" in first_entry
    assert "prev_hash" in first_entry
    assert "timestamp" in first_entry
    assert "actor" in first_entry
    assert "intent" in first_entry

    # 2. CSV Export
    csv_string = coordinator.export_audit_log(format="csv")
    assert isinstance(csv_string, str)
    assert "entry_hash,prev_hash,timestamp,actor,intent" in csv_string

    reader = csv.DictReader(io.StringIO(csv_string))
    rows = list(reader)
    assert len(rows) == len(json_entries)
    assert rows[-1]["entry_hash"] == json_entries[-1]["entry_hash"]


# ==============================================================================
# 11. Review Gate: Dossier with Validation Report, Side-by-Side Diff & Rollback
# ==============================================================================
def test_review_dossier_endpoint_and_rollback_by_run_id(mock_intake):
    """Verify that review dossier endpoint returns structured diff, validation report, and rollback operates by run_id."""
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)

    # 1. Initialize and run pipeline to human review gate
    run_id = coordinator.new_run(mock_intake)
    coordinator.execute_pipeline(run_id)

    # 2. Fetch Review Dossier
    res = client.get(f"/api/coordinator/runs/{run_id}/review-dossier")
    assert res.status_code == 200
    data = res.json()

    assert data["run"]["run_id"] == run_id
    assert len(data["versions"]) >= 1
    assert "validation_report" in data
    assert "compliance_matrix" in data["validation_report"]
    assert len(data["validation_report"]["compliance_matrix"]) >= 5
    assert "selected_diff" in data
    assert len(data["selected_diff"]["sections"]) >= 1

    # 3. Approve and publish
    approval_res = client.post(
        f"/api/coordinator/runs/{run_id}/review",
        json={
            "run_id": run_id,
            "reviewer_role": "Dean R&D",
            "reviewer_name": "Dr. Ashok Rao",
            "decision": "APPROVE",
            "comments": "Approved for institutional registry",
        },
    )
    assert approval_res.status_code == 200

    pub_res = client.post(f"/api/coordinator/runs/{run_id}/publish?reviewer=Dean%20R%26D")
    assert pub_res.status_code == 200

    # 4. Rollback by run_id
    rb_res = client.post(
        f"/api/coordinator/runs/{run_id}/rollback?target_version=1&reason=Administrative%20test%20rollback&reviewer=Dean%20R%26D"
    )
    assert rb_res.status_code == 200
    rb_data = rb_res.json()
    assert rb_data["status"] == "ROLLED_BACK"
    assert rb_data["rolled_back_to"] == 1
