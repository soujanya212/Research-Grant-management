import pytest
from fastapi import HTTPException
from app.main import app
from app.models.database import SessionLocal, ProjectModel, FacultyModel
from app.core.cache import cache
from app.routes.analytics import (
    get_summary,
    get_by_year,
    get_by_department,
    get_by_agency,
    get_by_agency_type,
    get_by_faculty,
    get_trends,
    get_top_pis,
    get_pending_uc,
    get_publications_analytics,
    get_funnel,
    clear_cache,
)
from app.routes.projects import list_projects, get_project_detail
from app.routes.faculty import get_faculty_profile


@pytest.fixture(scope="module")
def db_session():
    """Database session fixture."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_openapi_schema_contains_all_analytics_routes():
    """Verify OpenAPI specification registers all required endpoints with examples."""
    schema = app.openapi()
    paths = schema.get("paths", {})

    expected_routes = [
        "/analytics/summary",
        "/analytics/by-year",
        "/analytics/by-department",
        "/analytics/by-agency",
        "/analytics/by-agency-type",
        "/analytics/by-faculty",
        "/analytics/trends",
        "/analytics/top-pis",
        "/analytics/pending-uc",
        "/analytics/publications",
        "/analytics/funnel",
        "/projects",
        "/projects/{id}",
        "/faculty/{id}/profile",
    ]

    for route in expected_routes:
        assert route in paths, f"Route '{route}' must be registered in OpenAPI paths"
        # Check that GET method exists
        assert "get" in paths[route], f"Route '{route}' must have GET handler"


def test_analytics_summary_kpis(db_session):
    """Test /analytics/summary KPIs."""
    summary = get_summary(nocache=True, db=db_session)

    assert summary.total_grants == 76
    assert summary.total_sanctioned_lakhs > 1700.0
    assert summary.active_grants > 0
    assert summary.completed_grants > 0
    assert summary.applied_grants == 2
    assert summary.uc_pending_count >= 2
    assert 0.0 <= summary.success_rate_percent <= 100.0
    assert summary.total_faculty > 1000
    assert summary.total_publications == 99


def test_analytics_by_year(db_session):
    """Test /analytics/by-year."""
    res = get_by_year(nocache=True, db=db_session)

    assert res.total_years > 5
    years_dict = {y.academic_year: y for y in res.years}

    # Verify benchmark years exist
    for yr in ["2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20"]:
        assert yr in years_dict, f"Academic year {yr} must be in yearly analytics"
        assert years_dict[yr].project_count > 0
        assert years_dict[yr].sanctioned_lakhs > 0


def test_analytics_by_department(db_session):
    """Test /analytics/by-department."""
    res = get_by_department(nocache=True, db=db_session)

    assert len(res.departments) >= 10
    dept_ids = [d.dept_id for d in res.departments]
    assert "ECE" in dept_ids
    assert "CSE" in dept_ids
    assert "ME" in dept_ids

    # ECE should have substantial sanctioned funding
    ece_data = next(d for d in res.departments if d.dept_id == "ECE")
    assert ece_data.sanctioned_lakhs > 500.0
    assert ece_data.project_count > 0


def test_analytics_by_agency_and_type(db_session):
    """Test /analytics/by-agency and /analytics/by-agency-type."""
    res_agency = get_by_agency(nocache=True, db=db_session)
    assert len(res_agency.agencies) > 5

    res_type = get_by_agency_type(nocache=True, db=db_session)
    assert len(res_type.agency_types) >= 3

    types = [t.agency_type for t in res_type.agency_types]
    assert "Government" in types

    total_share = sum(t.share_percentage for t in res_type.agency_types)
    assert pytest.approx(100.0, abs=0.5) == total_share


def test_analytics_trends(db_session):
    """Test /analytics/trends (YoY growth, rolling 3-year, share by agency type)."""
    trends = get_trends(nocache=True, db=db_session)

    assert len(trends.yoy_growth) > 5
    assert len(trends.rolling_3year) > 0
    assert len(trends.agency_type_share_by_year) > 0

    # Verify rolling 3-year computation
    for r3 in trends.rolling_3year:
        assert r3.rolling_sum_lakhs > 0
        assert r3.rolling_avg_lakhs == pytest.approx(round(r3.rolling_sum_lakhs / 3, 2), abs=0.02)


def test_analytics_top_pis(db_session):
    """Test /analytics/top-pis."""
    res = get_top_pis(limit=5, nocache=True, db=db_session)

    assert len(res.top_pis) <= 5
    assert len(res.top_pis) > 0

    # Ensure ranks are sequential
    for idx, pi in enumerate(res.top_pis):
        assert pi.rank == idx + 1
        assert pi.total_sanctioned_lakhs >= 0
        assert pi.name != ""


def test_analytics_pending_uc(db_session):
    """Test /analytics/pending-uc."""
    res = get_pending_uc(nocache=True, db=db_session)

    assert res.pending_count >= 2
    assert res.total_pending_sanctioned_lakhs > 0
    for p in res.projects:
        assert p.project_id.startswith("proj_")
        assert p.pi_name != ""


def test_analytics_publications(db_session):
    """Test /analytics/publications."""
    res = get_publications_analytics(nocache=True, db=db_session)

    assert res.total_publications == 99
    assert "Q1" in res.quartile_mix
    assert "Q2" in res.quartile_mix
    assert "Q3" in res.quartile_mix
    assert "Q4" in res.quartile_mix
    assert len(res.top_technology_areas) > 0


def test_analytics_funnel(db_session):
    """Test /analytics/funnel."""
    res = get_funnel(nocache=True, db=db_session)

    assert res.total_applied_count == 2
    assert res.total_applied_lakhs == 18.5
    assert res.total_sanctioned_count == 74
    assert res.overall_conversion_rate_percent > 90.0
    assert len(res.by_year) > 0
    assert len(res.by_agency) > 0


def test_projects_list_filtering_and_pagination(db_session):
    """Test /projects with filters, sort, and pagination."""
    # 1. Default pagination
    page1 = list_projects(page=1, page_size=10, nocache=True, db=db_session)
    assert page1.total_count == 76
    assert len(page1.projects) == 10
    assert page1.page == 1
    assert page1.total_pages == 8

    # 2. Filter by dept
    ece_projs = list_projects(dept_id="ECE", page_size=50, nocache=True, db=db_session)
    assert ece_projs.total_count > 0
    for p in ece_projs.projects:
        assert p.dept_id == "ECE"

    # 3. Filter by status
    applied_projs = list_projects(status="Applied", nocache=True, db=db_session)
    assert applied_projs.total_count == 2
    for p in applied_projs.projects:
        assert p.status == "Applied"

    # 4. Search filter
    search_projs = list_projects(search="MATOMAC", nocache=True, db=db_session)
    assert search_projs.total_count >= 1
    assert any("MATOMAC" in p.title for p in search_projs.projects)


def test_project_detail_and_not_found(db_session):
    """Test /projects/{id}."""
    first_proj = db_session.query(ProjectModel).first()
    assert first_proj is not None

    detail = get_project_detail(id=first_proj.id, nocache=True, db=db_session)
    assert detail.project.id == first_proj.id
    assert detail.project.title == first_proj.title

    # 404 for non-existent
    with pytest.raises(HTTPException) as exc:
        get_project_detail(id="non_existent_project_12345", nocache=True, db=db_session)
    assert exc.value.status_code == 404


def test_faculty_profile_and_not_found(db_session):
    """Test /faculty/{id}/profile."""
    first_fac = db_session.query(FacultyModel).first()
    assert first_fac is not None

    prof = get_faculty_profile(id=first_fac.id, nocache=True, db=db_session)
    assert prof.faculty_id == first_fac.id
    assert prof.name == first_fac.name
    assert isinstance(prof.grants, list)
    assert isinstance(prof.publications, list)
    assert isinstance(prof.research_areas, list)

    # 404 for non-existent
    with pytest.raises(HTTPException) as exc:
        get_faculty_profile(id="fac_non_existent_9999", nocache=True, db=db_session)
    assert exc.value.status_code == 404


def test_cache_hit_and_invalidation(db_session):
    """Test in-memory caching behavior and cache invalidation endpoint."""
    clear_cache()
    assert cache.get("analytics:summary") is None

    # First call sets cache
    res1 = get_summary(nocache=False, db=db_session)
    cached_val = cache.get("analytics:summary")
    assert cached_val is not None
    assert cached_val.total_grants == res1.total_grants

    # Clear cache
    c_res = clear_cache()
    assert c_res["keys_cleared"] >= 1
    assert cache.get("analytics:summary") is None
