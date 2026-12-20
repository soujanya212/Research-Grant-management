import sys
import os

sys.path.insert(0, os.path.abspath("backend"))

from fastapi import HTTPException
from app.models.database import SessionLocal, PipelineRunModel
from app.core.rbac import (
    get_role_from_headers,
    get_dept_from_headers,
    guard_admin,
    guard_audit_read,
    guard_approval,
    guard_review,
    guard_publish,
    guard_rollback,
    require_department_access,
    ROLE_FACULTY,
    ROLE_HOD,
    ROLE_DEAN,
    ROLE_RESEARCH_OFFICE,
    ROLE_ADMIN,
)
from app.agents.contracts import HumanReviewDecision
from app.routes.coordinator import (
    get_admin_system_overview,
    get_audit_trail,
    get_review_dossier,
    submit_review,
    publish_proposal,
    rollback_run_endpoint,
)

def run_tests():
    print("=" * 75)
    print("KLE TECH RBAC SECURITY TEST SUITE — EXECUTING DIRECT HANDLER AUDIT")
    print("=" * 75)

    db = SessionLocal()
    ece_run_id = "RUN-20261026-182571C2"  # Department: ECE
    cse_run_id = "RUN-20261026-54E77DCD"  # Department: CSE

    results = []

    def log_result(name, passed, detail=""):
        status = "PASSED [OK]" if passed else "FAILED [FAIL]"
        print(f"[{status}] {name}")
        if detail:
            print(f"        {detail}")
        results.append((name, passed, detail))

    # TEST 1: Missing Role Header -> 401
    try:
        get_role_from_headers(None)
        log_result("TEST 1: Missing role header blocked with HTTP 401", False, "Expected HTTPException 401, but succeeded")
    except HTTPException as e:
        log_result("TEST 1: Missing role header blocked with HTTP 401", e.status_code == 401, f"Status: {e.status_code}, Detail: {e.detail}")

    # TEST 2: Invalid Role Header -> 401
    try:
        get_role_from_headers("SuperHacker")
        log_result("TEST 2: Unknown role header blocked with HTTP 401", False, "Expected HTTPException 401, but succeeded")
    except HTTPException as e:
        log_result("TEST 2: Unknown role header blocked with HTTP 401", e.status_code == 401, f"Status: {e.status_code}, Detail: {e.detail}")

    # TEST 3: Role Normalization (Dean -> Dean R&D)
    role_norm = get_role_from_headers("Dean")
    log_result("TEST 3: Frontend role 'Dean' normalizes to 'Dean R&D'", role_norm == "Dean R&D", f"Normalized: {role_norm}")

    # TEST 4: Faculty Accessing Admin Overview -> 403
    try:
        get_admin_system_overview(db=db, actor_role=ROLE_FACULTY)
        log_result("TEST 4: Faculty forbidden from /admin/overview (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 4: Faculty forbidden from /admin/overview (HTTP 403)", e.status_code == 403, f"Status: {e.status_code}, Detail: {e.detail}")

    # TEST 5: Faculty Accessing Audit Trail -> 403
    try:
        get_audit_trail(actor_role=ROLE_FACULTY)
        log_result("TEST 5: Faculty forbidden from viewing audit trail (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 5: Faculty forbidden from viewing audit trail (HTTP 403)", e.status_code == 403, f"Status: {e.status_code}, Detail: {e.detail}")

    # TEST 6: Dean Accessing Admin Overview -> 200
    try:
        res = get_admin_system_overview(db=db, actor_role=ROLE_DEAN)
        log_result("TEST 6: Dean R&D authorized to access /admin/overview (HTTP 200)", res.get("status") == "healthy", f"Status: {res.get('status')}")
    except Exception as e:
        log_result("TEST 6: Dean R&D authorized to access /admin/overview (HTTP 200)", False, str(e))

    # TEST 7: Dean Accessing Audit Trail -> 200
    try:
        res = get_audit_trail(actor_role=ROLE_DEAN)
        log_result("TEST 7: Dean R&D authorized to read audit trail (HTTP 200)", "records" in res and res.get("count", 0) > 0, f"Records count: {res.get('count')}")
    except Exception as e:
        log_result("TEST 7: Dean R&D authorized to read audit trail (HTTP 200)", False, str(e))

    # TEST 8: HoD Accessing Audit Trail -> 200
    try:
        res = get_audit_trail(actor_role=ROLE_HOD)
        log_result("TEST 8: HoD authorized to read audit trail (HTTP 200)", "records" in res, f"Records count: {res.get('count')}")
    except Exception as e:
        log_result("TEST 8: HoD authorized to read audit trail (HTTP 200)", False, str(e))

    # TEST 9: Cross-Department Confidentiality (Faculty CSE accessing ECE proposal dossier)
    try:
        get_review_dossier(run_id=ece_run_id, actor_role=ROLE_FACULTY, actor_dept="CSE", db=db)
        log_result("TEST 9: Cross-dept confidentiality: CSE Faculty blocked from ECE dossier (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 9: Cross-dept confidentiality: CSE Faculty blocked from ECE dossier (HTTP 403)", e.status_code == 403, f"Detail: {e.detail}")

    # TEST 10: Cross-Department Confidentiality (HoD CSE accessing ECE proposal dossier)
    try:
        get_review_dossier(run_id=ece_run_id, actor_role=ROLE_HOD, actor_dept="CSE", db=db)
        log_result("TEST 10: Cross-dept confidentiality: CSE HoD blocked from ECE dossier (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 10: Cross-dept confidentiality: CSE HoD blocked from ECE dossier (HTTP 403)", e.status_code == 403, f"Detail: {e.detail}")

    # TEST 11: Intra-Department Access (Faculty ECE accessing ECE proposal dossier)
    try:
        res = get_review_dossier(run_id=ece_run_id, actor_role=ROLE_FACULTY, actor_dept="ECE", db=db)
        log_result("TEST 11: Intra-dept access: ECE Faculty authorized to view ECE dossier (HTTP 200)", "run" in res and res["run"]["department"] == "ECE", f"Department: {res['run']['department']}")
    except Exception as e:
        log_result("TEST 11: Intra-dept access: ECE Faculty authorized to view ECE dossier (HTTP 200)", False, str(e))

    # TEST 12: Institution-Wide Access (Dean R&D accessing ECE proposal dossier)
    try:
        res = get_review_dossier(run_id=ece_run_id, actor_role=ROLE_DEAN, actor_dept="CSE", db=db)
        log_result("TEST 12: Institution-wide access: Dean R&D authorized to view ECE dossier (HTTP 200)", "run" in res, "Dean authorized across departments")
    except Exception as e:
        log_result("TEST 12: Institution-wide access: Dean R&D authorized to view ECE dossier (HTTP 200)", False, str(e))

    # TEST 13: Role-Body Mismatch Injection
    try:
        dec = HumanReviewDecision(
            run_id=ece_run_id,
            decision="APPROVE",
            reviewer_role=ROLE_DEAN,
            reviewer_name="Attacker",
            comments="Privilege escalation attack"
        )
        submit_review(run_id=ece_run_id, decision=dec, actor_role=ROLE_FACULTY, actor_dept="ECE", db=db)
        log_result("TEST 13: Role-body mismatch injection blocked (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 13: Role-body mismatch injection blocked (HTTP 403)", e.status_code == 403, f"Detail: {e.detail}")

    # TEST 14: Faculty Self-Approval / Gate Bypass
    try:
        dec = HumanReviewDecision(
            run_id=ece_run_id,
            decision="APPROVE",
            reviewer_role=ROLE_FACULTY,
            reviewer_name="PI",
            comments="Faculty attempting to approve"
        )
        submit_review(run_id=ece_run_id, decision=dec, actor_role=ROLE_FACULTY, actor_dept="ECE", db=db)
        log_result("TEST 14: Faculty forbidden from APPROVE decision at review gate (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 14: Faculty forbidden from APPROVE decision at review gate (HTTP 403)", e.status_code == 403, f"Detail: {e.detail}")

    # TEST 15: HoD Unauthorized Publish Attempt
    try:
        publish_proposal(run_id=ece_run_id, reviewer="HoD", actor_role=ROLE_HOD)
        log_result("TEST 15: HoD forbidden from publishing governed proposal (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 15: HoD forbidden from publishing governed proposal (HTTP 403)", e.status_code == 403, f"Detail: {e.detail}")

    # TEST 16: Faculty Unauthorized Rollback Attempt
    try:
        rollback_run_endpoint(run_id=ece_run_id, target_version=1, reason="Test", reviewer="Faculty", actor_role=ROLE_FACULTY, db=db)
        log_result("TEST 16: Faculty forbidden from rollback of publication (HTTP 403)", False, "Expected 403, got success")
    except HTTPException as e:
        log_result("TEST 16: Faculty forbidden from rollback of publication (HTTP 403)", e.status_code == 403, f"Detail: {e.detail}")

    # TEST 17: Dean Authorized Publish Gate
    # Proposal must be approved; let's check guard_publish directly
    try:
        guard_publish(ROLE_DEAN)
        log_result("TEST 17: Dean R&D guard_publish permitted (HTTP 200)", True, "Dean R&D possesses exclusive publish authority")
    except Exception as e:
        log_result("TEST 17: Dean R&D guard_publish permitted (HTTP 200)", False, str(e))

    print("=" * 75)
    passed_count = sum(1 for _, p, _ in results if p)
    total_count = len(results)
    print(f"FINAL AUDIT RESULT: {passed_count}/{total_count} TESTS PASSED")
    print("=" * 75)
    db.close()
    return passed_count == total_count

if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
