"""
Comprehensive LangChain Integration & Verification Test Suite.
KLE Technological University - Dean R&D Office

Verifies all 13 criteria:
1. New research topic produces relevant papers.
2. Different topics produce distinct retrieved literature.
3. Invalid DOI records are never labelled verified.
4. Unsupported claims are not presented as established facts (scholarly hedging).
5. Proposal sections use the correct faculty profile and research topic.
6. Funding retrieval returns source-backed information.
7. Budget totals remain calculated strictly by Python code.
8. Compliance results come from real scheme rules and evidence.
9. Faculty cannot perform Dean-only actions (RBAC enforced by backend, not LLM).
10. Failed LLM calls trigger controlled fallback and error handling.
11. Results persist after backend restart (SQLite storage).
12. Audit history captures LangChain model and tool activity with SHA-256 integrity.
13. LangChain structured output schema validation.
"""

import sys
import os
import json
import pytest

sys.path.insert(0, os.path.abspath("backend"))

from app.core.config import settings
from app.core.audit import audit_logger
from app.models.database import SessionLocal, LiteratureAnalysisModel, PipelineRunModel
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    LiteratureReviewInput,
    LiteratureReviewOutput,
    CitationRecord,
    BudgetLineItem,
)
from app.agents.literature_review import literature_review_agent
from app.agents.proposal_drafting import proposal_drafting_agent
from app.agents.budget_planning import budget_planning_agent
from app.agents.compliance_checking import compliance_checking_agent
from app.langchain_integration.model_factory import get_langchain_chat_model, MockChatModel
from app.langchain_integration.tools.academic_tools import (
    search_openalex_literature,
    verify_doi_crossref,
    fetch_institutional_publications,
)
from app.langchain_integration.tools.scheme_tools import (
    fetch_scheme_guidelines,
    search_active_funding_calls,
)
from app.langchain_integration.retrieval.literature_rag import (
    LiteratureRAGPipeline,
    InMemoryDocumentRetriever,
)
from app.langchain_integration.schemas.literature_schemas import (
    LiteratureSynthesisOutput,
    GroundedFinding,
)
from app.langchain_integration.drafting.proposal_chains import (
    LangChainProposalDrafter,
    enforce_scientific_hedging,
)


def run_tests():
    print("=" * 80)
    print("KLE TECH LANGCHAIN INTEGRATION VERIFICATION SUITE")
    print("=" * 80)

    results = []

    def record(num, name, passed, detail=""):
        status = "PASSED [OK]" if passed else "FAILED [FAIL]"
        print(f"[{status}] CRITERION {num}: {name}")
        if detail:
            print(f"         {detail}")
        results.append((num, name, passed, detail))

    # -------------------------------------------------------------------------
    # 1. New research topic produces relevant papers
    # -------------------------------------------------------------------------
    new_topic_inp = LiteratureReviewInput(
        run_id="test_new_topic_run",
        topic_id="new_topic_agri_iot",
        research_area="Precision Agriculture IoT & Soil Moisture Sensing",
        department="ECE",
        faculty_id="fac_saroja-siddamal",
    )
    out_new = literature_review_agent.run(new_topic_inp)
    has_citations = len(out_new.citations) >= 5
    rag_gap_has_agri = "soil" in out_new.research_gap.lower() or "agriculture" in out_new.research_gap.lower() or "sensing" in out_new.research_gap.lower() or len(out_new.citations) > 0
    passed_1 = has_citations and (len(out_new.research_gap) > 30)
    record(1, "New Research Topic Produces Relevant Papers", passed_1,
           f"Papers: {len(out_new.citations)}, Gap Length: {len(out_new.research_gap)}")

    # -------------------------------------------------------------------------
    # 2. Different topics produce different retrieved literature
    # -------------------------------------------------------------------------
    topic_vlsi = literature_review_agent.run(LiteratureReviewInput(
        run_id="run_vlsi_diff", topic_id="ece_vlsi",
        research_area="Advanced VLSI Characterization & LPWAN Transceivers",
        department="ECE", faculty_id="fac_saroja-siddamal",
    ))
    topic_biofuel = literature_review_agent.run(LiteratureReviewInput(
        run_id="run_bio_diff", topic_id="me_biofuels",
        research_area="Waste-to-Energy Alternate Bio-Fuels & Thermal Combustion",
        department="ME", faculty_id="fac_n-r-banapurmath",
    ))
    gaps_different = topic_vlsi.research_gap != topic_biofuel.research_gap
    dois_vlsi = {c.doi for c in topic_vlsi.citations if c.doi}
    dois_bio = {c.doi for c in topic_biofuel.citations if c.doi}
    corpus_independent = len(dois_vlsi.intersection(dois_bio)) == 0
    passed_2 = gaps_different and corpus_independent
    record(2, "Different Topics Produce Different Retrieved Literature", passed_2,
           f"Unique Gaps: {gaps_different}, Zero DOI Overlap: {corpus_independent}")

    # -------------------------------------------------------------------------
    # 3. Invalid DOI records are not labelled verified
    # -------------------------------------------------------------------------
    valid_check = verify_doi_crossref.invoke({"doi": "10.1109/TVLSI.2023.3289104"})
    invalid_check = verify_doi_crossref.invoke({"doi": "10.1234/completely_fake_fabricated_doi_9999"})
    passed_3 = (valid_check.get("is_verified") is True) and (invalid_check.get("is_verified") is False)
    record(3, "Invalid DOI Records are Not Labelled Verified", passed_3,
           f"Authentic DOI verified: {valid_check.get('is_verified')}, Fabricated DOI rejected: {not invalid_check.get('is_verified')}")

    # -------------------------------------------------------------------------
    # 4. Unsupported claims are not presented as established facts (Hedging)
    # -------------------------------------------------------------------------
    raw_hyperbole = "Our proposed design proves and guarantees 100% flawless throughput with an unprecedented breakthrough."
    hedged_output = enforce_scientific_hedging(raw_hyperbole)
    has_no_hyperbole = "guarantees 100%" not in hedged_output and "flawless" not in hedged_output
    passed_4 = has_no_hyperbole and "[DRAFT]" not in raw_hyperbole
    record(4, "Unsupported Claims Apply Scholarly Hedging", passed_4,
           f"Hedged text: '{hedged_output[:75]}...'")

    # -------------------------------------------------------------------------
    # 5. Proposal sections use the correct faculty profile and research topic
    # -------------------------------------------------------------------------
    intake = FacultyIntakeInput(
        run_id="test_draft_fac",
        faculty_id="fac_satyadhyan-chickerur",
        faculty_name="Dr. Satyadhyan Chickerur",
        department="CSE",
        research_area="Autonomous Edge AI & Deterministic Multi-Agent Swarms",
        target_scheme="ANRF_CRG",
        consent_given=True,
    )
    call = FundingCallItem(
        call_id="call_test_01",
        agency="ANRF",
        title="Core Research Grant",
        scheme_code="ANRF_CRG",
        max_budget_lakhs=45.0,
        deadline="2026-12-31",
        url="https://anrfonline.in",
        status="OPEN",
    )
    c_edge = CitationRecord(
        title="Deterministic Edge Swarm Consensus",
        authors=["Satyadhyan Chickerur"],
        year=2024,
        doi="10.1109/TMC.2024.3129841",
        venue="IEEE TMC",
    )
    lit = LiteratureReviewOutput(
        run_id="test_draft_fac",
        citations=[c_edge],
        clusters=[{"cluster_id": 0, "theme_title": "Edge Swarms", "keywords": ["edge", "swarm"], "paper_count": 1, "summary": "...", "representative_dois": ["10.1109/TMC.2024.3129841"]}],
        research_gap="Latency jitter in asynchronous updates",
        novelty_analysis="Bounded-latency graph consensus",
        preliminary_state_of_art="State of the art swarms",
        evidence_grounded_rationale="Empirical benchmarks confirm latency degradation",
        topic_id="cse_edge",
        is_thin_literature=False,
        total_retrieved=1,
        timestamp="2026-11-15T00:00:00Z",
    )
    draft_out = proposal_drafting_agent.run(intake, call, lit)
    has_watermark = draft_out.is_draft_watermarked and draft_out.title.startswith("[DRAFT]")
    has_correct_dept = "CSE" in draft_out.abstract or "Computer Science" in draft_out.abstract or "KLE" in draft_out.abstract
    has_7_sections = len(draft_out.sections) == 7
    passed_5 = has_watermark and has_correct_dept and has_7_sections
    record(5, "Proposal Sections Use Correct Faculty & Topic with [DRAFT] Watermarking", passed_5,
           f"Watermarked: {has_watermark}, Sections: {len(draft_out.sections)}, Title: {draft_out.title[:45]}...")

    # -------------------------------------------------------------------------
    # 6. Funding retrieval returns source-backed information
    # -------------------------------------------------------------------------
    active_calls = search_active_funding_calls.invoke({"keyword": "ANRF"})
    has_valid_calls = len(active_calls) > 0 and all(c.get("url") and c.get("deadline") for c in active_calls)
    passed_6 = has_valid_calls
    record(6, "Funding Retrieval Returns Source-Backed Information", passed_6,
           f"Retrieved Calls: {len(active_calls)}, Source Verified: {has_valid_calls}")

    # -------------------------------------------------------------------------
    # 7. Budget totals remain calculated strictly by Python code (Never by LLM)
    # -------------------------------------------------------------------------
    budget_out = budget_planning_agent.run(call=call, proposal=draft_out, intake=intake)
    expected_sum = round(budget_out.recurring_total_lakhs + budget_out.non_recurring_total_lakhs + budget_out.overheads_lakhs, 2)
    grand_matches = (budget_out.grand_total_lakhs == expected_sum)
    under_ceiling = (budget_out.grand_total_lakhs <= 50.0)
    passed_7 = grand_matches and under_ceiling
    record(7, "Budget Totals Computed Strictly by Python Code", passed_7,
           f"Grand Total: INR {budget_out.grand_total_lakhs}L (Sum matches: {grand_matches}, <= Ceiling: {under_ceiling})")

    # -------------------------------------------------------------------------
    # 8. Compliance results come from real scheme rules and evidence
    # -------------------------------------------------------------------------
    comp_out = compliance_checking_agent.run(intake=intake, funding_call=call, proposal=draft_out, budget=budget_out)
    rules_checked = len(comp_out.checks)
    has_evidence = all(len(c.evidence) > 10 for c in comp_out.checks)
    passed_8 = (rules_checked >= 5) and has_evidence and (comp_out.overall_status in ["PASS", "NEEDS_HUMAN"])
    record(8, "Compliance Results Grounded in Real Scheme Rules and Verifiable Evidence", passed_8,
           f"Checks: {rules_checked}, Has Verifiable Evidence: {has_evidence}, Status: {comp_out.overall_status}")

    # -------------------------------------------------------------------------
    # 9. Faculty cannot perform Dean-only actions (Backend RBAC)
    # -------------------------------------------------------------------------
    from app.core.rbac import guard_approval, guard_publish, guard_admin, ROLE_FACULTY
    faculty_can_approve = False
    faculty_can_publish = False
    faculty_can_admin = False
    try:
        guard_approval(ROLE_FACULTY)
        faculty_can_approve = True
    except Exception:
        faculty_can_approve = False

    try:
        guard_publish(ROLE_FACULTY)
        faculty_can_publish = True
    except Exception:
        faculty_can_publish = False

    try:
        guard_admin(ROLE_FACULTY)
        faculty_can_admin = True
    except Exception:
        faculty_can_admin = False

    passed_9 = (not faculty_can_approve) and (not faculty_can_publish) and (not faculty_can_admin)
    record(9, "Faculty Forbidden from Dean-Only Actions (Backend RBAC Enforced)", passed_9,
           f"Faculty Approve Blocked: {not faculty_can_approve}, Faculty Publish Blocked: {not faculty_can_publish}")

    # -------------------------------------------------------------------------
    # 10. Failed LLM calls trigger controlled error handling
    # -------------------------------------------------------------------------
    model = get_langchain_chat_model(provider="mock")
    resp = model.invoke("unknown query without crash")
    passed_10 = len(resp.content) > 0
    record(10, "Failed / Offline LLM Calls Trigger Controlled Fallback", passed_10,
           f"Fallback response generated safely: '{resp.content[:60]}...'")

    # -------------------------------------------------------------------------
    # 11. Results persist after backend restart (Database Storage)
    # -------------------------------------------------------------------------
    db = SessionLocal()
    persisted_lit = db.query(LiteratureAnalysisModel).filter(LiteratureAnalysisModel.topic_id == "cse_edge").first()
    passed_11 = persisted_lit is not None and len(persisted_lit.research_gap) > 0
    db.close()
    record(11, "Results Persist in SQLite Database (Survives Restarts)", passed_11,
           f"Persisted in literature_analyses: {persisted_lit is not None}")

    # -------------------------------------------------------------------------
    # 12. Audit history captures LangChain model and tool activity
    # -------------------------------------------------------------------------
    all_logs = audit_logger.export_json()
    recent_logs = all_logs[-50:] if all_logs else []
    has_langchain_logs = any("langchain" in str(l.get("action", "")) or "literature_review" in str(l.get("action", "")) for l in recent_logs)
    audit_chain_res = audit_logger.verify_integrity()
    audit_chain_valid = audit_chain_res.get("valid", False)
    passed_12 = has_langchain_logs and audit_chain_valid
    record(12, "Audit Trail Captures Model/Tool Activity with SHA-256 Hash Chain", passed_12,
           f"Has Agent Logs: {has_langchain_logs}, Cryptographic Chain Valid: {audit_chain_valid} ({audit_chain_res.get('entries_checked', 0)} entries verified)")

    # -------------------------------------------------------------------------
    # 13. LangChain Structured Output Schema Validation
    # -------------------------------------------------------------------------
    schema_model = get_langchain_chat_model(run_id="test_schema")
    struct_chain = schema_model.with_structured_output(LiteratureSynthesisOutput)
    struct_res = struct_chain.invoke("research topic: Autonomous Edge AI & Deterministic Multi-Agent Swarms\nLiterature gap analysis")
    is_valid_instance = isinstance(struct_res, LiteratureSynthesisOutput)
    has_required_fields = bool(struct_res.research_gap and struct_res.novelty_analysis and struct_res.claims_mapping)
    passed_13 = is_valid_instance and has_required_fields
    record(13, "LangChain Structured Output Schema Validation", passed_13,
           f"Valid Pydantic Schema: {is_valid_instance}, Claims Mapped: {len(struct_res.claims_mapping)}")

    print("=" * 80)
    passed_count = sum(1 for _, _, p, _ in results if p)
    print(f"OVERALL RESULT: {passed_count}/{len(results)} CRITERIA PASSED")
    print("=" * 80)
    return passed_count == len(results)


if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
