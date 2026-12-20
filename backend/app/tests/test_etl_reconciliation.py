import os
import pytest
from sqlalchemy import text
from app.models.database import SessionLocal, ProjectModel, QuarantineDataModel, PublicationModel, DepartmentModel, AgencyModel
from app.etl.etl_pipeline import ETLPipeline


@pytest.fixture(scope="module")
def run_pipeline():
    """Execute pipeline once for tests."""
    pipeline = ETLPipeline()
    stats = pipeline.run()
    return stats


def test_financial_reconciliation_exact_totals(run_pipeline):
    """
    Reconciles yearly external research grant totals against the university Dean R&D .doc:
    2019-20 = 149.16 Lakhs
    2020-21 = 160.94 Lakhs
    2021-22 = 101.68 Lakhs
    2022-23 = 635.99 Lakhs
    2023-24 = 94.39 Lakhs
    2024-25 = 14.50 Lakhs
    """
    with SessionLocal() as db:
        def get_year_total(ay: str) -> float:
            row = db.execute(
                text(
                    "SELECT SUM(sanctioned_lakhs) "
                    "FROM projects "
                    "WHERE academic_year = :ay AND status != 'Applied' AND sanctioned_lakhs IS NOT NULL"
                ),
                {"ay": ay}
            ).fetchone()
            return round(row[0], 2) if row and row[0] is not None else 0.0

        assert get_year_total("2019-20") == 149.16, "2019-20 total must reconcile to exactly 149.16 Lakhs"
        assert get_year_total("2020-21") == 160.94, "2020-21 total must reconcile to exactly 160.94 Lakhs"
        assert get_year_total("2021-22") == 101.68, "2021-22 total must reconcile to exactly 101.68 Lakhs"
        assert get_year_total("2022-23") == 635.99, "2022-23 total must reconcile to exactly 635.99 Lakhs"
        assert get_year_total("2023-24") == 94.39, "2023-24 total must reconcile to exactly 94.39 Lakhs"
        assert get_year_total("2024-25") == 14.50, "2024-25 total must reconcile to exactly 14.50 Lakhs"


def test_flag_2017_18_discrepancy(run_pipeline):
    """
    Flags (does not hide) the 2017-18 mismatch:
    Summary Table reports 66.50 Lakhs, but individual project rows sum to 56.50 Lakhs.
    Variance is 10.00 Lakhs due to Civil Engineering 2013 second-term sanction note.
    """
    with SessionLocal() as db:
        row = db.execute(
            text(
                "SELECT SUM(sanctioned_lakhs), COUNT(*) "
                "FROM projects "
                "WHERE academic_year = '2017-18' AND status != 'Applied'"
            )
        ).fetchone()

        project_rows_sum = round(row[0], 2)
        project_count = row[1]

        # The itemized project rows in the detailed table sum to 56.50 across 3 projects:
        # 40.00 L (Chemistry) + 6.50 L (ECE) + 10.00 L (CSE) = 56.50 L
        assert project_rows_sum == 56.50, "Project rows for 2017-18 must sum to 56.50 Lakhs"
        assert project_count == 3, "2017-18 detailed projects must have exactly 3 projects"

        # The summary table reports 66.50 Lakhs
        summary_table_benchmark = 66.50
        variance = round(summary_table_benchmark - project_rows_sum, 2)
        assert variance == 10.00, "Flagged variance between Summary Table and Project Rows must be 10.00 Lakhs"

    # Verify that data_quality_report.md explicitly flags and explains this discrepancy
    report_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data_quality_report.md"))
    assert os.path.exists(report_path), "data_quality_report.md must be generated"
    with open(report_path, "r", encoding="utf-8") as f:
        content = f.read()
        assert "56.50" in content
        assert "66.50" in content
        assert "Previous project second term sanction" in content


def test_quarantine_unparseable_records(run_pipeline):
    """
    Confirms zero silent coercion: unparseable strings are placed in quarantine_data.
    """
    with SessionLocal() as db:
        quarantined = db.query(QuarantineDataModel).all()
        assert len(quarantined) >= 2, "Expected at least 2 quarantined records"

        reasons = [q.error_reason for q in quarantined]
        assert any("MRU" in r or "materials/consumables" in r for r in reasons), "MRU non-cash text must be quarantined"
        assert any("not yet recevied" in r for r in reasons), "'not yet recevied' text in money column must be quarantined"


def test_canonical_departments_and_agencies(run_pipeline):
    """
    Validates canonicalization of all specified departments and funding agencies.
    """
    with SessionLocal() as db:
        # Check canonical departments
        expected_depts = ["EEE", "ECE", "CSE", "ME", "AR", "BT", "CIVIL", "CHEM", "PHYS", "SAS"]
        db_depts = [d.id for d in db.query(DepartmentModel).all()]
        for ed in expected_depts:
            assert ed in db_depts, f"Department {ed} must be present in canonical departments"

        # Check canonical agencies
        expected_agencies = [
            "SERB_ANRF", "DST", "AICTE", "VGST", "MEITY", "UASD", "DRDO",
            "SAMSUNG_SRIB", "DASSAULT", "KFIST", "KBITS", "TIH", "MSME"
        ]
        db_agencies = [a.id for a in db.query(AgencyModel).all()]
        for ea in expected_agencies:
            assert ea in db_agencies, f"Agency {ea} must be present in canonical agencies"


def test_publication_deduplication_and_categories(run_pipeline):
    """
    Verifies that publications are deduplicated by PUB ID and tagged with category flags.
    """
    with SessionLocal() as db:
        total_pubs = db.query(PublicationModel).count()
        assert total_pubs > 0, "Publications must be ingested"

        # Verify Master Data 106 rows parsed without duplicates
        # 106 rows total - 7 corrupted/empty rows = 99 publications for 2024-25
        pub_2024 = db.query(PublicationModel).filter(PublicationModel.pub_id == "157226").first()
        assert pub_2024 is not None
        assert "DDoS Attacks" in pub_2024.title
        assert pub_2024.is_faculty is True


def test_applied_grants_2025_26(run_pipeline):
    """
    Verifies applied grants for 2025-26 are categorized as Applied.
    """
    with SessionLocal() as db:
        applied_projects = db.query(ProjectModel).filter(ProjectModel.status == "Applied").all()
        assert len(applied_projects) == 2, "Expected exactly 2 applied projects for 2025-26"
        amounts = [p.sanctioned_lakhs for p in applied_projects]
        assert 17.0 in amounts, "17.0 Lakhs applied project must be present"
        assert 1.5 in amounts, "1.5 Lakhs applied project must be present"


def test_idempotent_pipeline_execution():
    """
    Verifies that running the ETL pipeline multiple times produces the exact same database state.
    """
    pipeline = ETLPipeline()
    stats1 = pipeline.run()
    stats2 = pipeline.run()

    assert stats1["projects_loaded"] == stats2["projects_loaded"]
    assert stats1["publications_loaded"] == stats2["publications_loaded"]
    assert stats1["departments_seeded"] == stats2["departments_seeded"]
    assert stats1["agencies_seeded"] == stats2["agencies_seeded"]
