"""
Unit and Integration Tests for FundingDiscoveryAgent and Funding Opportunity Infrastructure.

Verifies:
1. Seed directory of ~40+ realistic Indian calls across 8 agencies, each marked 'seed - verify at source'.
2. Exact match scoring formula: 0.50*sim + 0.20*elig + 0.15*deadline + 0.15*hist.
3. Guardrail 1: Expired call is NEVER returned as active.
4. Guardrail 2: Always cite source URL and deadline.
5. Guardrail 3: Faculty consent requirement (no-consent strictly rejected).
6. PoliteScraper and GrantsGovAdapter live demo / offline fallback behavior.
"""

import pytest
import datetime
import json
from app.models.database import SessionLocal, FundingCallModel, init_db
from app.etl.seed_funding_calls import seed_funding_calls, get_seed_funding_calls
from app.agents.funding_discovery import funding_discovery_agent, ConsentRequiredError
from app.agents.contracts import FundingDiscoveryInput
from app.services.scraper import PoliteScraper, GrantsGovAdapter


@pytest.fixture(scope="module", autouse=True)
def setup_seed_data():
    """Ensure database and funding calls seed data are populated."""
    init_db()
    seed_funding_calls()


# ==============================================================================
# 1. Seed Directory & Table Validation
# ==============================================================================
def test_seed_funding_calls_completeness_and_verification_label():
    """Verify >= 40 realistic Indian calls seeded across 8 agency groups with required label."""
    db = SessionLocal()
    calls = db.query(FundingCallModel).all()
    db.close()

    assert len(calls) >= 40, f"Expected at least 40 seed calls, got {len(calls)}"

    # Check verification label on all seed calls
    for c in calls:
        assert c.verification_notes == "seed - verify at source", (
            f"Call {c.id} missing mandatory verification label 'seed - verify at source'"
        )
        assert c.url is not None and c.url.startswith("http"), f"Call {c.id} has invalid URL: {c.url}"
        assert c.deadline is not None, f"Call {c.id} has null deadline"
        assert c.status in ["active", "closing_soon", "expired"], f"Call {c.id} has invalid status {c.status}"

    # Verify agency coverage: ANRF/SERB, DST, AICTE, DBT, ICMR, MeitY, VGST, CSR
    agencies_text = " ".join([c.agency.lower() for c in calls])
    assert "anrf" in agencies_text or "serb" in agencies_text, "Missing ANRF/SERB calls"
    assert "dst" in agencies_text or "science and technology" in agencies_text, "Missing DST calls"
    assert "aicte" in agencies_text or "technical education" in agencies_text, "Missing AICTE calls"
    assert "dbt" in agencies_text or "biotechnology" in agencies_text, "Missing DBT calls"
    assert "icmr" in agencies_text or "medical research" in agencies_text, "Missing ICMR calls"
    assert "meity" in agencies_text or "electronics" in agencies_text, "Missing MeitY calls"
    assert "vgst" in agencies_text or "karnataka" in agencies_text, "Missing VGST calls"
    assert "infosys" in agencies_text or "tata" in agencies_text or "dassault" in agencies_text, "Missing Industry CSR calls"

    # Verify lifecycle breakdown includes active, closing_soon, and expired
    statuses = set(c.status for c in calls)
    assert "active" in statuses
    assert "closing_soon" in statuses
    assert "expired" in statuses


# ==============================================================================
# 2. Guardrail 1: Never Return an Expired Call as Active
# ==============================================================================
def test_guardrail_never_return_expired_call_as_active():
    """Ensure expired calls (e.g. SERB-EMR-2023-LEGACY, DST-COVID-2021-EXP) are never recommended."""
    db = SessionLocal()
    expired_ids = [c.id for c in db.query(FundingCallModel).filter(FundingCallModel.status == "expired").all()]
    db.close()

    assert len(expired_ids) > 0, "Test prerequisite: DB must have expired calls"

    # Run discovery agent for multiple domains
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Machine Learning and Network Intrusion",
        "consent_given": True,
        "top_k": 20,
    }
    output = funding_discovery_agent.run(req)

    returned_ids = [c.call_id for c in output.matched_calls]
    for exp_id in expired_ids:
        assert exp_id not in returned_ids, f"GUARDRAIL BREACH: Expired call '{exp_id}' returned as active recommendation!"

    for item in output.matched_calls:
        assert item.status != "expired", f"Call {item.call_id} returned with status='expired'"
        assert item.days_to_deadline >= 0, f"Call {item.call_id} has negative days to deadline: {item.days_to_deadline}"


# ==============================================================================
# 3. Guardrail 2: Always Cite Source URL and Deadline
# ==============================================================================
def test_guardrail_always_cite_source_url_and_deadline():
    """Every recommended call must explicitly cite a verifiable source URL, deadline, and why_matched."""
    req = {
        "faculty_id": "fac_vinod-s-patil",
        "department": "EEE",
        "research_area": "Smart Grid and Clean Renewable Energy Systems",
        "consent_given": True,
        "top_k": 5,
    }
    output = funding_discovery_agent.run(req)

    assert len(output.matched_calls) > 0, "Agent returned no matched calls"

    for call in output.matched_calls:
        # 1. Verifiable Source URL
        assert call.url, f"Call {call.call_id} has empty source URL"
        assert call.url.startswith("http://") or call.url.startswith("https://"), (
            f"Call {call.call_id} URL does not start with http(s): {call.url}"
        )

        # 2. Verifiable Deadline
        assert call.deadline, f"Call {call.call_id} has empty deadline"
        assert len(call.deadline.split("-")) == 3, f"Deadline is not formatted as YYYY-MM-DD: {call.deadline}"
        assert call.days_to_deadline >= 0, f"Negative days to deadline: {call.days_to_deadline}"

        # 3. Explainability ('why matched' sentence)
        assert call.why_matched, f"Call {call.call_id} missing 'why_matched' rationale sentence"
        assert len(call.why_matched.split()) >= 8, f"Why matched sentence too brief: {call.why_matched}"


# ==============================================================================
# 4. Guardrail 3: Faculty Consent Requirement
# ==============================================================================
def test_guardrail_no_consent_rejects_and_prevents_profiling():
    """If faculty consent is not affirmative (False), discovery MUST abort without profiling."""
    # Test with dict input
    with pytest.raises(ConsentRequiredError, match="Affirmative faculty consent is required"):
        funding_discovery_agent.run({
            "faculty_id": "fac_amit-v-kachavimath",
            "department": "CSE",
            "research_area": "Deep Learning for Security",
            "consent_given": False,
        })

    # Test with FundingDiscoveryInput contract
    with pytest.raises(ConsentRequiredError, match="Affirmative faculty consent is required"):
        funding_discovery_agent.run(FundingDiscoveryInput(
            run_id="RUN-TEST-NOCONSENT",
            faculty_id="fac_amit-v-kachavimath",
            department="CSE",
            research_area="Deep Learning for Security",
            consent_given=False,
        ))


# ==============================================================================
# 5. Exact Match Scoring Formula Reconciliation
# ==============================================================================
def test_scoring_formula_mathematical_reconciliation():
    """
    Assert exact match scoring:
      Score = 0.50 * sim + 0.20 * elig + 0.15 * deadline + 0.15 * hist
    Check breakdown weights and calculations for all returned calls.
    """
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Software Defined Network DDoS Detection",
        "consent_given": True,
        "top_k": 8,
    }
    output = funding_discovery_agent.run(req)
    assert len(output.matched_calls) > 0

    for item in output.matched_calls:
        b = item.score_breakdown
        assert "weights" in b
        weights = b["weights"]

        # Assert specified weights
        assert weights["semantic_similarity"] == 0.50
        assert weights["eligibility_fit"] == 0.20
        assert weights["deadline_window"] == 0.15
        assert weights["historical_success"] == 0.15

        # Reconcile formula
        sim = b["semantic_similarity"]
        elig = b["eligibility_fit"]
        deadline = b["deadline_window"]
        hist = b["historical_success"]

        expected_score = round(
            0.50 * sim + 0.20 * elig + 0.15 * deadline + 0.15 * hist,
            4
        )
        assert item.score == pytest.approx(expected_score, abs=1e-4), (
            f"Score mismatch for {item.call_id}: reported {item.score} vs expected {expected_score}"
        )
        assert 0.0 <= item.score <= 1.0


# ==============================================================================
# 6. Faculty Profile Construction from Publications Table
# ==============================================================================
def test_faculty_profile_construction_from_publications():
    """Verify that faculty publications (TECHNOLOGYAREAS + ABSTRACT + TITLE) are embedded."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Cybersecurity",
        "consent_given": True,
        "top_k": 3,
    }
    output = funding_discovery_agent.run(req)

    # fac_amit-v-kachavimath has 2 publications in SQLite on DDoS and SDN
    assert output.faculty_profile_summary is not None
    assert "2 publication records" in output.faculty_profile_summary

    # Ensure returned matches are ranked properly
    scores = [c.score for c in output.matched_calls]
    assert scores == sorted(scores, reverse=True), "Matched calls must be sorted in descending order of score"


# ==============================================================================
# 7. Eligibility Differentiation (Industry Partner Requirement)
# ==============================================================================
def test_eligibility_scoring_with_and_without_industry_partner():
    """Schemes requiring industry partners (e.g. DST TDT) score lower without partner."""
    # Query without industry partner
    req_no_partner = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Technology transfer and prototyping",
        "has_industry_partner": False,
        "consent_given": True,
        "top_k": 30,
    }
    out_no_partner = funding_discovery_agent.run(req_no_partner)
    tdt_no_partner = next((c for c in out_no_partner.matched_calls if "TDT" in c.call_id), None)

    # Query with industry partner
    req_with_partner = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Technology transfer and prototyping",
        "has_industry_partner": True,
        "consent_given": True,
        "top_k": 30,
    }
    out_with_partner = funding_discovery_agent.run(req_with_partner)
    tdt_with_partner = next((c for c in out_with_partner.matched_calls if "TDT" in c.call_id), None)

    if tdt_no_partner and tdt_with_partner:
        assert tdt_with_partner.score_breakdown["eligibility_fit"] > tdt_no_partner.score_breakdown["eligibility_fit"]
        assert tdt_no_partner.score_breakdown["eligibility_fit"] == 0.3
        assert tdt_with_partner.score_breakdown["eligibility_fit"] == 1.0


# ==============================================================================
# 8. Polite Scraper and Grants.gov Live Demo Adapter
# ==============================================================================
def test_polite_scraper_and_grants_gov_adapter():
    """Verify scraper caching, robots.txt awareness, and Grants.gov adapter normalization."""
    scraper = PoliteScraper(default_delay_seconds=0.1, cache_ttl_seconds=60)

    # Test robots.txt check logic
    allowed = scraper.is_allowed_by_robots("https://kletech.ac.in/research")
    assert isinstance(allowed, bool)

    # Test in-memory cache
    scraper._cache["https://example.com/mock-call"] = ("<html>Mock Grant Content</html>", 9999999999.0)
    content, err = scraper.fetch_page("https://example.com/mock-call")
    assert err is None
    assert content == "<html>Mock Grant Content</html>"

    # Test Grants.gov Adapter
    adapter = GrantsGovAdapter(scraper)
    demo_opps = adapter.fetch_opportunities(query="cyber-physical", limit=2)
    assert len(demo_opps) >= 1
    sample = demo_opps[0]
    assert "agency" in sample
    assert "title" in sample
    assert sample["url"].startswith("http")
    assert sample["status"] == "active"
    assert sample["min_amount_lakhs"] is not None
    assert sample["max_amount_lakhs"] is not None
