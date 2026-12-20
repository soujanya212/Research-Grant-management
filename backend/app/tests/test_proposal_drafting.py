"""
Unit and Integration Tests for ProposalDraftingAgent.

Verifies:
1. Complete synthesis across all 9 required sections:
   Title, Abstract, Objectives, Background and Novelty, Methodology,
   Work Plan/Timeline (Gantt JSON), Expected Outcomes, Deliverables, Risks and Mitigation.
2. Scope preservation (stays within faculty brief).
3. Draft labeling ([DRAFT] watermarked everywhere).
4. Scholarly hedging: never states preliminary findings as established.
5. Respect for agency page/word limits (ANRF, DST, VGST).
6. Evidence grounding: every background claim carries a citation key from evidence table.
7. 'Similar funded projects' panel from historical grants.
8. Section-level regeneration with faculty instructions.
"""

import pytest
import re
from app.models.database import init_db
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    LiteratureReviewOutput,
    CitationRecord,
)
from app.agents.proposal_drafting import proposal_drafting_agent, SCHEME_PAGE_LIMITS


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()


@pytest.fixture
def mock_intake():
    return FacultyIntakeInput(
        faculty_id="FAC-CSE-102",
        faculty_name="Dr. Amit V. Kachavimath",
        department="CSE",
        research_area="Software-Defined Network DDoS Defense using Deep Learning",
        technology_areas=["Software-Defined Networking", "Deep Learning", "Cybersecurity"],
        target_scheme="ANRF_CRG",
        project_title_hint="Autonomous DDoS Mitigation in Campus SDN Fabrics",
        has_industry_partner=False,
        consent_given=True,
    )


@pytest.fixture
def mock_call():
    return FundingCallItem(
        call_id="ANRF-CRG-2026-ENG",
        title="ANRF Core Research Grant (CRG) - Engineering Sciences",
        funding_body="Anusandhan National Research Foundation (ANRF)",
        agency="Anusandhan National Research Foundation (ANRF)",
        agency_id="SERB_ANRF",
        scheme_code="ANRF_CRG",
        parent_body="Ministry of Science and Technology",
        status="active",
        max_budget_lakhs=65.0,
        deadline="2026-11-30",
        budget_rules="ANRF_CRG",
        eligibility_summary="Regular faculty in recognized Indian universities (KLE Tech).",
        url="https://www.anrfonline.in/ANRF/crg_guidelines",
    )


@pytest.fixture
def mock_literature():
    citations = [
        CitationRecord(
            title="A Hybrid Deep Learning Model with Consensus-Based Feature Selection for DDoS Attacks Detection in SDN",
            authors=["Amit V. Kachavimath", "D. G. Narayan"],
            year=2024,
            doi="10.1016/j.cose.2023.103456",
            venue="Computers & Security",
            citation_count=48,
            source_database="VerifiedIndex",
            relevance_summary="Consensus-based feature selection in SDN",
            crossref_verified=True,
        ),
        CitationRecord(
            title="Decentralized Edge Intelligence and Low-Latency Agent Coordination in Cyber-Physical Systems",
            authors=["Ramesh Sharma", "Ananya Sen"],
            year=2024,
            doi="10.1109/TMC.2024.3129841",
            venue="IEEE Transactions on Mobile Computing",
            citation_count=35,
            source_database="VerifiedIndex",
            relevance_summary="Edge agent coordination",
            crossref_verified=True,
        ),
    ]
    return LiteratureReviewOutput(
        run_id="RUN-TEST-LIT",
        citations=citations,
        clusters=[
            {
                "cluster_id": 0,
                "theme_title": "SDN & Feature Consensus",
                "keywords": ["sdn", "ddos", "features"],
                "paper_count": 2,
                "summary": "Investigates SDN flow filtering.",
                "representative_dois": ["10.1016/j.cose.2023.103456"],
            }
        ],
        research_gap="Current literature lacks deterministic bounded-latency rollback guarantees under high-rate DDoS surges.",
        novelty_analysis="Couples consensus feature filtering with an autonomous multi-stage coordinator pipeline.",
        preliminary_state_of_art="Contemporary literature focuses on single-model deep neural architectures.",
        is_thin_literature=False,
        total_retrieved=15,
        claims_to_doi_mapping=[
            {
                "finding": "Consensus feature selection reduces flow dimensionality",
                "doi": "10.1016/j.cose.2023.103456",
                "cluster": "SDN & Feature Consensus",
            }
        ],
        zero_fabrication_verified=True,
        timestamp="2026-10-26T18:00:00Z",
    )


# ==============================================================================
# 1. Complete Section Synthesis (9 Required Sections)
# ==============================================================================
def test_all_nine_sections_present_and_structured(mock_intake, mock_call, mock_literature):
    """Verify that all 9 required sections are generated and properly structured."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    # 1. Title
    assert draft.title.startswith("[DRAFT]")
    assert "Autonomous DDoS Mitigation" in draft.title

    # 2. Abstract
    assert draft.abstract.startswith("[DRAFT]")
    assert len(draft.abstract.split()) > 40

    # Sections dictionary contains remaining 7 body sections
    section_keys = list(draft.sections.keys())
    assert any("objectives" in k.lower() for k in section_keys)
    assert any("background" in k.lower() for k in section_keys)
    assert any("methodology" in k.lower() for k in section_keys)
    assert any("work plan" in k.lower() or "gantt" in k.lower() for k in section_keys)
    assert any("expected outcomes" in k.lower() for k in section_keys)
    assert any("deliverables" in k.lower() for k in section_keys)
    assert any("risks" in k.lower() for k in section_keys)

    # Work plan Gantt structured list
    assert len(draft.gantt_chart) >= 4
    for wp in draft.gantt_chart:
        assert "work_package" in wp
        assert "quarter" in wp
        assert "deliverable" in wp
        assert "milestone" in wp


# ==============================================================================
# 2. Guardrail: [DRAFT] Watermarking on all AI Text
# ==============================================================================
def test_draft_label_watermarking_on_all_sections(mock_intake, mock_call, mock_literature):
    """Verify that every section is strictly watermarked with [DRAFT]."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    assert draft.is_draft_watermarked is True
    assert draft.watermark_label == "Sections Watermarked with [DRAFT]"
    assert "[DRAFT]" in draft.title
    assert "[DRAFT]" in draft.abstract

    for name, content in draft.sections.items():
        assert "[DRAFT]" in content, f"Section '{name}' missing [DRAFT] watermark"


# ==============================================================================
# 3. Guardrail: Scope Preservation (Stays within faculty brief)
# ==============================================================================
def test_scope_preservation_stays_within_faculty_domain(mock_intake, mock_call, mock_literature):
    """Proposal must adhere tightly to faculty's department, research area, and title hint."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    # Research area and department verified
    assert "DDoS" in draft.title or "SDN" in draft.title
    assert "CSE" in draft.abstract or "Computer" in draft.abstract or "KLE" in draft.abstract
    assert "Autonomous DDoS Mitigation" in draft.title


# ==============================================================================
# 4. Guardrail: Never State Preliminary Findings as Established (Scholarly Hedging)
# ==============================================================================
def test_scholarly_hedging_preliminary_findings(mock_intake, mock_call, mock_literature):
    """Assert that claims are stated with scholarly hedging and never as unhedged absolutes."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    methodology = draft.sections["3. Methodology"]
    # Check for unhedged absolutes
    assert "proves that" not in methodology.lower()
    assert "we have established that" not in methodology.lower()
    assert "guarantees 100%" not in methodology.lower()

    # Check for presence of scholarly hedging
    hedging_terms = ["preliminary", "hypothesized", "empirical", "proposed", "validation"]
    assert any(term in methodology.lower() for term in hedging_terms)


# ==============================================================================
# 5. Guardrail: Scheme-Specific Page/Word Limits
# ==============================================================================
def test_respect_agency_page_and_word_limits(mock_intake, mock_call, mock_literature):
    """Verify that word counts conform strictly to the target scheme's limits (e.g. ANRF)."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    limits = SCHEME_PAGE_LIMITS["ANRF_CRG"]
    assert draft.section_word_counts["Abstract"] <= limits["abstract_words"]
    assert draft.section_word_counts["Objectives"] <= limits["objectives_words"]
    assert draft.section_word_counts["Background and Novelty"] <= limits["background_words"]
    assert draft.section_word_counts["Methodology"] <= limits["methodology_words"]
    assert draft.section_word_counts["Total"] <= limits["total_word_ceiling"]
    assert len(draft.compliance_flags) == 0, f"Unexpected compliance violations: {draft.compliance_flags}"


# ==============================================================================
# 6. Guardrail: Citation Keys in Background Section
# ==============================================================================
def test_background_claims_carry_citation_keys_from_evidence_table(mock_intake, mock_call, mock_literature):
    """Every claim in Background and Novelty must carry a citation key or DOI from the evidence table."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    bg_section = draft.sections["2. Background and Novelty"]

    # Must contain citation key [@...] or [DOI: ...]
    assert "[@" in bg_section or "[DOI:" in bg_section or "[Cited DOI:" in bg_section
    # Cites the retrieved DOI from literature review
    assert "10.1016/j.cose.2023.103456" in bg_section


# ==============================================================================
# 7. Similar Funded Projects Panel
# ==============================================================================
def test_similar_funded_projects_panel_populated(mock_intake, mock_call, mock_literature):
    """Verify that historical grants matching agency or department are retrieved."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)

    similar = draft.similar_funded_projects
    assert len(similar) >= 1
    sample = similar[0]
    assert "project_id" in sample
    assert "title" in sample
    assert "sanctioned_lakhs" in sample
    assert "agency" in sample
    assert "similarity_score" in sample
    assert 0.0 <= sample["similarity_score"] <= 1.0


# ==============================================================================
# 8. Section-Level Regeneration with Faculty Instructions
# ==============================================================================
def test_section_level_regeneration_with_faculty_instructions(mock_intake, mock_call, mock_literature):
    """Faculty can selectively regenerate a section with tailored prompt instructions."""
    draft = proposal_drafting_agent.run(mock_intake, mock_call, mock_literature)
    assert draft.version == 1

    original_methodology = draft.sections["3. Methodology"]
    instructions = "Focus specifically on low-power ARM Cortex-M hardware with zero-trust token exchange"

    updated_draft = proposal_drafting_agent.regenerate_section(
        current_draft=draft,
        section_name="Methodology",
        faculty_instructions=instructions,
        intake=mock_intake,
        funding_call=mock_call,
        literature_review=mock_literature,
    )

    # 1. Version incremented
    assert updated_draft.version == 2

    # 2. Methodology section updated with faculty instruction
    new_methodology = updated_draft.sections["3. Methodology"]
    assert "low-power ARM Cortex-M" in new_methodology
    assert "[DRAFT]" in new_methodology

    # 3. Other sections remain preserved
    assert updated_draft.sections["1. Objectives"] == draft.sections["1. Objectives"]
    assert updated_draft.title == draft.title
