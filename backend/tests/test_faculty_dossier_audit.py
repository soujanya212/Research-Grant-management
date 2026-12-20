import os
import sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from app.models.database import SessionLocal, FacultyModel
from app.services.analytics_service import AnalyticsService
from app.routes.faculty import get_faculty_dossier, get_faculty_profile
from app.etl.canonical import resolve_canonical_faculty, get_faculty_aliases


@pytest.fixture(scope="module")
def db():
    session = SessionLocal()
    yield session
    session.close()


# Test Case 1: Multiple PI Grants
def test_multiple_pi_faculty(db):
    """Dr. Uma Mudenagudi has 13 verified grants, all in PI role."""
    dossier = AnalyticsService.get_faculty_dossier(db, "fac_uma-mudenagudi")
    assert dossier is not None
    assert dossier.faculty_id == "fac_uma-mudenagudi"
    assert dossier.name == "Dr. Uma Mudenagudi"
    assert dossier.dept_id == "ECE"
    assert dossier.total_grants_count == 13
    assert dossier.pi_grants_count == 13
    assert dossier.copi_grants_count == 0
    assert dossier.total_sanctioned_lakhs == 365.82
    assert dossier.active_grants_count == 1  # Digital Creation (2023-24)
    assert dossier.completed_grants_count == 12
    assert dossier.success_rate_percent is None
    assert dossier.success_rate_status == "NOT_APPLICABLE"


# Test Case 2: Co-PI Only Roles
def test_copi_only_faculty(db):
    """Dr. Meena S. M. has 4 verified projects, all 4 as Co-PI (0 as PI)."""
    dossier = AnalyticsService.get_faculty_dossier(db, "fac_meena-s-m")
    assert dossier is not None
    assert dossier.faculty_id == "fac_meena-s-m"
    assert dossier.total_grants_count == 4
    assert dossier.pi_grants_count == 0
    assert dossier.copi_grants_count == 4
    assert dossier.total_sanctioned_lakhs == 133.48
    assert dossier.success_rate_percent is None
    assert dossier.success_rate_status == "NOT_APPLICABLE"


# Test Case 3: Both PI and Co-PI Roles
def test_both_pi_and_copi_faculty(db):
    """Dr. Arun Y. Patil has 4 projects: 2 PI and 2 Co-PI."""
    dossier = AnalyticsService.get_faculty_dossier(db, "fac_arun-y-patil")
    assert dossier is not None
    assert dossier.faculty_id == "fac_arun-y-patil"
    assert dossier.dept_id == "ME"
    assert dossier.total_grants_count == 4
    assert dossier.pi_grants_count == 2
    assert dossier.copi_grants_count == 2
    assert dossier.total_sanctioned_lakhs == 47.57
    assert dossier.success_rate_percent is None

    # Also test Dr. Saroja Siddamal: 3 projects (2 PI, 1 Co-PI)
    dossier_saroja = AnalyticsService.get_faculty_dossier(db, "fac_saroja-siddamal")
    assert dossier_saroja is not None
    assert dossier_saroja.total_grants_count == 3
    assert dossier_saroja.pi_grants_count == 2
    assert dossier_saroja.copi_grants_count == 1
    assert dossier_saroja.total_sanctioned_lakhs == 555.69


# Test Case 4: Publications With No Grants
def test_publications_with_no_grants(db):
    """Dr. Uday Kulkarni has 16 verified publications and 0 grants. Win rate must be N/A."""
    dossier = AnalyticsService.get_faculty_dossier(db, "fac_uday-kulkarni")
    assert dossier is not None
    assert dossier.faculty_id == "fac_uday-kulkarni"
    assert dossier.name == "Uday Kulkarni"
    assert dossier.dept_id == "CSE"
    assert dossier.total_grants_count == 0
    assert dossier.total_sanctioned_lakhs == 0.0
    assert dossier.total_publications_count == 16
    assert dossier.avg_sjr > 0.0
    assert dossier.success_rate_percent is None
    assert dossier.success_rate_status == "NO_GRANTS_ON_RECORD"


# Test Case 5: Neither Grants Nor Publications (Genuinely Zero-Project Faculty)
def test_zero_project_zero_publication_faculty(db):
    """Faculty with neither grants nor publications should have all zero counts and N/A win rate."""
    zero_fac = FacultyModel(
        id="fac_new-junior-researcher",
        name="New Junior Researcher",
        dept_id="CSE",
        email="junior@kletech.ac.in",
    )
    db.merge(zero_fac)
    db.commit()

    dossier = AnalyticsService.get_faculty_dossier(db, "fac_new-junior-researcher")
    assert dossier is not None
    assert dossier.total_grants_count == 0
    assert dossier.total_sanctioned_lakhs == 0.0
    assert dossier.total_publications_count == 0
    assert dossier.success_rate_percent is None
    assert dossier.success_rate_status == "NO_GRANTS_ON_RECORD"


# Test Case 6: Historical Completed Projects
def test_historical_completed_projects(db):
    """Dr. S. R. Nirmala has 2 historical grants from 2009-2019, both completed."""
    dossier = AnalyticsService.get_faculty_dossier(db, "fac_s-r-nirmala")
    assert dossier is not None
    assert dossier.total_grants_count == 2
    assert dossier.active_grants_count == 0
    assert dossier.completed_grants_count == 2
    assert dossier.total_sanctioned_lakhs == 23.16
    assert dossier.total_publications_count == 3


# Test Case 7: Active Projects in Current Operational Cycles
def test_active_projects_classification(db):
    """MATOMAC (₹500L, 2022-23) must be classified as active."""
    dossier = AnalyticsService.get_faculty_dossier(db, "fac_saroja-siddamal")
    assert dossier is not None
    assert dossier.active_grants_count >= 1
    # Check that MATOMAC is present and In Progress
    matomac = next((g for g in dossier.grants if "MATOMAC" in g.title), None)
    assert matomac is not None
    assert matomac.sanctioned_lakhs == 500.0
    assert matomac.role == "PI"


# Test Case 8: Duplicate and Ambiguous Name Resolution
def test_alias_resolution(db):
    """Accessing aliases directly must resolve to the canonical faculty profile."""
    # Lookup using legacy fractured slug
    dossier_alias = AnalyticsService.get_faculty_dossier(db, "fac_uma-m")
    assert dossier_alias is not None
    assert dossier_alias.faculty_id == "fac_uma-mudenagudi"
    assert dossier_alias.total_grants_count == 13

    # Direct function test for canonical resolver
    cid1, cname1, cdept1 = resolve_canonical_faculty("Dr Uma Mudengudi")
    assert cid1 == "fac_uma-mudenagudi"
    assert cdept1 == "ECE"

    cid2, cname2, cdept2 = resolve_canonical_faculty("Dr. Saroja V Siddamal")
    assert cid2 == "fac_saroja-siddamal"
    assert cdept2 == "ECE"

    cid3, cname3, cdept3 = resolve_canonical_faculty("Dr. Ashok Sajjan")
    assert cid3 == "fac_ashok-m-sajjan"
    assert cdept3 == "CHEM"


# API Endpoint / Route Handler Integration Test
def test_faculty_dossier_api_endpoints(db):
    """Verify route handlers return valid schema and reconciled metrics."""
    res_uma = get_faculty_dossier(id="fac_uma-mudenagudi", nocache=True, db=db)
    assert res_uma.total_grants_count == 13
    assert res_uma.total_sanctioned_lakhs == 365.82
    assert res_uma.success_rate_percent is None
    assert res_uma.success_rate_status == "NOT_APPLICABLE"

    res_uday = get_faculty_dossier(id="fac_uday-kulkarni", nocache=True, db=db)
    assert res_uday.total_grants_count == 0
    assert res_uday.total_publications_count == 16
    assert res_uday.success_rate_percent is None
    assert res_uday.success_rate_status == "NO_GRANTS_ON_RECORD"

    # Profile route test
    prof_saroja = get_faculty_profile(id="fac_saroja-siddamal", db=db)
    assert prof_saroja.total_grants_count == 3
    assert prof_saroja.total_sanctioned_lakhs == 555.69
    assert prof_saroja.pi_grants_count == 2
    assert prof_saroja.copi_grants_count == 1

