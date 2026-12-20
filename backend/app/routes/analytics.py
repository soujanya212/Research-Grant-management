import json
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.models.database import get_db, FundingCallModel
from app.core.cache import cache, cache_key_from_args
from app.services.analytics_service import AnalyticsService
from app.models.analytics_schemas import (
    AnalyticsSummaryResponse,
    YearlyAnalyticsResponse,
    DepartmentAnalyticsResponse,
    AgencyAnalyticsResponse,
    AgencyTypeAnalyticsResponse,
    FacultyAnalyticsResponse,
    TrendsAnalyticsResponse,
    TopPIsResponse,
    PendingUCResponse,
    PublicationsAnalyticsResponse,
    FunnelResponse,
)

router = APIRouter(prefix="/analytics", tags=["Dean R&D Analytics"])


@router.get(
    "/summary",
    response_model=AnalyticsSummaryResponse,
    summary="Executive Research Grant Summary",
    description="Returns high-level research KPIs: total grants, sanctioned Lakhs, disbursed Lakhs, active, completed, UC pending, and success rate."
)
def get_summary(
    nocache: bool = Query(False, description="Bypass cache and force recalculation"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:summary"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_summary(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/by-year",
    response_model=YearlyAnalyticsResponse,
    summary="Funding Breakdown by Academic Year",
    description="Returns project counts, sanctioned Lakhs, disbursed Lakhs, and project lifecycle states per academic year."
)
def get_by_year(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:by_year"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_by_year(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/by-department",
    response_model=DepartmentAnalyticsResponse,
    summary="Funding Breakdown by Department",
    description="Department-level breakdown showing project counts, sanctioned Lakhs, received Lakhs, faculty involvement, and publication volumes."
)
def get_by_department(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:by_department"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_by_department(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/by-agency",
    response_model=AgencyAnalyticsResponse,
    summary="Funding Breakdown by Funding Agency",
    description="Agency-level distribution showing project counts, funding amounts, and active vs completed project counts."
)
def get_by_agency(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:by_agency"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_by_agency(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/by-agency-type",
    response_model=AgencyTypeAnalyticsResponse,
    summary="Funding Breakdown by Agency Type",
    description="High-level classification of research funding across Government, Industry, Non-Government, and International sponsors."
)
def get_by_agency_type(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:by_agency_type"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_by_agency_type(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/by-faculty",
    response_model=FacultyAnalyticsResponse,
    summary="Faculty Grant & Publication Portfolio",
    description="Faculty-level metrics showing PI grants, Co-PI grants, total funding captured, and publication counts."
)
def get_by_faculty(
    limit: int = Query(50, ge=1, le=200, description="Max faculty records to return"),
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = f"analytics:by_faculty:{limit}"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_by_faculty(db, limit=limit)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/trends",
    response_model=TrendsAnalyticsResponse,
    summary="Historical Research Funding Trends",
    description="Multi-year trend analysis: Year-over-Year (YoY) percentage growth, 3-year rolling average windows, and agency type share evolution."
)
def get_trends(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:trends"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_trends(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/top-pis",
    response_model=TopPIsResponse,
    summary="Top Principal Investigators Ranking",
    description="Ranks the most prolific and highly funded Principal Investigators across departments, including collaborator networks."
)
def get_top_pis(
    limit: int = Query(10, ge=1, le=50, description="Top N investigators to rank"),
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = f"analytics:top_pis:{limit}"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_top_pis(db, limit=limit)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/pending-uc",
    response_model=PendingUCResponse,
    summary="Completed Projects with Pending Utilization Certificates",
    description="Identifies completed or ongoing projects awaiting final Utilization Certificates (UC) and closure."
)
def get_pending_uc(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:pending_uc"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_pending_uc(db)
    cache.set(ckey, result, ttl=180)
    return result


@router.get(
    "/publications",
    response_model=PublicationsAnalyticsResponse,
    summary="Bibliometrics & Technology Area Analytics",
    description="Analyzes research publications across departments, Scopus/WoS quartile distributions (Q1-Q4), and top recurring technology domains."
)
def get_publications_analytics(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:publications"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_publications_analytics(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/funnel",
    response_model=FunnelResponse,
    summary="Grant Application Conversion Funnel",
    description="Analyzes the progression of applied research grant proposals to successful government and industry sanctions."
)
def get_funnel(
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = "analytics:funnel"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_funnel(db)
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/funding-calls",
    summary="Catalog of Verified Funding Calls",
    description="Returns list of verified government and industry grant calls with deadlines, eligibility and award ceilings."
)
def get_funding_calls(
    status: Optional[str] = Query(None, description="Filter by status: active, closing_soon, expired"),
    agency: Optional[str] = Query(None, description="Filter by agency name"),
    db: Session = Depends(get_db)
):
    query = db.query(FundingCallModel)
    if status:
        query = query.filter(FundingCallModel.status == status)
    if agency:
        query = query.filter(FundingCallModel.agency.ilike(f"%{agency}%"))
    calls = query.order_by(FundingCallModel.deadline.asc()).all()
    results = []
    for c in calls:
        try:
            tags = json.loads(c.tags) if c.tags and c.tags.startswith("[") else ([c.tags] if c.tags else [])
        except Exception:
            tags = [c.tags] if c.tags else []
        results.append({
            "id": c.id,
            "agency": c.agency,
            "agency_id": c.agency_id,
            "title": c.title,
            "eligibility": c.eligibility,
            "deadline": c.deadline,
            "min_amount_lakhs": c.min_amount_lakhs,
            "max_amount_lakhs": c.max_amount_lakhs,
            "url": c.url,
            "status": c.status,
            "tags": tags,
            "description": c.description,
        })
    return {"total_calls": len(results), "calls": results}


@router.post(
    "/cache/clear",
    summary="Invalidate Analytics Cache",
    description="Clears all cached analytics responses to force immediate database recalculation."
)
def clear_cache():
    cleared = cache.invalidate("analytics:")
    return {"message": "Analytics cache invalidated successfully", "keys_cleared": cleared}
