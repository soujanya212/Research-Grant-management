from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.models.database import get_db
from app.core.cache import cache
from app.services.analytics_service import AnalyticsService
from app.models.analytics_schemas import (
    FacultyProfileResponse,
    FacultyDossierResponse,
    FacultyDirectoryResponse,
)

router = APIRouter(prefix="/faculty", tags=["Faculty Profiles"])


@router.get(
    "/directory",
    response_model=FacultyDirectoryResponse,
    summary="List University Faculty Directory",
    description="Returns a searchable and filterable directory of active faculty researchers with grant outlays and publication volumes."
)
def get_faculty_directory(
    dept_id: Optional[str] = Query(None, description="Filter by canonical department ID (e.g. CSE, ECE)"),
    search: Optional[str] = Query(None, description="Search faculty name"),
    limit: int = Query(80, ge=1, le=200, description="Max faculty records to return"),
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = f"faculty:directory:{dept_id}:{search}:{limit}"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_faculty_directory(
        db, dept_id=dept_id, search=search, limit=limit
    )
    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/{id}/dossier",
    response_model=FacultyDossierResponse,
    summary="Get Detailed Faculty Dossier",
    description="Retrieves a full research dossier with interactive word-cloud frequencies, matched funding calls, and quartile bibliometrics."
)
def get_faculty_dossier(
    id: str,
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = f"faculty:dossier:{id}"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_faculty_dossier(db, faculty_id=id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Faculty dossier for '{id}' was not found in research records."
        )

    cache.set(ckey, result, ttl=300)
    return result


@router.get(
    "/{id}/profile",
    response_model=FacultyProfileResponse,
    summary="Get Faculty Research Profile",
    description="Retrieves a comprehensive faculty research dossier including grants as PI/Co-PI, publications, success rate, and active research areas."
)
def get_faculty_profile(
    id: str,
    nocache: bool = Query(False, description="Bypass cache"),
    db: Session = Depends(get_db)
):
    ckey = f"faculty:profile:{id}"
    if not nocache:
        cached_data = cache.get(ckey)
        if cached_data is not None:
            return cached_data

    result = AnalyticsService.get_faculty_profile(db, faculty_id=id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Faculty member with ID '{id}' was not found in research records."
        )

    cache.set(ckey, result, ttl=300)
    return result
