import math
import re
from typing import List, Dict, Any, Optional, Set, Tuple
from collections import Counter, defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_, desc, asc, case

import json
from datetime import datetime, date
from app.models.database import (
    DepartmentModel,
    AgencyModel,
    FacultyModel,
    ProjectModel,
    ProjectPersonModel,
    PublicationModel,
    PublicationAuthorModel,
    FundingCallModel,
)
from app.models.analytics_schemas import (
    AnalyticsSummaryResponse,
    YearlyAnalyticsItem,
    YearlyAnalyticsResponse,
    DepartmentAnalyticsItem,
    DepartmentAnalyticsResponse,
    AgencyAnalyticsItem,
    AgencyAnalyticsResponse,
    AgencyTypeAnalyticsItem,
    AgencyTypeAnalyticsResponse,
    FacultyAnalyticsItem,
    FacultyAnalyticsResponse,
    TrendsAnalyticsResponse,
    YoYItem,
    Rolling3YearItem,
    AgencyTypeYearShareItem,
    TopPIItem,
    TopPIsResponse,
    PendingUCItem,
    PendingUCResponse,
    PublicationsAnalyticsResponse,
    DeptPubCount,
    TechAreaItem,
    FunnelResponse,
    YearFunnelItem,
    AgencyFunnelItem,
    ProjectItem,
    ProjectPersonItem,
    ProjectListResponse,
    ProjectDetailResponse,
    AssociatedPublicationItem,
    FacultyProfileResponse,
    FacultyGrantItem,
    FacultyPublicationItem,
    WordCloudItem,
    MatchedFundingCallItem,
    QuartileDistribution,
    FacultyDossierResponse,
    FacultyDirectoryItem,
    FacultyDirectoryResponse,
)
from app.etl.canonical import (
    resolve_canonical_faculty,
    get_faculty_aliases,
    CANONICAL_FACULTY_IDENTITIES,
)


class AnalyticsService:
    """Core analytics engine providing aggregated metrics, trends, and searches."""

    @staticmethod
    def get_summary(db: Session) -> AnalyticsSummaryResponse:
        """Overview KPIs for the Dean R&D executive dashboard."""
        total_grants = db.query(ProjectModel).count()
        applied_grants = db.query(ProjectModel).filter(ProjectModel.status == "Applied").count()
        completed_grants = db.query(ProjectModel).filter(ProjectModel.status == "Completed").count()
        active_grants = db.query(ProjectModel).filter(
            ProjectModel.status.in_(["In Progress", "Sanctioned"])
        ).count()

        # Sanctioned funding totals (excluding purely applied proposals)
        sanctioned_sum = db.query(func.sum(ProjectModel.sanctioned_lakhs)).filter(
            ProjectModel.status != "Applied",
            ProjectModel.sanctioned_lakhs.isnot(None)
        ).scalar() or 0.0

        received_sum = db.query(func.sum(ProjectModel.received_lakhs)).filter(
            ProjectModel.received_lakhs.isnot(None)
        ).scalar() or 0.0

        # UC Pending: status='Completed' with pending UC or explicit uc_status='UC Pending'
        uc_pending = db.query(ProjectModel).filter(
            or_(
                ProjectModel.uc_status == "UC Pending",
                and_(ProjectModel.remarks.isnot(None), ProjectModel.remarks.ilike("%uc pending%"))
            )
        ).count()

        total_sanctioned_count = total_grants - applied_grants
        success_rate = round(
            (total_sanctioned_count / total_grants) * 100, 2
        ) if total_grants > 0 else 0.0

        total_faculty = db.query(FacultyModel).count()
        total_publications = db.query(PublicationModel).count()

        return AnalyticsSummaryResponse(
            total_grants=total_grants,
            total_sanctioned_lakhs=round(sanctioned_sum, 2),
            total_received_lakhs=round(received_sum, 2),
            active_grants=active_grants,
            completed_grants=completed_grants,
            applied_grants=applied_grants,
            uc_pending_count=uc_pending,
            success_rate_percent=success_rate,
            total_faculty=total_faculty,
            total_publications=total_publications,
        )

    @staticmethod
    def get_by_year(db: Session) -> YearlyAnalyticsResponse:
        """Academic year breakdown of projects, funding amounts, and lifecycle status."""
        projects = db.query(ProjectModel).all()
        by_year: Dict[str, Dict[str, Any]] = defaultdict(lambda: {
            "project_count": 0,
            "sanctioned_lakhs": 0.0,
            "received_lakhs": 0.0,
            "completed": 0,
            "in_progress": 0,
            "applied": 0,
        })

        for p in projects:
            ay = p.academic_year or "Unknown"
            by_year[ay]["project_count"] += 1
            if p.sanctioned_lakhs and p.status != "Applied":
                by_year[ay]["sanctioned_lakhs"] += p.sanctioned_lakhs
            if p.received_lakhs:
                by_year[ay]["received_lakhs"] += p.received_lakhs

            if p.status == "Completed":
                by_year[ay]["completed"] += 1
            elif p.status == "In Progress":
                by_year[ay]["in_progress"] += 1
            elif p.status == "Applied":
                by_year[ay]["applied"] += 1

        items: List[YearlyAnalyticsItem] = []
        # Sort years descending
        for ay in sorted(by_year.keys(), reverse=True):
            data = by_year[ay]
            s_lakhs = round(data["sanctioned_lakhs"], 2)
            r_lakhs = round(data["received_lakhs"], 2)
            # Count funded projects for average
            funded_count = data["project_count"] - data["applied"]
            avg_size = round(s_lakhs / funded_count, 2) if funded_count > 0 else 0.0

            items.append(
                YearlyAnalyticsItem(
                    academic_year=ay,
                    project_count=data["project_count"],
                    sanctioned_lakhs=s_lakhs,
                    received_lakhs=r_lakhs,
                    avg_grant_size_lakhs=avg_size,
                    completed_count=data["completed"],
                    in_progress_count=data["in_progress"],
                    applied_count=data["applied"],
                )
            )

        return YearlyAnalyticsResponse(
            years=items,
            total_years=len(items)
        )

    @staticmethod
    def get_by_department(db: Session) -> DepartmentAnalyticsResponse:
        """Department-wise project count, funding amounts, faculty, and publications."""
        departments = db.query(DepartmentModel).all()
        dept_lookup = {d.id: d.canonical for d in departments}

        # Project aggregations
        proj_stats = db.query(
            ProjectModel.dept_id,
            func.count(ProjectModel.id).label("proj_count"),
            func.sum(ProjectModel.sanctioned_lakhs).label("tot_sanctioned"),
            func.sum(ProjectModel.received_lakhs).label("tot_received"),
        ).group_by(ProjectModel.dept_id).all()

        dept_projects: Dict[str, Dict[str, Any]] = defaultdict(lambda: {
            "proj_count": 0, "sanctioned": 0.0, "received": 0.0
        })
        for r in proj_stats:
            d_id = r[0] or "OTHERS"
            dept_projects[d_id]["proj_count"] = r[1]
            dept_projects[d_id]["sanctioned"] = round(r[2], 2) if r[2] else 0.0
            dept_projects[d_id]["received"] = round(r[3], 2) if r[3] else 0.0

        # Faculty count per dept
        fac_counts = dict(
            db.query(FacultyModel.dept_id, func.count(FacultyModel.id))
            .filter(FacultyModel.dept_id.isnot(None))
            .group_by(FacultyModel.dept_id)
            .all()
        )

        # Publications count per dept (via home authors)
        pub_counts = dict(
            db.query(FacultyModel.dept_id, func.count(func.distinct(PublicationAuthorModel.pub_id)))
            .join(PublicationAuthorModel, FacultyModel.id == PublicationAuthorModel.faculty_id)
            .filter(FacultyModel.dept_id.isnot(None), PublicationAuthorModel.is_home_author.is_(True))
            .group_by(FacultyModel.dept_id)
            .all()
        )

        items: List[DepartmentAnalyticsItem] = []
        for d_id, canonical in dept_lookup.items():
            p_data = dept_projects.get(d_id, {"proj_count": 0, "sanctioned": 0.0, "received": 0.0})
            items.append(
                DepartmentAnalyticsItem(
                    dept_id=d_id,
                    dept_name=canonical,
                    project_count=p_data["proj_count"],
                    sanctioned_lakhs=p_data["sanctioned"],
                    received_lakhs=p_data["received"],
                    faculty_count=fac_counts.get(d_id, 0),
                    publications_count=pub_counts.get(d_id, 0),
                )
            )

        items.sort(key=lambda x: (x.sanctioned_lakhs, x.project_count), reverse=True)
        return DepartmentAnalyticsResponse(departments=items)

    @staticmethod
    def get_by_agency(db: Session) -> AgencyAnalyticsResponse:
        """Agency-wise distribution of funded research grants and amounts."""
        agencies = db.query(AgencyModel).all()
        agency_lookup = {a.id: (a.canonical, a.type) for a in agencies}

        stats = db.query(
            ProjectModel.agency_id,
            func.count(ProjectModel.id),
            func.sum(ProjectModel.sanctioned_lakhs),
            func.sum(case((ProjectModel.status.in_(["In Progress", "Sanctioned"]), 1), else_=0)),
            func.sum(case((ProjectModel.status == "Completed", 1), else_=0)),
        ).group_by(ProjectModel.agency_id).all()

        items: List[AgencyAnalyticsItem] = []
        for r in stats:
            a_id = r[0] or "OTHERS"
            a_name, a_type = agency_lookup.get(a_id, ("Other Agencies", "Non-Government"))
            s_lakhs = round(r[2], 2) if r[2] else 0.0

            items.append(
                AgencyAnalyticsItem(
                    agency_id=a_id,
                    agency_name=a_name,
                    agency_type=a_type,
                    project_count=r[1],
                    sanctioned_lakhs=s_lakhs,
                    active_count=r[3] or 0,
                    completed_count=r[4] or 0,
                )
            )

        items.sort(key=lambda x: (x.sanctioned_lakhs, x.project_count), reverse=True)
        return AgencyAnalyticsResponse(agencies=items)

    @staticmethod
    def get_by_agency_type(db: Session) -> AgencyTypeAnalyticsResponse:
        """Distribution of funding across Government, Industry, Non-Government, International."""
        stats = db.query(
            ProjectModel.agency_type,
            func.count(ProjectModel.id),
            func.sum(ProjectModel.sanctioned_lakhs),
        ).filter(ProjectModel.status != "Applied").group_by(ProjectModel.agency_type).all()

        total_sanctioned = sum((r[2] or 0.0) for r in stats)
        items: List[AgencyTypeAnalyticsItem] = []

        for r in stats:
            a_type = r[0] or "Non-Government"
            s_lakhs = round(r[2], 2) if r[2] else 0.0
            share = round((s_lakhs / total_sanctioned) * 100, 2) if total_sanctioned > 0 else 0.0

            items.append(
                AgencyTypeAnalyticsItem(
                    agency_type=a_type,
                    project_count=r[1],
                    sanctioned_lakhs=s_lakhs,
                    share_percentage=share,
                )
            )

        items.sort(key=lambda x: x.sanctioned_lakhs, reverse=True)
        return AgencyTypeAnalyticsResponse(agency_types=items)

    @staticmethod
    def get_by_faculty(db: Session, limit: int = 50) -> FacultyAnalyticsResponse:
        """Faculty-level grant portfolio, leadership as PI vs Co-PI, and publication count."""
        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}

        # Grants by faculty & role
        grant_links = db.query(
            ProjectPersonModel.faculty_id,
            ProjectPersonModel.role,
            ProjectModel.sanctioned_lakhs,
        ).join(ProjectModel, ProjectPersonModel.project_id == ProjectModel.id).all()

        fac_grants: Dict[str, Dict[str, Any]] = defaultdict(lambda: {
            "pi_count": 0, "copi_count": 0, "total_count": 0, "sanctioned_lakhs": 0.0
        })

        for f_id, role, amt in grant_links:
            fac_grants[f_id]["total_count"] += 1
            if role == "PI":
                fac_grants[f_id]["pi_count"] += 1
            else:
                fac_grants[f_id]["copi_count"] += 1
            if amt:
                fac_grants[f_id]["sanctioned_lakhs"] += amt

        # Publications by faculty
        pub_counts = dict(
            db.query(PublicationAuthorModel.faculty_id, func.count(PublicationAuthorModel.pub_id))
            .group_by(PublicationAuthorModel.faculty_id).all()
        )

        all_fac = db.query(FacultyModel).all()
        items: List[FacultyAnalyticsItem] = []

        for f in all_fac:
            g_data = fac_grants.get(f.id, {"pi_count": 0, "copi_count": 0, "total_count": 0, "sanctioned_lakhs": 0.0})
            p_cnt = pub_counts.get(f.id, 0)
            if g_data["total_count"] == 0 and p_cnt == 0:
                continue

            items.append(
                FacultyAnalyticsItem(
                    faculty_id=f.id,
                    name=f.name,
                    dept_id=f.dept_id,
                    dept_name=departments.get(f.dept_id),
                    pi_grants_count=g_data["pi_count"],
                    copi_grants_count=g_data["copi_count"],
                    total_grants_count=g_data["total_count"],
                    sanctioned_lakhs=round(g_data["sanctioned_lakhs"], 2),
                    total_sanctioned_lakhs=round(g_data["sanctioned_lakhs"], 2),
                    publications_count=p_cnt,
                )
            )

        items.sort(key=lambda x: (x.sanctioned_lakhs, x.total_grants_count, x.publications_count), reverse=True)
        return FacultyAnalyticsResponse(
            total_faculty=len(all_fac),
            faculty=items[:limit]
        )

    @staticmethod
    def get_trends(db: Session) -> TrendsAnalyticsResponse:
        """
        Computes YoY growth rates, 3-year rolling averages,
        and agency type share evolution.
        """
        # Collect yearly totals in chronological order
        yearly_rows = db.query(
            ProjectModel.academic_year,
            func.sum(ProjectModel.sanctioned_lakhs),
            func.count(ProjectModel.id)
        ).filter(
            ProjectModel.status != "Applied",
            ProjectModel.sanctioned_lakhs.isnot(None),
            ProjectModel.academic_year.isnot(None)
        ).group_by(ProjectModel.academic_year).all()

        # Parse and sort chronologically by starting year
        def get_start_year(ay: str) -> int:
            m = re.search(r"(\d{4})", ay)
            return int(m.group(1)) if m else 0

        sorted_years = sorted(yearly_rows, key=lambda r: get_start_year(r[0]))

        # 1. YoY Growth
        yoy_items: List[YoYItem] = []
        prev_amt: Optional[float] = None

        for ay, amt, _ in sorted_years:
            val = round(amt, 2) if amt else 0.0
            if prev_amt is not None and prev_amt > 0:
                delta = round(val - prev_amt, 2)
                growth = round((delta / prev_amt) * 100, 2)
            else:
                growth = None
                delta = None

            yoy_items.append(
                YoYItem(
                    year=ay,
                    sanctioned_lakhs=val,
                    growth_percent=growth,
                    delta_lakhs=delta,
                )
            )
            prev_amt = val

        # 2. Rolling 3-year windows
        rolling_items: List[Rolling3YearItem] = []
        for i in range(len(sorted_years) - 2):
            w = sorted_years[i:i + 3]
            start_label = w[0][0]
            end_label = w[2][0]
            roll_sum = sum((r[1] or 0.0) for r in w)
            roll_cnt = sum(r[2] for r in w)
            rolling_items.append(
                Rolling3YearItem(
                    window=f"{start_label} to {end_label}",
                    end_year=end_label,
                    rolling_sum_lakhs=round(roll_sum, 2),
                    rolling_avg_lakhs=round(roll_sum / 3, 2),
                    project_count=roll_cnt,
                )
            )

        # 3. Agency Type Share by Year
        agency_year_stats = db.query(
            ProjectModel.academic_year,
            ProjectModel.agency_type,
            func.sum(ProjectModel.sanctioned_lakhs)
        ).filter(
            ProjectModel.status != "Applied",
            ProjectModel.sanctioned_lakhs.isnot(None)
        ).group_by(ProjectModel.academic_year, ProjectModel.agency_type).all()

        year_totals = defaultdict(float)
        for ay, atype, amt in agency_year_stats:
            year_totals[ay] += (amt or 0.0)

        share_items: List[AgencyTypeYearShareItem] = []
        for ay, atype, amt in agency_year_stats:
            val = round(amt, 2) if amt else 0.0
            ytot = year_totals[ay]
            share = round((val / ytot) * 100, 2) if ytot > 0 else 0.0
            share_items.append(
                AgencyTypeYearShareItem(
                    academic_year=ay,
                    agency_type=atype or "Government",
                    sanctioned_lakhs=val,
                    share_percent=share,
                )
            )

        return TrendsAnalyticsResponse(
            yoy_growth=yoy_items,
            rolling_3year=rolling_items,
            agency_type_share_by_year=share_items,
        )

    @staticmethod
    def get_top_pis(db: Session, limit: int = 10) -> TopPIsResponse:
        """Rank leading Principal Investigators by total research grants won."""
        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}

        # Fetch projects where person is PI
        pi_links = db.query(
            ProjectPersonModel.faculty_id,
            ProjectModel.id,
            ProjectModel.sanctioned_lakhs,
            FacultyModel.name,
            FacultyModel.dept_id,
        ).join(ProjectModel, ProjectPersonModel.project_id == ProjectModel.id)\
         .join(FacultyModel, ProjectPersonModel.faculty_id == FacultyModel.id)\
         .filter(ProjectPersonModel.role == "PI")\
         .all()

        pi_stats: Dict[str, Dict[str, Any]] = defaultdict(lambda: {
            "name": "", "dept_id": None, "sanctioned_lakhs": 0.0, "pi_count": 0, "project_ids": set()
        })

        for fac_id, proj_id, amt, name, dept in pi_links:
            pi_stats[fac_id]["name"] = name
            pi_stats[fac_id]["dept_id"] = dept
            pi_stats[fac_id]["pi_count"] += 1
            pi_stats[fac_id]["project_ids"].add(proj_id)
            if amt:
                pi_stats[fac_id]["sanctioned_lakhs"] += amt

        # Get Co-PI counts and collaborator counts
        ranked: List[TopPIItem] = []
        for fac_id, s in pi_stats.items():
            proj_set = s["project_ids"]
            # Collaborators: other faculty on the same projects
            collab_count = db.query(func.count(func.distinct(ProjectPersonModel.faculty_id)))\
                .filter(
                    ProjectPersonModel.project_id.in_(proj_set),
                    ProjectPersonModel.faculty_id != fac_id
                ).scalar() or 0

            # Co-PI count for this faculty
            copi_cnt = db.query(ProjectPersonModel).filter(
                ProjectPersonModel.faculty_id == fac_id,
                ProjectPersonModel.role == "Co-PI"
            ).count()

            ranked.append(
                TopPIItem(
                    rank=0,
                    faculty_id=fac_id,
                    name=s["name"],
                    dept_id=s["dept_id"],
                    dept_name=departments.get(s["dept_id"]),
                    total_sanctioned_lakhs=round(s["sanctioned_lakhs"], 2),
                    pi_grants_count=s["pi_count"],
                    copi_grants_count=copi_cnt,
                    total_grants_count=s["pi_count"] + copi_cnt,
                    collaborators_count=collab_count,
                )
            )

        ranked.sort(key=lambda x: (x.total_sanctioned_lakhs, x.pi_grants_count), reverse=True)
        for idx, item in enumerate(ranked[:limit]):
            item.rank = idx + 1

        return TopPIsResponse(top_pis=ranked[:limit])

    @staticmethod
    def get_pending_uc(db: Session) -> PendingUCResponse:
        """Projects with pending Utilization Certificates requiring Dean R&D clearance."""
        pending_projects = db.query(ProjectModel).filter(
            or_(
                ProjectModel.uc_status == "UC Pending",
                and_(ProjectModel.remarks.isnot(None), ProjectModel.remarks.ilike("%uc pending%"))
            )
        ).all()

        items: List[PendingUCItem] = []
        tot_pending = 0.0

        for p in pending_projects:
            # Look up PI
            pi_person = db.query(FacultyModel.name).join(
                ProjectPersonModel, FacultyModel.id == ProjectPersonModel.faculty_id
            ).filter(
                ProjectPersonModel.project_id == p.id,
                ProjectPersonModel.role == "PI"
            ).first()

            pi_name = pi_person[0] if pi_person else "Unknown PI"
            amt = p.sanctioned_lakhs or 0.0
            tot_pending += amt

            items.append(
                PendingUCItem(
                    project_id=p.id,
                    title=p.title,
                    pi_name=pi_name,
                    dept_id=p.dept_id or "OTHERS",
                    agency_id=p.agency_id or "OTHERS",
                    academic_year=p.academic_year or "Unknown",
                    sanctioned_lakhs=p.sanctioned_lakhs,
                    received_lakhs=p.received_lakhs,
                    status=p.status,
                    uc_status=p.uc_status or "UC Pending",
                    remarks=p.remarks,
                )
            )

        return PendingUCResponse(
            pending_count=len(items),
            total_pending_sanctioned_lakhs=round(tot_pending, 2),
            projects=items,
        )

    @staticmethod
    def get_publications_analytics(db: Session) -> PublicationsAnalyticsResponse:
        """Bibliometric analytics: department distribution, quartile mix, and research topics."""
        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}
        pubs = db.query(PublicationModel).all()

        total_pubs = len(pubs)
        quartile_mix = Counter()
        tech_counter = Counter()
        faculty_pubs = 0
        scholar_pubs = 0
        sjr_vals = []
        cite_vals = []

        for p in pubs:
            # Quartile mix
            q = p.q_rank_scs or p.q_rank_wos or "Unranked"
            q_clean = q.strip().upper()
            if q_clean in ["Q1", "Q2", "Q3", "Q4"]:
                quartile_mix[q_clean] += 1
            else:
                quartile_mix["Unranked"] += 1

            # Category flags
            if p.is_faculty:
                faculty_pubs += 1
            if p.is_scholar:
                scholar_pubs += 1

            # Bibliometrics
            if p.sjr is not None:
                sjr_vals.append(p.sjr)
            if p.cite_score is not None:
                cite_vals.append(p.cite_score)

            # Technology areas
            if p.technology_areas:
                areas = [a.strip() for a in p.technology_areas.split(",") if a.strip()]
                for a in areas:
                    tech_counter[a] += 1

        # By department (through home author linkages)
        dept_counts = dict(
            db.query(FacultyModel.dept_id, func.count(func.distinct(PublicationAuthorModel.pub_id)))
            .join(PublicationAuthorModel, FacultyModel.id == PublicationAuthorModel.faculty_id)
            .filter(FacultyModel.dept_id.isnot(None), PublicationAuthorModel.is_home_author.is_(True))
            .group_by(FacultyModel.dept_id)
            .all()
        )

        dept_pub_list = [
            DeptPubCount(
                dept_id=d_id,
                dept_name=departments.get(d_id, d_id),
                count=count
            )
            for d_id, count in sorted(dept_counts.items(), key=lambda x: x[1], reverse=True)
        ]

        top_tech = [
            TechAreaItem(area=area, count=count)
            for area, count in tech_counter.most_common(20)
        ]

        avg_sjr = round(sum(sjr_vals) / len(sjr_vals), 4) if sjr_vals else None
        avg_cite = round(sum(cite_vals) / len(cite_vals), 2) if cite_vals else None

        return PublicationsAnalyticsResponse(
            total_publications=total_pubs,
            by_department=dept_pub_list,
            quartile_mix=dict(quartile_mix),
            top_technology_areas=top_tech,
            faculty_publications=faculty_pubs,
            scholar_publications=scholar_pubs,
            avg_sjr=avg_sjr,
            avg_cite_score=avg_cite,
        )

    @staticmethod
    def get_funnel(db: Session) -> FunnelResponse:
        """Applied -> Sanctioned grant conversion funnel by year and agency."""
        agencies = {a.id: a.canonical for a in db.query(AgencyModel).all()}

        # Overall numbers
        applied_total = db.query(func.count(ProjectModel.id), func.sum(ProjectModel.sanctioned_lakhs))\
            .filter(ProjectModel.status == "Applied").first()
        sanctioned_total = db.query(func.count(ProjectModel.id), func.sum(ProjectModel.sanctioned_lakhs))\
            .filter(ProjectModel.status != "Applied").first()

        tot_app_cnt = applied_total[0] or 0
        tot_app_lakhs = round(applied_total[1] or 0.0, 2)
        tot_sanc_cnt = sanctioned_total[0] or 0
        tot_sanc_lakhs = round(sanctioned_total[1] or 0.0, 2)

        total_proposals = tot_app_cnt + tot_sanc_cnt
        overall_conv = round((tot_sanc_cnt / total_proposals) * 100, 2) if total_proposals > 0 else 0.0

        # By Year
        year_applied_rows = db.query(ProjectModel.academic_year).filter(ProjectModel.status == "Applied").distinct().all()
        year_sanc_rows = db.query(ProjectModel.academic_year).filter(ProjectModel.status != "Applied").distinct().all()
        all_years = sorted(set([r[0] for r in year_applied_rows if r[0]] + [r[0] for r in year_sanc_rows if r[0]]), reverse=True)
        by_year_items: List[YearFunnelItem] = []

        for ay in all_years:
            app_cnt = db.query(ProjectModel).filter(ProjectModel.academic_year == ay, ProjectModel.status == "Applied").count()
            app_lakhs = db.query(func.sum(ProjectModel.sanctioned_lakhs)).filter(ProjectModel.academic_year == ay, ProjectModel.status == "Applied").scalar() or 0.0
            sanc_cnt = db.query(ProjectModel).filter(ProjectModel.academic_year == ay, ProjectModel.status != "Applied").count()
            sanc_lakhs = db.query(func.sum(ProjectModel.sanctioned_lakhs)).filter(ProjectModel.academic_year == ay, ProjectModel.status != "Applied").scalar() or 0.0

            sub_tot = app_cnt + sanc_cnt
            c_rate = round((sanc_cnt / sub_tot) * 100, 2) if sub_tot > 0 else 0.0
            by_year_items.append(
                YearFunnelItem(
                    academic_year=ay,
                    applied_count=app_cnt,
                    applied_lakhs=round(app_lakhs, 2),
                    sanctioned_count=sanc_cnt,
                    sanctioned_lakhs=round(sanc_lakhs, 2),
                    conversion_rate_percent=c_rate,
                )
            )

        # By Agency
        agency_applied = dict(
            db.query(ProjectModel.agency_id, func.count(ProjectModel.id))
            .filter(ProjectModel.status == "Applied")
            .group_by(ProjectModel.agency_id).all()
        )
        agency_sanctioned = dict(
            db.query(ProjectModel.agency_id, func.count(ProjectModel.id))
            .filter(ProjectModel.status != "Applied")
            .group_by(ProjectModel.agency_id).all()
        )

        all_agencies = sorted(set(list(agency_applied.keys()) + list(agency_sanctioned.keys())))
        by_agency_items: List[AgencyFunnelItem] = []

        for a_id in all_agencies:
            a_clean = a_id or "OTHERS"
            app_cnt = agency_applied.get(a_id, 0)
            sanc_cnt = agency_sanctioned.get(a_id, 0)
            sub_tot = app_cnt + sanc_cnt
            c_rate = round((sanc_cnt / sub_tot) * 100, 2) if sub_tot > 0 else 0.0

            by_agency_items.append(
                AgencyFunnelItem(
                    agency_id=a_clean,
                    agency_name=agencies.get(a_clean, a_clean),
                    applied_count=app_cnt,
                    sanctioned_count=sanc_cnt,
                    conversion_rate_percent=c_rate,
                )
            )

        by_agency_items.sort(key=lambda x: (x.sanctioned_count, x.applied_count), reverse=True)

        return FunnelResponse(
            total_applied_count=tot_app_cnt,
            total_applied_lakhs=tot_app_lakhs,
            total_sanctioned_count=tot_sanc_cnt,
            total_sanctioned_lakhs=tot_sanc_lakhs,
            overall_conversion_rate_percent=overall_conv,
            by_year=by_year_items,
            by_agency=by_agency_items,
        )

    @staticmethod
    def get_projects(
        db: Session,
        dept_id: Optional[str] = None,
        agency_id: Optional[str] = None,
        agency_type: Optional[str] = None,
        academic_year: Optional[str] = None,
        status: Optional[str] = None,
        min_lakhs: Optional[float] = None,
        max_lakhs: Optional[float] = None,
        pi_name: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: str = "sanctioned_lakhs",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 10,
    ) -> ProjectListResponse:
        """Search, filter, sort, and paginate through research grant projects."""
        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}
        agencies = {a.id: a.canonical for a in db.query(AgencyModel).all()}

        query = db.query(ProjectModel)

        # Filters
        if dept_id and isinstance(dept_id, str):
            query = query.filter(ProjectModel.dept_id == dept_id)
        if agency_id and isinstance(agency_id, str):
            query = query.filter(ProjectModel.agency_id == agency_id)
        if agency_type and isinstance(agency_type, str):
            query = query.filter(ProjectModel.agency_type.ilike(agency_type))
        if academic_year and isinstance(academic_year, str):
            query = query.filter(ProjectModel.academic_year == academic_year)
        if status and isinstance(status, str):
            query = query.filter(ProjectModel.status.ilike(status))
        if isinstance(min_lakhs, (int, float)):
            query = query.filter(ProjectModel.sanctioned_lakhs >= float(min_lakhs))
        if isinstance(max_lakhs, (int, float)):
            query = query.filter(ProjectModel.sanctioned_lakhs <= float(max_lakhs))
        if pi_name and isinstance(pi_name, str):
            query = query.join(ProjectPersonModel, ProjectModel.id == ProjectPersonModel.project_id)\
                         .join(FacultyModel, ProjectPersonModel.faculty_id == FacultyModel.id)\
                         .filter(FacultyModel.name.ilike(f"%{pi_name}%"))
        if search and isinstance(search, str):
            s_term = f"%{search}%"
            query = query.filter(
                or_(
                    ProjectModel.title.ilike(s_term),
                    ProjectModel.scheme.ilike(s_term),
                    ProjectModel.remarks.ilike(s_term),
                )
            )

        # Total counts & filtered sum
        total_count = query.count()
        tot_lakhs = query.with_entities(func.sum(ProjectModel.sanctioned_lakhs)).scalar() or 0.0

        # Sorting
        sort_by_str = sort_by if isinstance(sort_by, str) else "sanctioned_lakhs"
        sort_order_str = sort_order if isinstance(sort_order, str) else "desc"
        sort_col = getattr(ProjectModel, sort_by_str, ProjectModel.sanctioned_lakhs)
        if sort_order_str.lower() == "asc":
            query = query.order_by(asc(sort_col))
        else:
            query = query.order_by(desc(sort_col))

        # Pagination
        p_safe = max(1, page if isinstance(page, int) else 1)
        ps_safe = max(1, min(100, page_size if isinstance(page_size, int) else 10))
        total_pages = math.ceil(total_count / ps_safe) if total_count > 0 else 1
        offset = (p_safe - 1) * ps_safe

        paged_records = query.offset(offset).limit(ps_safe).all()

        # Build items
        items: List[ProjectItem] = []
        for p in paged_records:
            # Query investigators
            inv_rows = db.query(
                FacultyModel.id, FacultyModel.name, ProjectPersonModel.role, FacultyModel.dept_id
            ).join(ProjectPersonModel, FacultyModel.id == ProjectPersonModel.faculty_id)\
             .filter(ProjectPersonModel.project_id == p.id).all()

            investigators = [
                ProjectPersonItem(
                    faculty_id=r[0], name=r[1], role=r[2], dept_id=r[3]
                )
                for r in inv_rows
            ]

            items.append(
                ProjectItem(
                    id=p.id,
                    source_file=p.source_file,
                    title=p.title,
                    scheme=p.scheme,
                    agency_id=p.agency_id,
                    agency_name=agencies.get(p.agency_id),
                    agency_type=p.agency_type,
                    dept_id=p.dept_id,
                    dept_name=departments.get(p.dept_id),
                    sanction_date=p.sanction_date,
                    award_year=p.award_year,
                    academic_year=p.academic_year,
                    duration_months=p.duration_months,
                    sanctioned_lakhs=p.sanctioned_lakhs,
                    recurring_lakhs=p.recurring_lakhs,
                    non_recurring_lakhs=p.non_recurring_lakhs,
                    received_lakhs=p.received_lakhs,
                    status=p.status,
                    uc_status=p.uc_status,
                    remarks=p.remarks,
                    investigators=investigators,
                )
            )

        return ProjectListResponse(
            total_count=total_count,
            page=p_safe,
            page_size=ps_safe,
            total_pages=total_pages,
            total_sanctioned_lakhs=round(tot_lakhs, 2),
            projects=items,
        )

    @staticmethod
    def get_project_detail(db: Session, project_id: str) -> Optional[ProjectDetailResponse]:
        """Fetch complete project dossier including investigators and associated publications."""
        p = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
        if not p:
            return None

        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}
        agencies = {a.id: a.canonical for a in db.query(AgencyModel).all()}

        # Investigators
        inv_rows = db.query(
            FacultyModel.id, FacultyModel.name, ProjectPersonModel.role, FacultyModel.dept_id
        ).join(ProjectPersonModel, FacultyModel.id == ProjectPersonModel.faculty_id)\
         .filter(ProjectPersonModel.project_id == p.id).all()

        investigators = [
            ProjectPersonItem(
                faculty_id=r[0], name=r[1], role=r[2], dept_id=r[3]
            )
            for r in inv_rows
        ]

        proj_item = ProjectItem(
            id=p.id,
            source_file=p.source_file,
            title=p.title,
            scheme=p.scheme,
            agency_id=p.agency_id,
            agency_name=agencies.get(p.agency_id),
            agency_type=p.agency_type,
            dept_id=p.dept_id,
            dept_name=departments.get(p.dept_id),
            sanction_date=p.sanction_date,
            award_year=p.award_year,
            academic_year=p.academic_year,
            duration_months=p.duration_months,
            sanctioned_lakhs=p.sanctioned_lakhs,
            recurring_lakhs=p.recurring_lakhs,
            non_recurring_lakhs=p.non_recurring_lakhs,
            received_lakhs=p.received_lakhs,
            status=p.status,
            uc_status=p.uc_status,
            remarks=p.remarks,
            investigators=investigators,
        )

        # Associated publications by matching faculty authors
        fac_ids = [inv.faculty_id for inv in investigators]
        assoc_pubs = []
        if fac_ids:
            pub_records = db.query(PublicationModel).join(
                PublicationAuthorModel, PublicationModel.pub_id == PublicationAuthorModel.pub_id
            ).filter(
                PublicationAuthorModel.faculty_id.in_(fac_ids)
            ).distinct().limit(10).all()

            for pub in pub_records:
                assoc_pubs.append(
                    AssociatedPublicationItem(
                        pub_id=pub.pub_id,
                        title=pub.title,
                        year=pub.year,
                        source=pub.source,
                        doi=pub.doi,
                        sjr=pub.sjr,
                        q_rank_scs=pub.q_rank_scs,
                    )
                )

        return ProjectDetailResponse(
            project=proj_item,
            associated_publications=assoc_pubs,
        )

    @staticmethod
    def _resolve_faculty_and_target_ids(db: Session, faculty_id: str) -> Tuple[Optional[FacultyModel], List[str]]:
        """Resolves input faculty_id (or alias) to the canonical FacultyModel and all its associated slug IDs."""
        can_id, _, _ = resolve_canonical_faculty(faculty_id)
        fac = db.query(FacultyModel).filter(FacultyModel.id == can_id).first()
        if not fac:
            fac = db.query(FacultyModel).filter(FacultyModel.id == faculty_id).first()
        if not fac:
            return None, [faculty_id]
        aliases = list(set([fac.id] + get_faculty_aliases(fac.id)))
        return fac, aliases

    @staticmethod
    def get_faculty_profile(db: Session, faculty_id: str) -> Optional[FacultyProfileResponse]:
        """Comprehensive research profile of a faculty member with verified grants and publications."""
        fac, target_ids = AnalyticsService._resolve_faculty_and_target_ids(db, faculty_id)
        if not fac:
            return None

        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}
        agencies = {a.id: a.canonical for a in db.query(AgencyModel).all()}

        # Fetch grants across canonical ID and all aliases
        grant_rows = db.query(
            ProjectModel.id,
            ProjectModel.title,
            ProjectPersonModel.role,
            ProjectModel.agency_id,
            ProjectModel.sanctioned_lakhs,
            ProjectModel.academic_year,
            ProjectModel.status,
        ).join(ProjectPersonModel, ProjectModel.id == ProjectPersonModel.project_id)\
         .filter(ProjectPersonModel.faculty_id.in_(target_ids)).all()

        # Deduplicate projects across aliases while prioritizing PI over Co-PI role
        proj_dict: Dict[str, Dict[str, Any]] = {}
        for p_id, p_title, p_role, a_id, amt, ay, p_stat in grant_rows:
            if p_id not in proj_dict:
                proj_dict[p_id] = {
                    "id": p_id,
                    "title": p_title,
                    "role": p_role,
                    "agency_id": a_id,
                    "sanctioned_lakhs": amt,
                    "academic_year": ay,
                    "status": p_stat,
                }
            else:
                if p_role == "PI":
                    proj_dict[p_id]["role"] = "PI"

        pi_count = 0
        copi_count = 0
        active_count = 0
        completed_count = 0
        tot_lakhs = 0.0
        grants_list: List[FacultyGrantItem] = []

        for p_id, p_info in proj_dict.items():
            p_role = p_info["role"]
            p_stat = p_info["status"]
            ay = p_info["academic_year"]
            amt = p_info["sanctioned_lakhs"]

            if p_role == "PI":
                pi_count += 1
            else:
                copi_count += 1

            # Active vs Completed project classification:
            # Active: status in ["In Progress", "Sanctioned"] and academic_year >= "2022-23"
            # Completed: status == "Completed" or academic_year < "2022-23" (historical grants)
            if p_stat in ["In Progress", "Sanctioned"] and (ay is None or ay >= "2022-23"):
                active_count += 1
            elif p_stat == "Completed" or (ay is not None and ay < "2022-23" and p_stat != "Applied"):
                completed_count += 1

            if amt and p_stat != "Applied":
                tot_lakhs += amt

            grants_list.append(
                FacultyGrantItem(
                    project_id=p_id,
                    title=p_info["title"],
                    role=p_role,
                    agency_name=agencies.get(p_info["agency_id"], p_info["agency_id"]),
                    sanctioned_lakhs=amt,
                    academic_year=ay,
                    status=p_stat,
                )
            )

        # Sort grants list by academic year desc
        grants_list.sort(key=lambda g: str(g.academic_year or ""), reverse=True)

        # Publications across canonical ID and aliases
        pub_rows = db.query(
            PublicationModel, PublicationAuthorModel.is_home_author
        ).join(PublicationAuthorModel, PublicationModel.pub_id == PublicationAuthorModel.pub_id)\
         .filter(PublicationAuthorModel.faculty_id.in_(target_ids))\
         .order_by(desc(PublicationModel.year))\
         .all()

        seen_pubs: Set[str] = set()
        pubs_list: List[FacultyPublicationItem] = []
        research_keywords = set()

        for pub, is_home in pub_rows:
            if pub.pub_id in seen_pubs:
                continue
            seen_pubs.add(pub.pub_id)

            tech_areas_list = [k.strip() for k in pub.technology_areas.split(",") if k.strip() and k.strip().lower() != "not available"] if pub.technology_areas else []
            pubs_list.append(
                FacultyPublicationItem(
                    pub_id=pub.pub_id,
                    title=pub.title,
                    year=pub.year,
                    source=pub.source,
                    doi=pub.doi,
                    sjr=pub.sjr,
                    q_rank=pub.q_rank_scs or pub.q_rank_wos,
                    is_home_author=is_home,
                    technology_areas=tech_areas_list,
                )
            )
            for k_clean in tech_areas_list:
                if len(k_clean) > 2:
                    research_keywords.add(k_clean)

        # Also extract research keywords from grant titles
        for g in grants_list:
            for word in re.findall(r'[A-Za-z]{4,}', g.title):
                if word.lower() not in ["development", "study", "using", "design", "based", "project"]:
                    research_keywords.add(word.capitalize())

        total_grants = len(proj_dict)
        applied_grants = sum(1 for p in proj_dict.values() if p["status"] == "Applied")

        # Win rate: N/A when application rejection history is not recorded in institutional spreadsheets
        if total_grants == 0:
            success_rate = None
            success_rate_status = "NO_GRANTS_ON_RECORD"
        else:
            success_rate = None
            success_rate_status = "NOT_APPLICABLE"

        return FacultyProfileResponse(
            faculty_id=fac.id,
            name=fac.name,
            dept_id=fac.dept_id,
            dept_name=departments.get(fac.dept_id),
            email=fac.email,
            total_grants_count=total_grants,
            pi_grants_count=pi_count,
            copi_grants_count=copi_count,
            active_grants_count=active_count,
            completed_grants_count=completed_count,
            total_sanctioned_lakhs=round(tot_lakhs, 2),
            success_rate_percent=success_rate,
            success_rate_status=success_rate_status,
            research_areas=sorted(list(research_keywords))[:15],
            grants=grants_list,
            publications=pubs_list,
        )

    @staticmethod
    def get_faculty_directory(
        db: Session,
        dept_id: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 100,
    ) -> FacultyDirectoryResponse:
        """Searchable and filterable directory of university faculty with grant and publication totals.

        Search strips common honorifics (Dr., Prof., Mr., Mrs., Ms.) before querying so that
        "Dr. Uday Kulkarni" matches the same records as "Uday Kulkarni" or "Kulkarni".
        Results are sorted: canonical individual faculty (single name, with dept_id) first,
        then joint/group entries, then by funding/publication volume.
        """
        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}

        # Strip leading honorific from search query before filtering
        clean_search: Optional[str] = None
        if search and search.strip():
            clean_search = re.sub(
                r"^(dr\.?|prof\.?|mr\.?|mrs\.?|ms\.?)\s+",
                "",
                search.strip(),
                flags=re.IGNORECASE,
            ).strip() or search.strip()
        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}

        # Aggregate grants per faculty
        grant_agg = db.query(
            ProjectPersonModel.faculty_id,
            func.count(ProjectModel.id).label("grant_cnt"),
            func.sum(ProjectModel.sanctioned_lakhs).label("total_lakhs")
        ).join(ProjectModel, ProjectPersonModel.project_id == ProjectModel.id)\
         .group_by(ProjectPersonModel.faculty_id).all()

        fac_grants: Dict[str, Tuple[int, float]] = {
            f_id: (cnt, round(amt or 0.0, 2)) for f_id, cnt, amt in grant_agg
        }

        # Aggregate publications per faculty
        pub_counts = dict(
            db.query(
                PublicationAuthorModel.faculty_id,
                func.count(PublicationAuthorModel.pub_id)
            ).group_by(PublicationAuthorModel.faculty_id).all()
        )

        query = db.query(FacultyModel)
        if dept_id and dept_id.upper() != "ALL":
            query = query.filter(FacultyModel.dept_id == dept_id)
        if clean_search:
            query = query.filter(FacultyModel.name.ilike(f"%{clean_search}%"))

        all_faculty = query.all()

        items: List[FacultyDirectoryItem] = []
        for f in all_faculty:
            g_cnt, g_lakhs = fac_grants.get(f.id, (0, 0.0))
            p_cnt = pub_counts.get(f.id, 0)

            # Extract top research areas from publications if available
            top_areas: List[str] = []
            if p_cnt > 0:
                top_pub_areas = db.query(PublicationModel.technology_areas)\
                    .join(PublicationAuthorModel, PublicationModel.pub_id == PublicationAuthorModel.pub_id)\
                    .filter(PublicationAuthorModel.faculty_id == f.id)\
                    .limit(5).all()
                area_counter: Counter = Counter()
                for (t_area,) in top_pub_areas:
                    if t_area:
                        for part in t_area.split(","):
                            p_clean = part.strip()
                            if len(p_clean) > 2 and p_clean.lower() != "not available":
                                area_counter[p_clean] += 1
                top_areas = [k for k, _ in area_counter.most_common(3)]

            items.append(
                FacultyDirectoryItem(
                    faculty_id=f.id,
                    name=f.name,
                    dept_id=f.dept_id,
                    dept_name=departments.get(f.dept_id),
                    email=f.email,
                    total_grants_count=g_cnt,
                    sanctioned_lakhs=g_lakhs,
                    publications_count=p_cnt,
                    top_areas=top_areas,
                )
            )

        # Sort: canonical individual faculty first (single name, with dept_id),
        # then joint/group entries; within each group sort by funding & publications desc.
        def _sort_key(x: FacultyDirectoryItem):
            # 0 = canonical individual, 1 = group/joint entry
            is_group = 1 if ("|" in x.name or not x.dept_id) else 0
            return (is_group, -x.sanctioned_lakhs, -x.total_grants_count, -x.publications_count)

        items.sort(key=_sort_key)

        return FacultyDirectoryResponse(
            total=len(items),
            faculty=items[:limit]
        )

    @staticmethod
    def get_faculty_dossier(db: Session, faculty_id: str) -> Optional[FacultyDossierResponse]:
        """Deep research dossier including word-cloud metrics, matched calls, and quartile distributions."""
        fac, target_ids = AnalyticsService._resolve_faculty_and_target_ids(db, faculty_id)
        if not fac:
            return None

        departments = {d.id: d.canonical for d in db.query(DepartmentModel).all()}
        agencies = {a.id: a.canonical for a in db.query(AgencyModel).all()}

        # Fetch grants across canonical ID and all aliases
        grant_rows = db.query(
            ProjectModel.id,
            ProjectModel.title,
            ProjectPersonModel.role,
            ProjectModel.agency_id,
            ProjectModel.sanctioned_lakhs,
            ProjectModel.academic_year,
            ProjectModel.status,
        ).join(ProjectPersonModel, ProjectModel.id == ProjectPersonModel.project_id)\
         .filter(ProjectPersonModel.faculty_id.in_(target_ids)).all()

        # Deduplicate projects across aliases while prioritizing PI over Co-PI role
        proj_dict: Dict[str, Dict[str, Any]] = {}
        prior_agency_ids: Set[str] = set()

        for p_id, p_title, p_role, a_id, amt, ay, p_stat in grant_rows:
            if a_id:
                prior_agency_ids.add(a_id)

            if p_id not in proj_dict:
                proj_dict[p_id] = {
                    "id": p_id,
                    "title": p_title,
                    "role": p_role,
                    "agency_id": a_id,
                    "sanctioned_lakhs": amt,
                    "academic_year": ay,
                    "status": p_stat,
                }
            else:
                if p_role == "PI":
                    proj_dict[p_id]["role"] = "PI"

        pi_count = 0
        copi_count = 0
        active_count = 0
        completed_count = 0
        tot_lakhs = 0.0
        grants_list: List[FacultyGrantItem] = []

        for p_id, p_info in proj_dict.items():
            p_role = p_info["role"]
            p_stat = p_info["status"]
            ay = p_info["academic_year"]
            amt = p_info["sanctioned_lakhs"]

            if p_role == "PI":
                pi_count += 1
            else:
                copi_count += 1

            # Active vs Completed project classification:
            # Active: status in ["In Progress", "Sanctioned"] and academic_year >= "2022-23"
            # Completed: status == "Completed" or academic_year < "2022-23" (historical grants)
            if p_stat in ["In Progress", "Sanctioned"] and (ay is None or ay >= "2022-23"):
                active_count += 1
            elif p_stat == "Completed" or (ay is not None and ay < "2022-23" and p_stat != "Applied"):
                completed_count += 1

            if amt and p_stat != "Applied":
                tot_lakhs += amt

            grants_list.append(
                FacultyGrantItem(
                    project_id=p_id,
                    title=p_info["title"],
                    role=p_role,
                    agency_name=agencies.get(p_info["agency_id"], p_info["agency_id"]),
                    sanctioned_lakhs=amt,
                    academic_year=ay,
                    status=p_stat,
                )
            )

        # Sort grants list by academic year desc
        grants_list.sort(key=lambda g: str(g.academic_year or ""), reverse=True)

        # Publications across canonical ID and all aliases
        pub_rows = db.query(
            PublicationModel, PublicationAuthorModel.is_home_author
        ).join(PublicationAuthorModel, PublicationModel.pub_id == PublicationAuthorModel.pub_id)\
         .filter(PublicationAuthorModel.faculty_id.in_(target_ids))\
         .order_by(desc(PublicationModel.year))\
         .all()

        seen_pubs: Set[str] = set()
        pubs_list: List[FacultyPublicationItem] = []
        word_counter: Counter = Counter()
        quartile_counts = {"q1": 0, "q2": 0, "q3": 0, "q4": 0, "unranked": 0}
        sjr_values: List[float] = []

        stop_words = {
            "not available", "study", "analysis", "system", "research", "development",
            "design", "based", "using", "project", "novel", "approach", "paper",
            "data", "review", "article", "comparative", "investigation"
        }

        for pub, is_home in pub_rows:
            if pub.pub_id in seen_pubs:
                continue
            seen_pubs.add(pub.pub_id)

            tech_areas_list = [k.strip() for k in pub.technology_areas.split(",") if k.strip() and k.strip().lower() not in stop_words] if pub.technology_areas else []
            pubs_list.append(
                FacultyPublicationItem(
                    pub_id=pub.pub_id,
                    title=pub.title,
                    year=pub.year,
                    source=pub.source,
                    doi=pub.doi,
                    sjr=pub.sjr,
                    q_rank=pub.q_rank_scs or pub.q_rank_wos,
                    is_home_author=is_home,
                    technology_areas=tech_areas_list,
                )
            )

            # Quartiles
            q_rank = (pub.q_rank_scs or pub.q_rank_wos or "").upper().strip()
            if "Q1" in q_rank:
                quartile_counts["q1"] += 1
            elif "Q2" in q_rank:
                quartile_counts["q2"] += 1
            elif "Q3" in q_rank:
                quartile_counts["q3"] += 1
            elif "Q4" in q_rank:
                quartile_counts["q4"] += 1
            else:
                quartile_counts["unranked"] += 1

            if pub.sjr is not None and pub.sjr > 0:
                sjr_values.append(pub.sjr)

            # Word cloud from tech areas
            for k_clean in tech_areas_list:
                if len(k_clean) > 2:
                    word_counter[k_clean] += 1

        # Also extract research keywords from grant titles for word cloud
        for g in grants_list:
            for word in re.findall(r"[A-Za-z]{4,}", g.title):
                w_lower = word.lower()
                if w_lower not in stop_words:
                    word_counter[word.capitalize()] += 2  # higher weight for grant titles

        # Word cloud items
        word_cloud_items: List[WordCloudItem] = [
            WordCloudItem(text=word, weight=cnt)
            for word, cnt in word_counter.most_common(35)
        ]

        total_grants = len(proj_dict)
        applied_grants = sum(1 for p in proj_dict.values() if p["status"] == "Applied")

        # Win rate: N/A when application rejection history is not recorded in institutional spreadsheets
        if total_grants == 0:
            success_rate = None
            success_rate_status = "NO_GRANTS_ON_RECORD"
        else:
            success_rate = None
            success_rate_status = "NOT_APPLICABLE"

        avg_sjr = round(sum(sjr_values) / len(sjr_values), 3) if sjr_values else 0.0

        # Matched Funding Calls
        active_calls = db.query(FundingCallModel)\
            .filter(FundingCallModel.status != "expired").all()

        matched_calls_list: List[MatchedFundingCallItem] = []
        today = date(2026, 10, 27)

        top_fac_keywords = [w.lower() for w, _ in word_counter.most_common(20)]

        for c in active_calls:
            c_tags = [t.lower() for t in json.loads(c.tags or "[]")]
            matched_reasons: List[str] = []
            score = 52

            # Direct keyword matches
            k_matches = [
                kw for kw in top_fac_keywords
                if any(kw in t or t in kw for t in c_tags)
            ]
            if k_matches:
                score += min(len(k_matches) * 12, 30)
                formatted_kws = ", ".join([k.capitalize() for k in k_matches[:3]])
                matched_reasons.append(f"Expertise alignment in {formatted_kws}")

            # Department alignment
            dept = fac.dept_id or ""
            dept_kws = {
                "CSE": ["artificial intelligence", "machine learning", "computing", "software", "iot", "robotics", "data"],
                "ECE": ["signal processing", "iot", "embedded system", "chips", "hardware", "telecom", "vlsi", "asic"],
                "ME": ["materials", "manufacturing", "energy", "robotics", "mechanical", "thermal"],
                "BT": ["biotechnology", "health", "bio", "healthcare", "synthetic"],
                "CIVIL": ["materials", "water", "infrastructure", "environmental"],
                "EEE": ["energy", "clean energy", "power", "grid", "electrical"],
            }
            if dept in dept_kws and any(any(dk in t for dk in dept_kws[dept]) for t in c_tags):
                score += 10
                matched_reasons.append(f"Department of {dept} priority domain")

            # Prior track record with agency
            if c.agency_id and c.agency_id in prior_agency_ids:
                score += 8
                matched_reasons.append(f"Prior track record with {c.agency}")

            # Calculate days remaining
            days_rem = 30
            try:
                deadline_date = datetime.strptime(c.deadline, "%Y-%m-%d").date()
                days_rem = max((deadline_date - today).days, 1)
            except Exception:
                pass

            score = min(score, 98)
            if matched_reasons or score > 55:
                matched_calls_list.append(
                    MatchedFundingCallItem(
                        id=c.id,
                        title=c.title,
                        agency=c.agency,
                        deadline=c.deadline,
                        days_remaining=days_rem,
                        max_amount_lakhs=c.max_amount_lakhs,
                        match_score=score,
                        match_reasons=matched_reasons or ["Broad institutional eligibility"],
                        tags=json.loads(c.tags or "[]"),
                        url=c.url,
                        status=c.status,
                    )
                )

        matched_calls_list.sort(key=lambda x: (x.match_score, -(x.days_remaining)), reverse=True)

        return FacultyDossierResponse(
            faculty_id=fac.id,
            name=fac.name,
            dept_id=fac.dept_id,
            dept_name=departments.get(fac.dept_id),
            email=fac.email,
            designation="Professor / Researcher",
            total_grants_count=total_grants,
            pi_grants_count=pi_count,
            copi_grants_count=copi_count,
            active_grants_count=active_count,
            completed_grants_count=completed_count,
            total_sanctioned_lakhs=round(tot_lakhs, 2),
            success_rate_percent=success_rate,
            success_rate_status=success_rate_status,
            total_publications_count=len(pubs_list),
            research_areas=[w.text for w in word_cloud_items[:15]],
            grants=grants_list,
            publications=pubs_list,
            word_cloud=word_cloud_items,
            matched_calls=matched_calls_list[:6],
            quartiles=QuartileDistribution(
                q1=quartile_counts["q1"],
                q2=quartile_counts["q2"],
                q3=quartile_counts["q3"],
                q4=quartile_counts["q4"],
                unranked=quartile_counts["unranked"],
            ),
            avg_sjr=avg_sjr,
        )
