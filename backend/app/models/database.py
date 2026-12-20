import datetime
from typing import Generator
from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Float,
    Boolean,
    Text,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from app.core.config import settings

def get_utc_now():
    return datetime.datetime.now(datetime.timezone.utc)
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in settings.DATABASE_URL else {},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class PipelineRunModel(Base):
    """Tracks each coordinator run, plan, execution budget, and lifecycle status."""

    __tablename__ = "pipeline_runs"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(String(64), unique=True, index=True, nullable=False)
    proposal_id = Column(String(64), index=True, nullable=True)
    faculty_id = Column(String(64), index=True, nullable=False)
    department = Column(String(64), index=True, nullable=False)
    research_area = Column(String(255), nullable=False)
    funding_type = Column(String(64), nullable=False)
    consent_given = Column(Boolean, default=False, nullable=False)

    status = Column(
        String(32),
        default="PLAN_LOCKED",
        nullable=False,
        index=True,
    )  # PLAN_LOCKED, RUNNING, COMPLETED, WAITING_HUMAN_APPROVAL, APPROVED, REJECTED, PUBLISHED, FAILED

    current_step = Column(String(64), default="faculty_intake")
    plan_json = Column(Text, nullable=False)
    state_json = Column(Text, nullable=False)

    # Budget & Guardrails
    tokens_used = Column(Integer, default=0)
    budget_tokens_max = Column(Integer, default=50000)
    retry_count = Column(Integer, default=0)
    max_retries = Column(Integer, default=3)

    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=get_utc_now)
    updated_at = Column(DateTime, default=get_utc_now, onupdate=get_utc_now)


class RunCheckpointModel(Base):
    """Stores intermediate stage checkpoints to enable step-level resume."""

    __tablename__ = "run_checkpoints"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(String(64), ForeignKey("pipeline_runs.run_id"), index=True, nullable=False)
    step_name = Column(String(64), nullable=False)
    state_snapshot_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=get_utc_now)


class AuditLogEntryModel(Base):
    """Database representation of the append-only audit trail."""

    __tablename__ = "audit_log_entries"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(String(64), nullable=True, index=True)
    actor = Column(String(64), nullable=False)
    intent = Column(String(255), nullable=False)
    action = Column(String(128), nullable=False)
    inputs_json = Column(Text, nullable=False)
    outputs_json = Column(Text, nullable=False)
    prev_hash = Column(String(64), nullable=False)
    entry_hash = Column(String(64), nullable=False, unique=True, index=True)
    timestamp = Column(DateTime, default=get_utc_now)


class GovernedPublicationModel(Base):
    """Published grant proposals with versioning and rollback history."""

    __tablename__ = "governed_publications"
    __table_args__ = (
        UniqueConstraint("proposal_id", "version", name="uq_proposal_version"),
    )

    id = Column(Integer, primary_key=True, index=True)
    proposal_id = Column(String(64), index=True, nullable=False)
    run_id = Column(String(64), nullable=False)
    version = Column(Integer, default=1, nullable=False)
    title = Column(String(255), nullable=False)
    department = Column(String(64), index=True, nullable=False)
    funding_agency = Column(String(128), nullable=False)
    amount_inr_lakhs = Column(Float, nullable=False)
    status = Column(String(32), default="PUBLISHED")  # PUBLISHED, ROLLED_BACK, SUPERSEDED
    approved_by = Column(String(64), nullable=False)
    approval_timestamp = Column(DateTime, default=get_utc_now)
    is_active = Column(Boolean, default=True)
    rollback_version = Column(Integer, nullable=True)


class DepartmentModel(Base):
    """Academic departments with canonical name and alias resolution."""

    __tablename__ = "departments"

    id = Column(String(32), primary_key=True)
    canonical = Column(String(128), nullable=False)
    aliases = Column(Text, nullable=False)  # JSON-encoded list of aliases


class AgencyModel(Base):
    """Funding bodies with canonical name, alias resolution, and type categorization."""

    __tablename__ = "agencies"

    id = Column(String(64), primary_key=True)
    canonical = Column(String(255), nullable=False)
    aliases = Column(Text, nullable=False)  # JSON-encoded list of aliases
    type = Column(String(32), nullable=False)  # Government, Non-Government, Industry, International


class FacultyModel(Base):
    """University faculty and research authors."""

    __tablename__ = "faculty"

    id = Column(String(64), primary_key=True)
    name = Column(String(128), nullable=False)
    dept_id = Column(String(32), ForeignKey("departments.id"), nullable=True, index=True)
    email = Column(String(128), nullable=True)


class ProjectModel(Base):
    """External research grant projects (historical, active, and applied)."""

    __tablename__ = "projects"

    id = Column(String(64), primary_key=True)
    source_file = Column(String(255), nullable=False)
    title = Column(Text, nullable=False)
    scheme = Column(String(128), nullable=True)
    agency_id = Column(String(64), ForeignKey("agencies.id"), nullable=True, index=True)
    agency_type = Column(String(32), nullable=False)  # Government|Non-Government|Industry|International
    dept_id = Column(String(32), ForeignKey("departments.id"), nullable=True, index=True)
    school = Column(String(128), nullable=True)
    sanction_date = Column(String(64), nullable=True)
    award_year = Column(String(32), nullable=True)
    academic_year = Column(String(32), nullable=True, index=True)
    duration_months = Column(Integer, nullable=True)
    sanctioned_lakhs = Column(Float, nullable=True)
    recurring_lakhs = Column(Float, nullable=True)
    non_recurring_lakhs = Column(Float, nullable=True)
    received_lakhs = Column(Float, nullable=True)
    status = Column(String(32), nullable=False, default="Sanctioned")  # Applied|Sanctioned|In Progress|Completed|Cancelled
    uc_status = Column(String(64), nullable=True)
    remarks = Column(Text, nullable=True)


class ProjectPersonModel(Base):
    """Association of faculty members to grant projects with PI / Co-PI roles."""

    __tablename__ = "project_people"

    project_id = Column(String(64), ForeignKey("projects.id"), primary_key=True)
    faculty_id = Column(String(64), ForeignKey("faculty.id"), primary_key=True)
    role = Column(String(32), primary_key=True)  # PI | Co-PI


class PublicationModel(Base):
    """Research publications with bibliometric indicators and category tags."""

    __tablename__ = "publications"

    pub_id = Column(String(64), primary_key=True)
    title = Column(Text, nullable=False)
    abstract = Column(Text, nullable=True)
    technology_areas = Column(Text, nullable=True)
    source = Column(String(255), nullable=True)
    year = Column(Integer, nullable=True)
    doi = Column(String(255), nullable=True)
    sjr = Column(Float, nullable=True)
    impact_factor = Column(Float, nullable=True)
    cite_score = Column(Float, nullable=True)
    q_rank_scs = Column(String(32), nullable=True)
    q_rank_wos = Column(String(32), nullable=True)
    is_faculty = Column(Boolean, default=False)
    is_scholar = Column(Boolean, default=False)
    corresponding = Column(String(255), nullable=True)


class PublicationAuthorModel(Base):
    """Association of publications to authors with home-author affiliation tagging."""

    __tablename__ = "publication_authors"

    pub_id = Column(String(64), ForeignKey("publications.pub_id"), primary_key=True)
    faculty_id = Column(String(64), ForeignKey("faculty.id"), primary_key=True)
    is_home_author = Column(Boolean, default=True)


class QuarantineDataModel(Base):
    """Quarantine table for records with unparseable money, corrupted rows, or policy anomalies."""

    __tablename__ = "quarantine_data"

    id = Column(Integer, primary_key=True, autoincrement=True)
    source_file = Column(String(255), nullable=False)
    row_index = Column(Integer, nullable=False)
    raw_content = Column(Text, nullable=False)
    error_reason = Column(Text, nullable=False)
    quarantined_at = Column(DateTime, default=get_utc_now)


class FundingCallModel(Base):
    """Funding opportunity calls cataloged from official portals, seed directories, and scrapers."""

    __tablename__ = "funding_calls"

    id = Column(String(64), primary_key=True)
    agency = Column(String(128), nullable=False, index=True)
    agency_id = Column(String(64), ForeignKey("agencies.id"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    eligibility = Column(Text, nullable=False)
    deadline = Column(String(64), nullable=False, index=True)  # YYYY-MM-DD
    min_amount_lakhs = Column(Float, nullable=True)
    max_amount_lakhs = Column(Float, nullable=True)
    url = Column(String(512), nullable=False)
    source_verified = Column(Boolean, default=False)
    verification_notes = Column(String(255), default="seed - verify at source")
    status = Column(String(32), nullable=False, index=True)  # active | expired | closing_soon
    tags = Column(Text, nullable=False)  # JSON-encoded list of tags
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=get_utc_now)


class UserModel(Base):
    """Institutional system user with canonical RBAC role and departmental assignment."""

    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    username = Column(String(64), unique=True, index=True, nullable=False)
    password_hash = Column(String(128), nullable=False)
    name = Column(String(128), nullable=False)
    email = Column(String(128), nullable=False)
    canonical_role = Column(String(32), nullable=False, index=True)  # FACULTY, HOD, RESEARCH_OFFICE, DEAN_RD
    department = Column(String(64), nullable=False, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=get_utc_now)


class LiteratureAnalysisModel(Base):
    """Persisted literature review & novelty analysis runs per topic/proposal."""

    __tablename__ = "literature_analyses"

    id = Column(Integer, primary_key=True, index=True)
    analysis_id = Column(String(64), unique=True, index=True, nullable=False)
    topic_id = Column(String(64), index=True, nullable=False)
    proposal_id = Column(String(64), index=True, nullable=True)
    run_id = Column(String(64), index=True, nullable=True)
    research_area = Column(String(255), nullable=False)
    department = Column(String(64), index=True, nullable=False)
    faculty_id = Column(String(64), index=True, nullable=False)
    total_retrieved = Column(Integer, default=0)
    verified_citations_count = Column(Integer, default=0)
    clusters_json = Column(Text, nullable=False)
    citations_json = Column(Text, nullable=False)
    research_gap = Column(Text, nullable=False)
    novelty_analysis = Column(Text, nullable=False)
    preliminary_sota = Column(Text, nullable=False)
    evidence_rationale = Column(Text, nullable=True)
    evidence_table_markdown = Column(Text, nullable=True)
    bibtex = Column(Text, nullable=True)
    claims_mapping_json = Column(Text, nullable=True)
    is_thin_literature = Column(Boolean, default=False)
    created_at = Column(DateTime, default=get_utc_now)


def _ensure_schema_migrations():
    """Ensure newly introduced columns and constraints exist in SQLite tables."""
    with engine.connect() as conn:
        # 1. Ensure proposal_id exists in pipeline_runs
        try:
            res = conn.exec_driver_sql("PRAGMA table_info(pipeline_runs)").fetchall()
            col_names = [r[1] for r in res]
            if "proposal_id" not in col_names:
                conn.exec_driver_sql("ALTER TABLE pipeline_runs ADD COLUMN proposal_id VARCHAR(64)")
                conn.exec_driver_sql("CREATE INDEX IF NOT EXISTS ix_pipeline_runs_proposal_id ON pipeline_runs (proposal_id)")
                conn.commit()
        except Exception:
            pass

        # 2. Ensure governed_publications index is on (proposal_id, version) rather than unique on proposal_id alone
        try:
            conn.exec_driver_sql("DROP INDEX IF EXISTS ix_governed_publications_proposal_id")
            conn.exec_driver_sql("CREATE INDEX IF NOT EXISTS ix_governed_publications_proposal_id ON governed_publications (proposal_id)")
            conn.exec_driver_sql("CREATE UNIQUE INDEX IF NOT EXISTS uq_proposal_version ON governed_publications (proposal_id, version)")
            conn.commit()
        except Exception:
            pass


def init_db():
    """Create all tables in SQLite, run schema migrations, and seed baseline institutional accounts."""
    Base.metadata.create_all(bind=engine)
    _ensure_schema_migrations()
    seed_users()


def seed_users():
    """Seed baseline institutional user accounts if missing."""
    import hashlib

    def hash_pw(password: str) -> str:
        return hashlib.sha256(f"kle_salt_2026_{password}".encode("utf-8")).hexdigest()

    default_users = [
        {
            "id": "usr_dean_rd",
            "username": "dean_rd",
            "password_hash": hash_pw("DeanRD@2026"),
            "name": "Prof. Ashok Rao",
            "email": "dean.rd@kletech.ac.in",
            "canonical_role": "DEAN_RD",
            "department": "Dean Office",
        },
        {
            "id": "usr_hod_cse",
            "username": "hod_cse",
            "password_hash": hash_pw("HoDCSE@2026"),
            "name": "Prof. S. R. Chickerur",
            "email": "hod.cse@kletech.ac.in",
            "canonical_role": "HOD",
            "department": "CSE",
        },
        {
            "id": "usr_faculty_amit",
            "username": "faculty_amit",
            "password_hash": hash_pw("Faculty@2026"),
            "name": "Dr. Amit V. Kachavimath",
            "email": "amit.vk@kletech.ac.in",
            "canonical_role": "FACULTY",
            "department": "CSE",
        },
        {
            "id": "usr_research_office",
            "username": "research_office",
            "password_hash": hash_pw("ResearchOffice@2026"),
            "name": "Directorate of Research Office",
            "email": "rnd.office@kletech.ac.in",
            "canonical_role": "RESEARCH_OFFICE",
            "department": "Admin Section",
        },
    ]

    db = SessionLocal()
    try:
        for u in default_users:
            existing = db.query(UserModel).filter(UserModel.username == u["username"]).first()
            if not existing:
                db.add(UserModel(**u))
        db.commit()
    except Exception as e:
        db.rollback()
    finally:
        db.close()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency for database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
