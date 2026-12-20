from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field, ConfigDict


# ==============================================================================
# 1. SUMMARY
# ==============================================================================

class AnalyticsSummaryResponse(BaseModel):
    total_grants: int = Field(description="Total count of all grant records (historical, active, applied)")
    total_sanctioned_lakhs: float = Field(description="Total INR Lakhs sanctioned across all projects")
    total_received_lakhs: float = Field(description="Total INR Lakhs disbursed/received from agencies")
    active_grants: int = Field(description="Count of currently active grants ('In Progress' or newly 'Sanctioned')")
    completed_grants: int = Field(description="Count of completed grant projects")
    applied_grants: int = Field(description="Count of proposals currently in 'Applied' state")
    uc_pending_count: int = Field(description="Count of completed projects with pending Utilization Certificates")
    success_rate_percent: float = Field(description="Estimated applied -> sanctioned conversion rate percentage")
    total_faculty: int = Field(description="Total distinct faculty members registered")
    total_publications: int = Field(description="Total deduplicated university publications")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_grants": 76,
                "total_sanctioned_lakhs": 1786.38,
                "total_received_lakhs": 108.66,
                "active_grants": 32,
                "completed_grants": 42,
                "applied_grants": 2,
                "uc_pending_count": 2,
                "success_rate_percent": 97.4,
                "total_faculty": 1656,
                "total_publications": 528
            }
        }
    )


# ==============================================================================
# 2. BY YEAR
# ==============================================================================

class YearlyAnalyticsItem(BaseModel):
    academic_year: str = Field(description="Academic Year label (e.g., '2022-23')")
    project_count: int = Field(description="Number of projects sanctioned/active in this year")
    sanctioned_lakhs: float = Field(description="Total sanctioned INR Lakhs for this academic year")
    received_lakhs: float = Field(description="Total INR Lakhs received for this year")
    avg_grant_size_lakhs: float = Field(description="Average grant ticket size in INR Lakhs")
    completed_count: int = Field(description="Count of completed projects")
    in_progress_count: int = Field(description="Count of projects currently in progress")
    applied_count: int = Field(description="Count of applied projects")

class YearlyAnalyticsResponse(BaseModel):
    years: List[YearlyAnalyticsItem]
    total_years: int

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_years": 10,
                "years": [
                    {
                        "academic_year": "2024-25",
                        "project_count": 6,
                        "sanctioned_lakhs": 14.50,
                        "received_lakhs": 4.00,
                        "avg_grant_size_lakhs": 2.42,
                        "completed_count": 0,
                        "in_progress_count": 0,
                        "applied_count": 0
                    },
                    {
                        "academic_year": "2022-23",
                        "project_count": 10,
                        "sanctioned_lakhs": 635.99,
                        "received_lakhs": 99.47,
                        "avg_grant_size_lakhs": 63.60,
                        "completed_count": 2,
                        "in_progress_count": 8,
                        "applied_count": 0
                    }
                ]
            }
        }
    )


# ==============================================================================
# 3. BY DEPARTMENT
# ==============================================================================

class DepartmentAnalyticsItem(BaseModel):
    dept_id: str = Field(description="Canonical department identifier (e.g. 'ECE', 'CSE', 'ME')")
    dept_name: str = Field(description="Full department name")
    project_count: int = Field(description="Total projects associated with this department")
    sanctioned_lakhs: float = Field(description="Total INR Lakhs sanctioned")
    received_lakhs: float = Field(description="Total INR Lakhs received")
    faculty_count: int = Field(description="Faculty count affiliated with this department")
    publications_count: int = Field(description="Publications count from this department")

class DepartmentAnalyticsResponse(BaseModel):
    departments: List[DepartmentAnalyticsItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "departments": [
                    {
                        "dept_id": "ECE",
                        "dept_name": "Electronics & Communication Engineering",
                        "project_count": 24,
                        "sanctioned_lakhs": 795.12,
                        "received_lakhs": 50.40,
                        "faculty_count": 14,
                        "publications_count": 88
                    },
                    {
                        "dept_id": "ME",
                        "dept_name": "Mechanical Engineering",
                        "project_count": 15,
                        "sanctioned_lakhs": 243.47,
                        "received_lakhs": 3.70,
                        "faculty_count": 9,
                        "publications_count": 42
                    }
                ]
            }
        }
    )


# ==============================================================================
# 4. BY AGENCY
# ==============================================================================

class AgencyAnalyticsItem(BaseModel):
    agency_id: str = Field(description="Canonical agency ID")
    agency_name: str = Field(description="Full name of funding body")
    agency_type: str = Field(description="Government | Non-Government | Industry | International")
    project_count: int = Field(description="Number of funded projects")
    sanctioned_lakhs: float = Field(description="Total INR Lakhs provided by agency")
    active_count: int = Field(description="Active projects count")
    completed_count: int = Field(description="Completed projects count")

class AgencyAnalyticsResponse(BaseModel):
    agencies: List[AgencyAnalyticsItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "agencies": [
                    {
                        "agency_id": "MEITY",
                        "agency_name": "Ministry of Electronics and Information Technology (MeitY)",
                        "agency_type": "Government",
                        "project_count": 3,
                        "sanctioned_lakhs": 579.77,
                        "active_count": 2,
                        "completed_count": 1
                    },
                    {
                        "agency_id": "SERB_ANRF",
                        "agency_name": "Anusandhan National Research Foundation (ANRF / SERB)",
                        "agency_type": "Government",
                        "project_count": 14,
                        "sanctioned_lakhs": 312.44,
                        "active_count": 5,
                        "completed_count": 9
                    }
                ]
            }
        }
    )


# ==============================================================================
# 5. BY AGENCY TYPE
# ==============================================================================

class AgencyTypeAnalyticsItem(BaseModel):
    agency_type: str = Field(description="Government, Non-Government, Industry, International")
    project_count: int = Field(description="Count of projects")
    sanctioned_lakhs: float = Field(description="Total INR Lakhs sanctioned")
    share_percentage: float = Field(description="Percentage share of total university research grant funding")

class AgencyTypeAnalyticsResponse(BaseModel):
    agency_types: List[AgencyTypeAnalyticsItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "agency_types": [
                    {
                        "agency_type": "Government",
                        "project_count": 68,
                        "sanctioned_lakhs": 1729.86,
                        "share_percentage": 96.84
                    },
                    {
                        "agency_type": "Non-Government",
                        "project_count": 4,
                        "sanctioned_lakhs": 24.22,
                        "share_percentage": 1.36
                    },
                    {
                        "agency_type": "Industry",
                        "project_count": 4,
                        "sanctioned_lakhs": 32.30,
                        "share_percentage": 1.81
                    }
                ]
            }
        }
    )


# ==============================================================================
# 6. BY FACULTY
# ==============================================================================

class FacultyAnalyticsItem(BaseModel):
    faculty_id: str
    name: str
    dept_id: Optional[str] = None
    dept_name: Optional[str] = None
    pi_grants_count: int = Field(description="Number of grants where faculty is PI")
    copi_grants_count: int = Field(description="Number of grants where faculty is Co-PI")
    total_grants_count: int = Field(description="Total grants involved")
    sanctioned_lakhs: float = Field(description="Total INR Lakhs across grants where faculty is PI or Co-PI")
    total_sanctioned_lakhs: float = Field(default=0.0, description="Total INR Lakhs (alias for frontend compatibility)")
    publications_count: int = Field(description="Publications authored by this faculty member")

class FacultyAnalyticsResponse(BaseModel):
    total_faculty: int
    faculty: List[FacultyAnalyticsItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_faculty": 1656,
                "faculty": [
                    {
                        "faculty_id": "fac_saroja-siddamal",
                        "name": "Saroja Siddamal",
                        "dept_id": "ECE",
                        "dept_name": "Electronics & Communication Engineering",
                        "pi_grants_count": 2,
                        "copi_grants_count": 1,
                        "total_grants_count": 3,
                        "sanctioned_lakhs": 531.37,
                        "publications_count": 6
                    }
                ]
            }
        }
    )


# ==============================================================================
# 7. TRENDS (YoY, Rolling 3-year, Share by agency type)
# ==============================================================================

class YoYItem(BaseModel):
    year: str
    sanctioned_lakhs: float
    growth_percent: Optional[float] = Field(description="Percentage change compared to previous year")
    delta_lakhs: Optional[float] = Field(description="Absolute change in INR Lakhs compared to previous year")

class Rolling3YearItem(BaseModel):
    window: str = Field(description="3-year range e.g. '2021-22 to 2023-24'")
    end_year: str
    rolling_sum_lakhs: float = Field(description="Total INR Lakhs sanctioned in the 3-year window")
    rolling_avg_lakhs: float = Field(description="Average annual INR Lakhs in the 3-year window")
    project_count: int = Field(description="Total projects sanctioned in the 3-year window")

class AgencyTypeYearShareItem(BaseModel):
    academic_year: str
    agency_type: str
    sanctioned_lakhs: float
    share_percent: float

class TrendsAnalyticsResponse(BaseModel):
    yoy_growth: List[YoYItem]
    rolling_3year: List[Rolling3YearItem]
    agency_type_share_by_year: List[AgencyTypeYearShareItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "yoy_growth": [
                    {"year": "2021-22", "sanctioned_lakhs": 101.68, "growth_percent": -36.82, "delta_lakhs": -59.26},
                    {"year": "2022-23", "sanctioned_lakhs": 635.99, "growth_percent": 525.48, "delta_lakhs": 534.31},
                    {"year": "2023-24", "sanctioned_lakhs": 94.39, "growth_percent": -85.16, "delta_lakhs": -541.60}
                ],
                "rolling_3year": [
                    {
                        "window": "2020-21 to 2022-23",
                        "end_year": "2022-23",
                        "rolling_sum_lakhs": 898.61,
                        "rolling_avg_lakhs": 299.54,
                        "project_count": 26
                    }
                ],
                "agency_type_share_by_year": [
                    {
                        "academic_year": "2022-23",
                        "agency_type": "Government",
                        "sanctioned_lakhs": 612.27,
                        "share_percent": 96.27
                    }
                ]
            }
        }
    )


# ==============================================================================
# 8. TOP PIS & PENDING UC
# ==============================================================================

class TopPIItem(BaseModel):
    rank: int
    faculty_id: str
    name: str
    dept_id: Optional[str]
    dept_name: Optional[str]
    total_sanctioned_lakhs: float
    pi_grants_count: int
    copi_grants_count: int
    total_grants_count: int
    collaborators_count: int

class TopPIsResponse(BaseModel):
    top_pis: List[TopPIItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "top_pis": [
                    {
                        "rank": 1,
                        "faculty_id": "fac_saroja-siddamal",
                        "name": "Saroja Siddamal",
                        "dept_id": "ECE",
                        "dept_name": "Electronics & Communication Engineering",
                        "total_sanctioned_lakhs": 500.0,
                        "pi_grants_count": 1,
                        "copi_grants_count": 1,
                        "total_grants_count": 2,
                        "collaborators_count": 2
                    }
                ]
            }
        }
    )

class PendingUCItem(BaseModel):
    project_id: str
    title: str
    pi_name: str
    dept_id: str
    agency_id: str
    academic_year: str
    sanctioned_lakhs: Optional[float]
    received_lakhs: Optional[float]
    status: str
    uc_status: str
    remarks: Optional[str]

class PendingUCResponse(BaseModel):
    pending_count: int
    total_pending_sanctioned_lakhs: float
    projects: List[PendingUCItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "pending_count": 2,
                "total_pending_sanctioned_lakhs": 26.88,
                "projects": [
                    {
                        "project_id": "proj_2022_23_06",
                        "title": "Design and development of multi mobile robot path planning and navigation system Framework",
                        "pi_name": "Shridhar Dodamani",
                        "dept_id": "AR",
                        "agency_id": "DASSAULT",
                        "academic_year": "2022-23",
                        "sanctioned_lakhs": 11.0,
                        "received_lakhs": 11.0,
                        "status": "Completed",
                        "uc_status": "UC Pending",
                        "remarks": "Completed (UC Pending) Called 25-10-24"
                    }
                ]
            }
        }
    )


# ==============================================================================
# 9. PUBLICATIONS ANALYTICS
# ==============================================================================

class DeptPubCount(BaseModel):
    dept_id: str
    dept_name: str
    count: int

class TechAreaItem(BaseModel):
    area: str
    count: int

class PublicationsAnalyticsResponse(BaseModel):
    total_publications: int
    by_department: List[DeptPubCount]
    quartile_mix: Dict[str, int] = Field(description="Counts for Q1, Q2, Q3, Q4, Unranked")
    top_technology_areas: List[TechAreaItem]
    faculty_publications: int
    scholar_publications: int
    avg_sjr: Optional[float]
    avg_cite_score: Optional[float]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_publications": 528,
                "by_department": [
                    {"dept_id": "CSE", "dept_name": "Computer Science & Engineering", "count": 142},
                    {"dept_id": "ECE", "dept_name": "Electronics & Communication Engineering", "count": 88}
                ],
                "quartile_mix": {
                    "Q1": 12,
                    "Q2": 38,
                    "Q3": 130,
                    "Q4": 132,
                    "Unranked": 216
                },
                "top_technology_areas": [
                    {"area": "Artificial Intelligence", "count": 64},
                    {"area": "Machine Learning", "count": 58},
                    {"area": "Computer Vision", "count": 24}
                ],
                "faculty_publications": 94,
                "scholar_publications": 434,
                "avg_sjr": 0.42,
                "avg_cite_score": 3.8
            }
        }
    )


# ==============================================================================
# 10. FUNNEL ANALYTICS
# ==============================================================================

class YearFunnelItem(BaseModel):
    academic_year: str
    applied_count: int
    applied_lakhs: float
    sanctioned_count: int
    sanctioned_lakhs: float
    conversion_rate_percent: float

class AgencyFunnelItem(BaseModel):
    agency_id: str
    agency_name: str
    applied_count: int
    sanctioned_count: int
    conversion_rate_percent: float

class FunnelResponse(BaseModel):
    total_applied_count: int
    total_applied_lakhs: float
    total_sanctioned_count: int
    total_sanctioned_lakhs: float
    overall_conversion_rate_percent: float
    by_year: List[YearFunnelItem]
    by_agency: List[AgencyFunnelItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_applied_count": 2,
                "total_applied_lakhs": 18.5,
                "total_sanctioned_count": 74,
                "total_sanctioned_lakhs": 1786.38,
                "overall_conversion_rate_percent": 97.37,
                "by_year": [
                    {
                        "academic_year": "2025-26",
                        "applied_count": 2,
                        "applied_lakhs": 18.5,
                        "sanctioned_count": 0,
                        "sanctioned_lakhs": 0.0,
                        "conversion_rate_percent": 0.0
                    }
                ],
                "by_agency": [
                    {
                        "agency_id": "ICMR",
                        "agency_name": "Indian Council of Medical Research (ICMR)",
                        "applied_count": 1,
                        "sanctioned_count": 1,
                        "conversion_rate_percent": 50.0
                    }
                ]
            }
        }
    )


# ==============================================================================
# 11. PROJECTS (List, Filters, Pagination, Detail)
# ==============================================================================

class ProjectPersonItem(BaseModel):
    faculty_id: str
    name: str
    role: str  # PI | Co-PI
    dept_id: Optional[str] = None

class ProjectItem(BaseModel):
    id: str
    source_file: str
    title: str
    scheme: Optional[str] = None
    agency_id: Optional[str] = None
    agency_name: Optional[str] = None
    agency_type: str
    dept_id: Optional[str] = None
    dept_name: Optional[str] = None
    sanction_date: Optional[str] = None
    award_year: Optional[str] = None
    academic_year: Optional[str] = None
    duration_months: Optional[int] = None
    sanctioned_lakhs: Optional[float] = None
    recurring_lakhs: Optional[float] = None
    non_recurring_lakhs: Optional[float] = None
    received_lakhs: Optional[float] = None
    status: str
    uc_status: Optional[str] = None
    remarks: Optional[str] = None
    investigators: List[ProjectPersonItem] = Field(default_factory=list)

class ProjectListResponse(BaseModel):
    total_count: int
    page: int
    page_size: int
    total_pages: int
    total_sanctioned_lakhs: float
    projects: List[ProjectItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "total_count": 76,
                "page": 1,
                "page_size": 10,
                "total_pages": 8,
                "total_sanctioned_lakhs": 1786.38,
                "projects": [
                    {
                        "id": "proj_2022_23_07",
                        "source_file": "Sanctioned_External_Funded_Projects_2013_2024_Details.csv",
                        "title": "MATOMAC :Development of LPWAN ASIC/SoC",
                        "scheme": None,
                        "agency_id": "MEITY",
                        "agency_name": "Ministry of Electronics and Information Technology (MeitY)",
                        "agency_type": "Government",
                        "dept_id": "ECE",
                        "dept_name": "Electronics & Communication Engineering",
                        "sanction_date": "18/5/2023",
                        "award_year": "2022",
                        "academic_year": "2022-23",
                        "duration_months": 36,
                        "sanctioned_lakhs": 500.0,
                        "recurring_lakhs": 500.0,
                        "non_recurring_lakhs": 0.0,
                        "received_lakhs": 3.825,
                        "status": "In Progress",
                        "uc_status": None,
                        "remarks": "full amount received",
                        "investigators": [
                            {"faculty_id": "fac_saroja-siddamal", "name": "Saroja Siddamal", "role": "PI", "dept_id": "ECE"},
                            {"faculty_id": "fac_suneeta-v-budihal", "name": "Suneeta V Budihal", "role": "Co-PI", "dept_id": "ECE"}
                        ]
                    }
                ]
            }
        }
    )

class AssociatedPublicationItem(BaseModel):
    pub_id: str
    title: str
    year: Optional[int]
    source: Optional[str]
    doi: Optional[str]
    sjr: Optional[float]
    q_rank_scs: Optional[str]

class ProjectDetailResponse(BaseModel):
    project: ProjectItem
    associated_publications: List[AssociatedPublicationItem] = Field(default_factory=list)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "project": {
                    "id": "proj_2022_23_07",
                    "source_file": "Sanctioned_External_Funded_Projects_2013_2024_Details.csv",
                    "title": "MATOMAC :Development of LPWAN ASIC/SoC",
                    "agency_id": "MEITY",
                    "agency_type": "Government",
                    "dept_id": "ECE",
                    "status": "In Progress",
                    "sanctioned_lakhs": 500.0,
                    "investigators": []
                },
                "associated_publications": []
            }
        }
    )


# ==============================================================================
# 12. FACULTY PROFILE
# ==============================================================================

class FacultyGrantItem(BaseModel):
    project_id: str
    title: str
    role: str  # PI | Co-PI
    agency_name: Optional[str]
    sanctioned_lakhs: Optional[float]
    academic_year: Optional[str]
    status: str

class FacultyPublicationItem(BaseModel):
    pub_id: str
    title: str
    year: Optional[int]
    source: Optional[str]
    doi: Optional[str]
    sjr: Optional[float]
    q_rank: Optional[str]
    is_home_author: bool
    technology_areas: List[str] = Field(default_factory=list)

class WordCloudItem(BaseModel):
    text: str
    weight: int
    category: Optional[str] = "tech"

class MatchedFundingCallItem(BaseModel):
    id: str
    title: str
    agency: str
    deadline: str
    days_remaining: int
    max_amount_lakhs: Optional[float]
    match_score: int  # 0 to 100
    match_reasons: List[str]
    tags: List[str]
    url: str
    status: str

class QuartileDistribution(BaseModel):
    q1: int = 0
    q2: int = 0
    q3: int = 0
    q4: int = 0
    unranked: int = 0

class FacultyProfileResponse(BaseModel):
    faculty_id: str
    name: str
    dept_id: Optional[str]
    dept_name: Optional[str]
    email: Optional[str]
    total_grants_count: int
    pi_grants_count: int
    copi_grants_count: int
    active_grants_count: int
    completed_grants_count: int
    total_sanctioned_lakhs: float
    success_rate_percent: Optional[float] = None
    success_rate_status: str = Field(default="NOT_APPLICABLE", description="Status of win rate: CALCULATED, NOT_APPLICABLE, or NO_GRANTS_ON_RECORD")
    research_areas: List[str] = Field(description="Derived technology keywords and research topics")
    grants: List[FacultyGrantItem]
    publications: List[FacultyPublicationItem]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "faculty_id": "fac_saroja-siddamal",
                "name": "Saroja Siddamal",
                "dept_id": "ECE",
                "dept_name": "Electronics & Communication Engineering",
                "email": None,
                "total_grants_count": 3,
                "pi_grants_count": 2,
                "copi_grants_count": 1,
                "active_grants_count": 2,
                "completed_grants_count": 1,
                "total_sanctioned_lakhs": 531.37,
                "success_rate_percent": 100.0,
                "research_areas": ["ASIC Design", "LPWAN", "Precision Agriculture", "Embedded Systems"],
                "grants": [
                    {
                        "project_id": "proj_2022_23_07",
                        "title": "MATOMAC :Development of LPWAN ASIC/SoC",
                        "role": "PI",
                        "agency_name": "Ministry of Electronics and Information Technology (MeitY)",
                        "sanctioned_lakhs": 500.0,
                        "academic_year": "2022-23",
                        "status": "In Progress"
                    }
                ],
                "publications": []
            }
        }
    )

class FacultyDossierResponse(BaseModel):
    faculty_id: str
    name: str
    dept_id: Optional[str]
    dept_name: Optional[str]
    email: Optional[str]
    designation: Optional[str] = "Professor / Researcher"
    total_grants_count: int
    pi_grants_count: int
    copi_grants_count: int
    active_grants_count: int
    completed_grants_count: int
    total_sanctioned_lakhs: float
    success_rate_percent: Optional[float] = None
    success_rate_status: str = Field(default="NOT_APPLICABLE", description="Status of win rate: CALCULATED, NOT_APPLICABLE, or NO_GRANTS_ON_RECORD")
    total_publications_count: int
    research_areas: List[str] = Field(description="Derived technology keywords and research topics")
    grants: List[FacultyGrantItem]
    publications: List[FacultyPublicationItem]
    word_cloud: List[WordCloudItem]
    matched_calls: List[MatchedFundingCallItem]
    quartiles: QuartileDistribution
    avg_sjr: float

class FacultyDirectoryItem(BaseModel):
    faculty_id: str
    name: str
    dept_id: Optional[str]
    dept_name: Optional[str]
    email: Optional[str]
    total_grants_count: int
    sanctioned_lakhs: float
    publications_count: int
    top_areas: List[str]

class FacultyDirectoryResponse(BaseModel):
    total: int
    faculty: List[FacultyDirectoryItem]
