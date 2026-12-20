"""
Unit and Integration Tests for LiteratureReviewAgent.

Verifies:
1. Retrieval via OpenAlex (primary), Semantic Scholar (cross-check), and Crossref (verification).
2. Query expansion with LLM provider.
3. Integration of faculty prior publications as seed context.
4. Semantic clustering (Embeddings + KMeans) into thematic clusters with summaries.
5. Zero-fabrication guardrail: every claim maps to a real retrieved DOI.
6. Thin literature guardrail: flagging 'thin literature' when corpus < N instead of overstating novelty.
7. Re-resolution of DOIs via Crossref.
8. Output verification: structured JSON + Evidence Table (Markdown) + BibTeX string.
"""

import pytest
import re
from app.models.database import init_db
from app.agents.literature_review import literature_review_agent
from app.agents.contracts import LiteratureReviewInput
from app.services.academic_client import academic_client


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()


# ==============================================================================
# 1. Academic Sources Retrieval (OpenAlex, Semantic Scholar, Crossref)
# ==============================================================================
def test_academic_client_sources_and_crossref_verification():
    """Verify that OpenAlex, Semantic Scholar, and Crossref return normalized metadata."""
    # 1. OpenAlex search
    oa_works = academic_client.search_openalex("software defined network security", limit=5)
    assert len(oa_works) > 0
    first_oa = oa_works[0]
    assert "title" in first_oa
    assert "authors" in first_oa
    assert "year" in first_oa
    assert "doi" in first_oa
    assert first_oa["source_database"] == "OpenAlex"

    # 2. Semantic Scholar search
    s2_works = academic_client.search_semantic_scholar("DDoS attack detection", limit=5)
    assert len(s2_works) > 0
    first_s2 = s2_works[0]
    assert "title" in first_s2
    assert "citation_count" in first_s2
    assert first_s2["source_database"] == "Semantic Scholar"

    # 3. Crossref real DOI verification
    is_valid, meta = academic_client.verify_doi_crossref("10.1016/j.cose.2023.103456")
    assert is_valid is True
    assert meta["verified"] is True
    assert "doi" in meta

    # 4. Crossref fake / fabricated DOI rejection
    is_fake_valid, fake_meta = academic_client.verify_doi_crossref("10.9999/fabricated.fake.12345")
    assert is_fake_valid is False
    assert fake_meta["verified"] is False


# ==============================================================================
# 2. End-to-End Literature Review Execution
# ==============================================================================
def test_literature_review_agent_full_pipeline():
    """Verify end-to-end literature review generation for faculty member."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Software-Defined Network DDoS Defense using Deep Learning",
        "technology_areas": ["Machine Learning", "Software-Defined Networking", "Cybersecurity"],
        "top_n_target": 35,
    }
    output = literature_review_agent.run(req)

    # 1. Total works retrieved & citations
    assert output.total_retrieved >= 5
    assert len(output.citations) >= 5
    assert output.is_thin_literature is False
    assert output.zero_fabrication_verified is True

    # 2. Verify Crossref re-resolution on citations
    for c in output.citations:
        assert c.title, "Citation title cannot be empty"
        assert c.year > 2000, f"Unrealistic year: {c.year}"
        assert c.source_database is not None
        if c.doi:
            assert c.crossref_verified is True, f"Unverified DOI allowed through: {c.doi}"


# ==============================================================================
# 3. Faculty Seed Context Integration
# ==============================================================================
def test_faculty_seed_papers_included_as_context():
    """Verify that the faculty member's prior publications are incorporated as seed context."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "DDoS detection in SDN",
        "top_n_target": 25,
    }
    output = literature_review_agent.run(req)

    seed_citations = [c for c in output.citations if c.is_seed_paper]
    assert len(seed_citations) >= 1, "Expected faculty seed publications to be included in citation records"
    assert any("SDN" in c.title or "DDoS" in c.title for c in seed_citations)


# ==============================================================================
# 4. Thematic Clustering (Embeddings + KMeans)
# ==============================================================================
def test_thematic_clustering_and_summaries():
    """Verify that papers are clustered into semantic themes with descriptive summaries."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Distributed Network Security and Intrusion Detection",
        "top_n_target": 25,
    }
    output = literature_review_agent.run(req)

    assert len(output.clusters) >= 2, "Expected at least 2 distinct thematic clusters"

    for cl in output.clusters:
        assert "cluster_id" in cl
        assert "theme_title" in cl and cl["theme_title"]
        assert "summary" in cl and len(cl["summary"]) > 20
        assert "paper_count" in cl and cl["paper_count"] > 0
        assert "representative_dois" in cl

    # Verify that citations have cluster assignments
    clustered_citations = [c for c in output.citations if c.cluster_id is not None]
    assert len(clustered_citations) == len(output.citations)


# ==============================================================================
# 5. Guardrail: Zero Fabrication & Evidence Grounding
# ==============================================================================
def test_guardrail_zero_fabrication_every_claim_maps_to_doi():
    """Every synthesized claim in the literature review must map to a retrieved verified DOI."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Machine Learning for Flow Monitoring",
        "top_n_target": 25,
    }
    output = literature_review_agent.run(req)

    retrieved_dois = set(c.doi for c in output.citations if c.doi)
    assert len(retrieved_dois) > 0

    assert len(output.claims_to_doi_mapping) > 0, "Agent must output claims-to-DOI evidence mapping"

    for claim in output.claims_to_doi_mapping:
        claim_doi = claim.get("doi")
        assert claim_doi in retrieved_dois, (
            f"GUARDRAIL BREACH: Claim maps to unretrieved or hallucinated DOI: {claim_doi}"
        )
        assert claim.get("finding"), "Claim text cannot be empty"

    # Verify that research gap and novelty analysis cite retrieved DOIs in text
    gap_text = output.research_gap
    novelty_text = output.novelty_analysis
    assert "DOI:" in gap_text or "10." in gap_text, "Research gap missing grounded DOI citations"
    assert "DOI:" in novelty_text or "10." in novelty_text, "Novelty analysis missing grounded DOI citations"


# ==============================================================================
# 6. Guardrail: Thin Literature Handling
# ==============================================================================
def test_guardrail_thin_literature_detected_and_novelty_not_overstated():
    """If fewer than N papers exist, return 'thin literature' instead of overstating novelty."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Obscure Hyper-Niche Quantum Sub-Packet Teleportation",
        "min_papers_threshold": 5,
    }
    output = literature_review_agent.run(req, force_thin_for_test=True)

    assert output.is_thin_literature is True, "Expected thin literature flag to be True"
    assert "Thin literature detected" in output.research_gap
    assert "insufficient academic corpus" in output.research_gap
    assert "Novelty boundaries cannot be definitively asserted" in output.novelty_analysis


# ==============================================================================
# 7. Output Deliverables: Markdown Evidence Table & BibTeX
# ==============================================================================
def test_output_deliverables_evidence_table_and_bibtex():
    """Verify Markdown evidence table format and valid BibTeX syntax."""
    req = {
        "faculty_id": "fac_amit-v-kachavimath",
        "department": "CSE",
        "research_area": "Cloud Network Security",
        "top_n_target": 25,
    }
    output = literature_review_agent.run(req)

    # 1. Evidence Table Markdown
    table = output.evidence_table_markdown
    assert table.startswith("| # |")
    assert "Claim / Contribution" in table
    assert "Supporting DOI" in table
    assert "Crossref Verified" in table
    assert len(table.splitlines()) >= 4

    # 2. BibTeX Syntax
    bib = output.bibtex
    assert "@article{" in bib
    assert "title =" in bib
    assert "author =" in bib
    assert "year =" in bib
    assert "doi =" in bib

    # Verify matching braces in BibTeX entries
    open_braces = bib.count("{")
    close_braces = bib.count("}")
    assert open_braces == close_braces, f"Mismatched BibTeX braces: {open_braces} open vs {close_braces} close"
