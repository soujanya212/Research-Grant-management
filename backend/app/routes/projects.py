from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.models.database import get_db
from app.core.cache import cache, cache_key_from_args
from app.services.analytics_service import AnalyticsService
from app.models.analytics_schemas import ProjectListResponse, ProjectDetailResponse

router = APIRouter(prefix="/projects", tags=["Research Projects"])


@router.get(
    "",
    response_model=ProjectListResponse,
    summary="List & Search Projects",
    description="Search, filter by department/agency/year/status, sort, and paginate through research grant projects."
)
def list_projects(
    dept_id: Optional[str] = Query(None, description="Filter by canonical department ID (e.g. 'ECE', 'CSE')"),
    agency_id: Optional[str] = Query(None, description="Filter by funding agency ID (e.g. 'SERB_ANRF', 'MEITY')"),
    agency_type: Optional[str] = Query(None, description="Filter by agency type: Government, Industry, Non-Government"),
    academic_year: Optional[str] = Query(None, description="Filter by academic year (e.g. '2022-23')"),
    status: Optional[str] = Query(None, description="Filter by status: Sanctioned, In Progress, Completed, Applied"),
    min_lakhs: Optional[float] = Query(None, ge=0.0, description="Minimum sanctioned INR Lakhs"),
    max_lakhs: Optional[float] = Query(None, ge=0.0, description="Maximum sanctioned INR Lakhs"),
    pi_name: Optional[str] = Query(None, description="Search by Principal Investigator name"),
    search: Optional[str] = Query(None, description="Full-text search in title, scheme, or remarks"),
    sort_by: str = Query("sanctioned_lakhs", description="Sort field: sanctioned_lakhs, academic_year, title, status"),
    sort_order: str = Query("desc", description="Sort order: 'asc' or 'desc'"),
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(10, ge=1, le=100, description="Page size (max 100)"),
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = cache_key_from_args(
        "projects:list",
        dept_id=dept_id, agency_id=agency_id, agency_type=agency_type,
        academic_year=academic_year, status=status, min_lakhs=min_lakhs,
        max_lakhs=max_lakhs, pi_name=pi_name, search=search,
        sort_by=sort_by, sort_order=sort_order, page=page, page_size=page_size
    )

    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_projects(
        db=db,
        dept_id=dept_id,
        agency_id=agency_id,
        agency_type=agency_type,
        academic_year=academic_year,
        status=status,
        min_lakhs=min_lakhs,
        max_lakhs=max_lakhs,
        pi_name=pi_name,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )

    cache.set(ckey, result, ttl=180)
    return result


@router.get(
    "/{id}",
    response_model=ProjectDetailResponse,
    summary="Get Project Details",
    description="Retrieves complete project dossier including investigators and associated publications."
)
def get_project_detail(
    id: str,
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = f"projects:detail:{id}"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_project_detail(db, project_id=id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Research project with ID '{id}' was not found."
        )

    cache.set(ckey, result, ttl=300)
    return result
