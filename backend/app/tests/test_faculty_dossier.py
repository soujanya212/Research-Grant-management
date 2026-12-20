"""
Unit tests for Faculty Directory, Dossier, Word Cloud, and Matched Calls endpoints.
"""
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_faculty_directory_endpoint():
    """Verify faculty directory returns list of researchers with grant and pub stats."""
    response = client.get("/api/faculty/directory?limit=10")
    assert response.status_code == 200
    data = response.json()
    assert "total" in data
    assert "faculty" in data
    assert len(data["faculty"]) <= 10
    assert data["total"] > 0

    first = data["faculty"][0]
    assert "faculty_id" in first
    assert "name" in first
    assert "sanctioned_lakhs" in first
    assert "total_grants_count" in first
    assert "publications_count" in first
    assert "top_areas" in first


def test_faculty_directory_filter_by_dept():
    """Verify filtering directory by department ID."""
    response = client.get("/api/faculty/directory?dept_id=CSE&limit=5")
    assert response.status_code == 200
    data = response.json()
    for f in data["faculty"]:
        assert f["dept_id"] == "CSE"


def test_faculty_dossier_endpoint_and_word_cloud():
    """Verify deep dossier with word-cloud, matched calls, and quartile bibliometrics."""
    response = client.get("/api/faculty/fac_satyadhyan-chickerur/dossier")
    assert response.status_code == 200
    data = response.json()

    assert data["faculty_id"] == "fac_satyadhyan-chickerur"
    assert data["name"] == "Satyadhyan Chickerur"
    assert data["dept_id"] == "CSE"
    assert data["total_grants_count"] >= 2
    assert data["total_publications_count"] >= 1
    assert data["total_sanctioned_lakhs"] > 0

    # Word cloud
    assert "word_cloud" in data
    assert len(data["word_cloud"]) > 0
    words = [w["text"].lower() for w in data["word_cloud"]]
    assert any("intelligence" in w or "computer" in w or "learning" in w for w in words)
    assert data["word_cloud"][0]["weight"] >= 1

    # Matched calls
    assert "matched_calls" in data
    assert len(data["matched_calls"]) > 0
    first_call = data["matched_calls"][0]
    assert "id" in first_call
    assert "title" in first_call
    assert "match_score" in first_call
    assert 50 <= first_call["match_score"] <= 100
    assert len(first_call["match_reasons"]) > 0
    assert first_call["days_remaining"] > 0

    # Quartiles
    assert "quartiles" in data
    assert "q1" in data["quartiles"]
    assert "q2" in data["quartiles"]
    assert "q3" in data["quartiles"]
    assert "q4" in data["quartiles"]


def test_faculty_dossier_not_found():
    """Verify 404 response for non-existent faculty ID."""
    response = client.get("/api/faculty/fac_non_existent_9999/dossier")
    assert response.status_code == 404
