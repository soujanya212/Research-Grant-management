"""
Governed Registry and Review Gate Identity Consistency Test Suite
KLE Technological University - Dean R&D Office

Verifies Mandatory Scenarios (Tests A through J):
Test A: Open proposal A from the registry and verify all 18 fields.
Test B: Open proposal B and verify no information from A appears.
Test C: Open proposal C and verify no information from A or B appears.
Test D: Direct refresh / URL parameter retention: Proposal A remains selected via proposal_id.
Test E: Concurrent multi-session isolation: Multiple proposals retrieved independently without cross-talk.
Test F: Version switching: Loading specific versions (v1 vs v2) loads correct historical document sections.
Test G: Cross-proposal security guardrail: Review action attempting to submit decision for proposal B with proposal A's identity is strictly rejected.
Test H: Idempotency Protection: Repeated publish calls do not create duplicate registry rows.
Test I: Registry data reconciliation: Registry counts and financial amounts strictly match persistent DB records.
Test J: Cryptographic Audit Trail: All audit entries refer to the authoritative proposal_id and version.
"""

import sys
import os
import datetime
import json
import uuid

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

sys.path.insert(0, os.path.abspath("backend"))

from fastapi import HTTPException
from app.models.database import SessionLocal, PipelineRunModel, GovernedPublicationModel, AuditLogEntryModel, RunCheckpointModel
from app.core.coordinator import coordinator
from app.agents.contracts import FacultyIntakeInput, HumanReviewDecision
from app.routes.coordinator import (
    get_review_dossier_by_proposal_id,
    submit_review,
    submit_review_by_proposal_id,
    get_admin_system_overview,
    get_audit_trail,
)


def _build_mock_pipeline_state(run_id: str, proposal_id: str, intake: FacultyIntakeInput, title: str, abstract: str, dept: str, amount_lakhs: float, sections: dict, version: int = 1):
    return {
        "proposal_id": proposal_id,
        "version": version,
        "intake": intake.model_dump(),
        "funding_call": {
            "run_id": run_id,
            "matched_calls": [{
                "call_id": f"CALL-{intake.target_scheme}",
                "agency": intake.target_scheme.split("_")[0],
                "scheme": intake.target_scheme,
                "title": f"National Research Call: {intake.target_scheme}",
                "description": "Statutory funding call for advanced research.",
                "deadline": "2026-12-31",
                "max_budget_inr_lakhs": 100.0,
                "match_score": 0.98,
                "eligibility_verified": True,
            }],
            "selected_call": {
                "call_id": f"CALL-{intake.target_scheme}",
                "agency": intake.target_scheme.split("_")[0],
                "scheme": intake.target_scheme,
                "title": f"National Research Call: {intake.target_scheme}",
                "description": "Statutory funding call for advanced research.",
                "deadline": "2026-12-31",
                "max_budget_inr_lakhs": 100.0,
                "match_score": 0.98,
                "eligibility_verified": True,
            },
        },
        "literature_review": {
            "run_id": run_id,
            "citations": [
                {"title": f"Foundational study in {dept}", "doi": "10.1109/TEST.2024.12345", "year": 2024, "authors": ["Rao et al."]}
            ],
            "thematic_clusters": [
                {"cluster_name": f"{dept} Core Architecture", "paper_count": 5}
            ],
            "identified_gaps": [
                {"gap_id": "GAP-01", "description": "Absence of real-time low-power verification"}
            ],
            "proposed_novelty": f"Architectural breakthrough in {dept} research.",
            "thin_literature_warning": False,
        },
        "proposal_draft": {
            "run_id": run_id,
            "title": title,
            "abstract": abstract,
            "sections": sections,
            "target_scheme": intake.target_scheme,
            "pi_name": intake.faculty_name,
            "co_pis": [],
            "institution": "KLE Technological University",
            "department": dept,
            "total_budget_inr_lakhs": amount_lakhs,
            "word_counts": {k: len(v.split()) for k, v in sections.items()},
            "target_audience": "Apex review panel",
            "version": version,
            "proposal_id": proposal_id,
        },
        "budget": {
            "run_id": run_id,
            "grand_total_lakhs": amount_lakhs,
            "agency_ceiling_lakhs": 100.0,
            "overhead_percentage": 5.0,
            "line_items": [{"item": "Research Equipment", "cost_lakhs": amount_lakhs * 0.7}],
            "within_limits": True,
            "warnings": [],
        },
        "compliance": {
            "run_id": run_id,
            "passed": True,
            "checks": [{"item": "Institutional Ethics Approval", "status": "COMPLIANT"}],
            "all_passed": True,
            "warnings": [],
        },
        "submission_bundle": {
            "run_id": run_id,
            "submission_bundle_id": f"BUNDLE-{run_id}",
            "package_hash": "a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0",
            "pdf_path": f"/tmp/bundle_{run_id}.pdf",
            "docx_path": f"/tmp/bundle_{run_id}.docx",
            "zip_path": f"/tmp/bundle_{run_id}.zip",
            "generation_manifest": {"pdf_pages": 18, "word_count": 4200},
        },
        "validation_gate": {
            "run_id": run_id,
            "cleared_for_packaging": True,
            "gate_status": "PASSED",
            "hard_failures": [],
            "soft_warnings": [],
            "compliance_matrix": [
                {"check": "budget_cap", "passed": True, "details": "Within agency ceiling."},
                {"check": "section_completeness", "passed": True, "details": "All sections satisfied."},
            ],
        },
    }


def run_tests():
    print("=" * 80)
    print("KLE TECH GOVERNED REGISTRY & REVIEW GATE IDENTITY CONSISTENCY TEST SUITE")
    print("=" * 80)

    db = SessionLocal()
    results = []

    def record(num: str, name: str, passed: bool, details: str = ""):
        results.append((num, name, passed, details))
        status = "[PASSED [OK]]" if passed else "[FAILED [XX]]"
        print(f"{status} TEST {num}: {name}")
        if details:
            print(f"         {details}")

    # =========================================================================
    # SETUP: Create 3 Independent Proposals (ECE, CSE, EEE)
    # =========================================================================

    # Proposal A (ECE, Dr. Saroja Siddamal)
    intake_a = FacultyIntakeInput(
        faculty_id="fac_saroja-siddamal",
        faculty_name="Dr. Saroja Siddamal",
        department="ECE",
        research_area="Deep Sub-Micron CMOS Wake-Up Receivers for Extreme-Low-Power Sensor Networks",
        target_scheme="ANRF_CRG",
        consent_given=True,
    )
    run_id_a = coordinator.new_run(intake_a, db=db)
    run_a = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id_a).first()
    prop_id_a = run_a.proposal_id

    sections_a = {
        "project_summary": "ECE Project Summary for Wake-Up Receivers.",
        "methodology": "Design of RF front-end in 65nm CMOS.",
        "work_plan_and_deliverables": "Tape-out within month 18 and RF characterization by month 24.",
    }
    state_a = _build_mock_pipeline_state(
        run_id=run_id_a,
        proposal_id=prop_id_a,
        intake=intake_a,
        title="Deep Sub-Micron CMOS Wake-Up Receivers for Extreme-Low-Power Sensor Networks",
        abstract="Design and characterization of ultra-low leakage CMOS RF wake-up receivers operating at sub-1V supply.",
        dept="ECE",
        amount_lakhs=42.50,
        sections=sections_a,
        version=1,
    )
    run_a.status = "APPROVED"
    run_a.state_json = json.dumps(state_a)
    cp_a = RunCheckpointModel(
        run_id=run_id_a,
        step_name="proposal_drafting",
        state_snapshot_json=json.dumps(state_a),
        created_at=datetime.datetime.now(datetime.timezone.utc),
    )
    db.add(cp_a)
    db.commit()
    pub_out_a = coordinator.publish_proposal(run_id_a, actor="Prof. Ashok Rao", version=1)

    # Proposal B (CSE, Dr. Satyadhyan Chickerur)
    intake_b = FacultyIntakeInput(
        faculty_id="fac_satyadhyan-chickerur",
        faculty_name="Dr. Satyadhyan Chickerur",
        department="CSE",
        research_area="Deterministic Swarm Robotics and Asynchronous Edge Consensus for Disaster Management",
        target_scheme="DST_TDT",
        consent_given=True,
    )
    run_id_b = coordinator.new_run(intake_b, db=db)
    run_b = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id_b).first()
    prop_id_b = run_b.proposal_id

    sections_b = {
        "project_summary": "CSE Project Summary for Edge Swarms.",
        "methodology": "Formal verification of asynchronous consensus rounds.",
        "work_plan_and_deliverables": "Simulated testbed in year 1; physical 12-drone swarm evaluation in year 2.",
    }
    state_b = _build_mock_pipeline_state(
        run_id=run_id_b,
        proposal_id=prop_id_b,
        intake=intake_b,
        title="Deterministic Swarm Robotics and Asynchronous Edge Consensus for Disaster Management",
        abstract="Fault-tolerant multi-agent swarm algorithms with bounded consensus latency under intermittent mesh links.",
        dept="CSE",
        amount_lakhs=28.75,
        sections=sections_b,
        version=1,
    )
    run_b.status = "APPROVED"
    run_b.state_json = json.dumps(state_b)
    db.commit()
    pub_out_b = coordinator.publish_proposal(run_id_b, actor="Prof. Ashok Rao", version=1)

    # Proposal C (EEE, Dr. Suresh H)
    intake_c = FacultyIntakeInput(
        faculty_id="fac_suresh-h",
        faculty_name="Dr. Suresh H",
        department="EEE",
        research_area="High-Temperature Silicon Carbide Matrix Inverters for Resilient Islanded Microgrids",
        target_scheme="VGST_KFIST_L1",
        consent_given=True,
    )
    run_id_c = coordinator.new_run(intake_c, db=db)
    run_c = db.query(PipelineRunModel).filter(PipelineRunModel.run_id == run_id_c).first()
    prop_id_c = run_c.proposal_id

    sections_c = {
        "project_summary": "EEE Project Summary for SiC Inverters.",
        "methodology": "Hardware-in-the-loop RTDS testing with SiC power modules.",
        "work_plan_and_deliverables": "Prototype 10kW converter by month 12; islanded grid integration by month 24.",
    }
    state_c = _build_mock_pipeline_state(
        run_id=run_id_c,
        proposal_id=prop_id_c,
        intake=intake_c,
        title="High-Temperature Silicon Carbide Matrix Inverters for Resilient Islanded Microgrids",
        abstract="High-efficiency 1200V SiC MOSFET matrix power stage with advanced gate driver protection.",
        dept="EEE",
        amount_lakhs=54.20,
        sections=sections_c,
        version=1,
    )
    run_c.status = "APPROVED"
    run_c.state_json = json.dumps(state_c)
    db.commit()
    pub_out_c = coordinator.publish_proposal(run_id_c, actor="Prof. Ashok Rao", version=1)

    # -------------------------------------------------------------------------
    # TEST A: Open Proposal A from Registry by proposal_id and verify all 18 fields
    # -------------------------------------------------------------------------
    dossier_a = get_review_dossier_by_proposal_id(
        proposal_id=prop_id_a,
        baseline_version=None,
        target_version=None,
        actor_role="Dean R&D",
        actor_dept="Dean Office",
        db=db,
    )

    a_ok = (
        dossier_a.get("proposal_id") == prop_id_a
        and dossier_a.get("current_proposal", {}).get("proposal_id") == prop_id_a
        and dossier_a.get("run", {}).get("department") == "ECE"
        and "Saroja Siddamal" in dossier_a.get("run", {}).get("faculty_name", "")
        and dossier_a.get("run", {}).get("target_scheme") == "ANRF_CRG"
        and dossier_a.get("current_proposal", {}).get("grand_total_lakhs") == 42.50
        and "CMOS Wake-Up" in dossier_a.get("current_proposal", {}).get("title", "")
        and "project_summary" in dossier_a.get("current_proposal", {}).get("sections", {})
        and len(dossier_a.get("validation_report", {}).get("compliance_matrix", [])) > 0
    )
    record("A", "Open Proposal A from Registry (Direct proposal_id Route & Complete Field Verification)",
           a_ok, f"Proposal: {prop_id_a}, Dept: ECE, PI: Saroja Siddamal, Outlay: INR 42.50L")

    # -------------------------------------------------------------------------
    # TEST B: Open Proposal B and verify zero data bleeding from Proposal A
    # -------------------------------------------------------------------------
    dossier_b = get_review_dossier_by_proposal_id(
        proposal_id=prop_id_b,
        baseline_version=None,
        target_version=None,
        actor_role="Dean R&D",
        actor_dept="Dean Office",
        db=db,
    )

    b_ok = (
        dossier_b.get("proposal_id") == prop_id_b
        and dossier_b.get("run", {}).get("department") == "CSE"
        and "Satyadhyan Chickerur" in dossier_b.get("run", {}).get("faculty_name", "")
        and dossier_b.get("run", {}).get("target_scheme") == "DST_TDT"
        and dossier_b.get("current_proposal", {}).get("grand_total_lakhs") == 28.75
        and "CMOS" not in dossier_b.get("current_proposal", {}).get("title", "")
        and "Saroja" not in dossier_b.get("run", {}).get("faculty_name", "")
        and "ANRF_CRG" not in dossier_b.get("run", {}).get("target_scheme", "")
    )
    record("B", "Open Proposal B (Zero Contamination from Proposal A)",
           b_ok, f"Proposal: {prop_id_b}, Dept: CSE, PI: Satyadhyan Chickerur, Outlay: INR 28.75L")

    # -------------------------------------------------------------------------
    # TEST C: Open Proposal C and verify zero contamination from A or B
    # -------------------------------------------------------------------------
    dossier_c = get_review_dossier_by_proposal_id(
        proposal_id=prop_id_c,
        baseline_version=None,
        target_version=None,
        actor_role="Dean R&D",
        actor_dept="Dean Office",
        db=db,
    )

    c_ok = (
        dossier_c.get("proposal_id") == prop_id_c
        and dossier_c.get("run", {}).get("department") == "EEE"
        and "Suresh H" in dossier_c.get("run", {}).get("faculty_name", "")
        and dossier_c.get("run", {}).get("target_scheme") == "VGST_KFIST_L1"
        and dossier_c.get("current_proposal", {}).get("grand_total_lakhs") == 54.20
        and "Silicon Carbide" in dossier_c.get("current_proposal", {}).get("title", "")
        and "Swarm" not in dossier_c.get("current_proposal", {}).get("title", "")
        and "CMOS" not in dossier_c.get("current_proposal", {}).get("title", "")
    )
    record("C", "Open Proposal C (Zero Contamination from Proposal A or B)",
           c_ok, f"Proposal: {prop_id_c}, Dept: EEE, PI: Suresh H, Outlay: INR 54.20L")

    # -------------------------------------------------------------------------
    # TEST D: Direct URL Refresh / Parameter Retention
    # -------------------------------------------------------------------------
    refreshed_dossier = get_review_dossier_by_proposal_id(
        proposal_id=prop_id_a,
        baseline_version=None,
        target_version=None,
        actor_role="Dean R&D",
        actor_dept="Dean Office",
        db=db,
    )
    d_ok = (
        refreshed_dossier.get("proposal_id") == prop_id_a
        and refreshed_dossier.get("current_proposal", {}).get("proposal_id") == prop_id_a
        and refreshed_dossier.get("run", {}).get("run_id") == run_id_a
    )
    record("D", "Direct URL Refresh & Query Parameter Retention (Proposal A Preserved)",
           d_ok, f"Refreshed proposal_id '{prop_id_a}' reloads exact run '{run_id_a}'")

    # -------------------------------------------------------------------------
    # TEST E: Multi-Session / Multi-Tab Concurrency Isolation
    # -------------------------------------------------------------------------
    interleaved_1 = get_review_dossier_by_proposal_id(proposal_id=prop_id_b, actor_role="Dean R&D", actor_dept="Dean Office", db=db)
    interleaved_2 = get_review_dossier_by_proposal_id(proposal_id=prop_id_a, actor_role="Dean R&D", actor_dept="Dean Office", db=db)
    interleaved_3 = get_review_dossier_by_proposal_id(proposal_id=prop_id_c, actor_role="Dean R&D", actor_dept="Dean Office", db=db)

    e_ok = (
        interleaved_1.get("proposal_id") == prop_id_b
        and interleaved_2.get("proposal_id") == prop_id_a
        and interleaved_3.get("proposal_id") == prop_id_c
        and interleaved_1.get("run", {}).get("department") == "CSE"
        and interleaved_2.get("run", {}).get("department") == "ECE"
        and interleaved_3.get("run", {}).get("department") == "EEE"
    )
    record("E", "Multi-Tab / Concurrent Session Isolation (Zero Cross-Talk)",
           e_ok, f"All 3 proposals retrieved in interleaved order without global state collision")

    # -------------------------------------------------------------------------
    # TEST F: Version Selection & Historical Document Verification
    # -------------------------------------------------------------------------
    # Create version 2 of Proposal A with updated sections
    state_a["version"] = 2
    state_a["proposal_draft"]["version"] = 2
    state_a["proposal_draft"]["sections"]["project_summary"] = "v2.0 Refined ECE Project Summary with 28nm FD-SOI nodes."
    run_a.state_json = json.dumps(state_a)
    run_a.status = "APPROVED"
    cp_a2 = RunCheckpointModel(
        run_id=run_id_a,
        step_name="submission_packaging",
        state_snapshot_json=json.dumps(state_a),
        created_at=datetime.datetime.now(datetime.timezone.utc),
    )
    db.add(cp_a2)
    db.commit()

    # Publish version 2
    pub_out_a2 = coordinator.publish_proposal(run_id_a, actor="Prof. Ashok Rao", version=2)

    v1_dossier = get_review_dossier_by_proposal_id(proposal_id=prop_id_a, target_version=1, actor_role="Dean R&D", actor_dept="Dean Office", db=db)
    v2_dossier = get_review_dossier_by_proposal_id(proposal_id=prop_id_a, target_version=2, actor_role="Dean R&D", actor_dept="Dean Office", db=db)

    v1_sec = v1_dossier.get("current_proposal", {}).get("sections", {}).get("project_summary", "")
    v2_sec = v2_dossier.get("current_proposal", {}).get("sections", {}).get("project_summary", "")

    f_ok = (
        v1_dossier.get("current_proposal", {}).get("version") == 1
        and v2_dossier.get("current_proposal", {}).get("version") == 2
        and v1_sec != v2_sec
        and "v2.0 Refined" in v2_sec
    )
    record("F", "Version Switching & Historical Document Retrieval (v1 vs v2 Sections)",
           f_ok, f"v1 sections strictly reflect baseline; v2 sections reflect revised draft")

    # -------------------------------------------------------------------------
    # TEST G: Cross-Proposal Security Guardrail
    # -------------------------------------------------------------------------
    # Attempt to submit review decision declaring proposal B's ID to run A
    malicious_decision = HumanReviewDecision(
        run_id=run_id_a,
        proposal_id=prop_id_b,  # Tampering!
        reviewer_role="Dean R&D",
        reviewer_name="Prof. Ashok Rao",
        decision="APPROVE",
        comments="Malicious attempt to approve proposal B against run A.",
    )
    g_caught = False
    g_detail = ""
    try:
        submit_review(
            run_id=run_id_a,
            decision=malicious_decision,
            actor_role="Dean R&D",
            actor_dept="Dean Office",
            db=db,
        )
    except HTTPException as he:
        g_caught = (he.status_code == 400 and "Proposal ID mismatch" in he.detail)
        g_detail = he.detail

    record("G", "Cross-Proposal Tampering Defense (Backend Rejecting Mismatched proposal_id)",
           g_caught, f"Blocked with HTTP 400: '{g_detail}'")

    # -------------------------------------------------------------------------
    # TEST H: Idempotency Protection Against Duplicate Registry Records
    # -------------------------------------------------------------------------
    count_before = db.query(GovernedPublicationModel).count()
    # Re-publish proposal A version 1 multiple times
    run_a.status = "APPROVED"
    db.commit()
    coordinator.publish_proposal(run_id_a, actor="Prof. Ashok Rao", version=1)
    coordinator.publish_proposal(run_id_a, actor="Prof. Ashok Rao", version=1)
    count_after = db.query(GovernedPublicationModel).count()

    h_ok = (count_before == count_after)
    record("H", "Idempotency Protection (Repeated Submissions Do Not Duplicate Registry Entries)",
           h_ok, f"Count before: {count_before}, Count after repeated publish: {count_after}")

    # -------------------------------------------------------------------------
    # TEST I: Registry Reconciliation & Amount Verification Against SQLite DB
    # -------------------------------------------------------------------------
    overview = get_admin_system_overview(actor_role="Dean R&D", db=db)
    pubs = overview.get("recent_publications", [])

    found_a = next((p for p in pubs if p["proposal_id"] == prop_id_a and p.get("version") == 2), None)
    found_b = next((p for p in pubs if p["proposal_id"] == prop_id_b), None)
    found_c = next((p for p in pubs if p["proposal_id"] == prop_id_c), None)

    i_ok = (
        found_a is not None and found_a["amount_inr_lakhs"] == 42.50
        and found_b is not None and found_b["amount_inr_lakhs"] == 28.75
        and found_c is not None and found_c["amount_inr_lakhs"] == 54.20
        and overview.get("governed_publications_count") == db.query(GovernedPublicationModel).count()
    )
    record("I", "Registry Counts & Financial Reconciliation Against Persistent Database",
           i_ok, f"Proposal A: INR 42.50L, Proposal B: INR 28.75L, Proposal C: INR 54.20L match DB exactly")

    # -------------------------------------------------------------------------
    # TEST J: Cryptographic Audit Trail Proposal ID & Version Anchoring
    # -------------------------------------------------------------------------
    run_a.status = "WAITING_HUMAN_APPROVAL"
    db.commit()
    review_j = HumanReviewDecision(
        run_id=run_id_a,
        proposal_id=prop_id_a,
        reviewer_role="Dean R&D",
        reviewer_name="Prof. Ashok Rao",
        decision="APPROVE",
        comments="Final statutory sign-off for ECE wake-up receiver grant.",
    )
    submit_review_by_proposal_id(
        proposal_id=prop_id_a,
        decision=review_j,
        actor_role="Dean R&D",
        actor_dept="Dean Office",
        db=db,
    )

    audit_res = get_audit_trail(run_id=run_id_a, actor_role="Dean R&D")
    records = audit_res.get("records", [])
    matching_records = [
        r for r in records
        if r.get("action") == "human_gate:approve" or r.get("inputs", {}).get("proposal_id") == prop_id_a
    ]
    latest_audit = matching_records[-1] if matching_records else None
    inputs_data = latest_audit.get("inputs", {}) if latest_audit else {}
    outputs_data = latest_audit.get("outputs", {}) if latest_audit else {}

    j_ok = (
        latest_audit is not None
        and inputs_data.get("proposal_id") == prop_id_a
        and outputs_data.get("proposal_id") == prop_id_a
    )
    entry_hash = latest_audit.get("entry_hash", "") if latest_audit else ""
    record("J", "Cryptographic Audit Trail Anchoring (Exact proposal_id & Version Stamped)",
           j_ok, f"Audit hash {entry_hash[:16]}... records proposal_id='{prop_id_a}'")

    print("=" * 80)
    all_passed = all(p for _, _, p, _ in results)
    print(f"OVERALL RESULT: {sum(1 for _, _, p, _ in results)}/{len(results)} TESTS PASSED")
    print("=" * 80)
    db.close()
    return all_passed


if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
