"""
Unit tests for Audit Trail, Verification, and Admin System Overview endpoints.
"""
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_get_audit_trail_endpoint():
    """Verify audit trail endpoint returns cryptographic hash chain and records."""
    response = client.get("/api/coordinator/audit?limit=20")
    assert response.status_code == 200
    data = response.json()

    assert "integrity" in data
    assert data["integrity"]["valid"] is True
    assert data["integrity"]["entries_checked"] > 0
    assert "count" in data
    assert data["count"] > 0
    assert "records" in data
    assert len(data["records"]) <= 20
    assert "actors" in data
    assert len(data["actors"]) > 0
    assert "summary" in data

    first = data["records"][0]
    assert "entry_hash" in first
    assert "prev_hash" in first
    assert "timestamp" in first
    assert "actor" in first
    assert "action" in first


def test_audit_trail_search_and_filters():
    """Verify search and actor filters narrow down the records."""
    response = client.get("/api/coordinator/audit?search=rollback&limit=10")
    assert response.status_code == 200
    data = response.json()
    assert data["count"] > 0
    for r in data["records"]:
        action_or_intent = (r.get("action", "") + " " + r.get("intent", "")).lower()
        assert "rollback" in action_or_intent


def test_verify_audit_integrity_endpoint():
    """Verify SHA-256 hash chain integrity validation."""
    response = client.get("/api/coordinator/audit/verify")
    assert response.status_code == 200
    data = response.json()
    assert data["valid"] is True
    assert data["entries_checked"] > 0
    assert len(data["latest_hash"]) == 64


def test_export_audit_csv_endpoint():
    """Verify CSV export endpoint returns text/csv with attachment header."""
    response = client.get("/api/coordinator/audit/export?format=csv")
    assert response.status_code == 200
    assert "text/csv" in response.headers.get("content-type", "")
    assert "attachment" in response.headers.get("content-disposition", "")
    content = response.text
    assert "entry_hash,prev_hash,timestamp,actor,intent,action" in content


def test_admin_system_overview_endpoint():
    """Verify admin health overview returns pipeline runs, quarantine, and catalogs."""
    response = client.get("/api/coordinator/admin/overview")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "audit_chain" in data
    assert data["pipeline_runs_count"] > 0
    assert data["quarantine_records_count"] >= 2
    assert "system_catalogs" in data
    assert data["system_catalogs"]["faculty_count"] > 1000
    assert data["system_catalogs"]["funding_calls_count"] > 0
