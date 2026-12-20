"""
Unit and Integration Tests for BudgetPlanningAgent, ComplianceCheckingAgent, and Parallel Concurrency.

Verifies:
1. Itemized budget across Personnel, Equipment, Consumables, Travel, Contingency, Overheads.
2. Totals computed strictly by code, never by LLM (reconciliation assertion).
3. Basis shown for every figure.
4. Historical benchmarking against projects table for same agency.
5. Injected ceiling violation detection (flagged_over_ceiling, compliance FAIL).
6. Injected missing mandatory document detection (compliance FAIL, never PASS without evidence).
7. Parallel execution using asyncio.gather.
"""

import pytest
import asyncio
from app.models.database import init_db
from app.agents.contracts import (
    FacultyIntakeInput,
    FundingCallItem,
    ProposalDraftingOutput,
    BudgetLineItem,
)
from app.agents.budget_planning import budget_planning_agent
from app.agents.compliance_checking import compliance_checking_agent
from app.agents.parallel_budget_compliance import run_budget_and_compliance_parallel


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()


@pytest.fixture
def mock_anrf_call():
    return FundingCallItem(
        call_id="ANRF-CRG-2026-ENG",
        title="ANRF Core Research Grant (CRG) - Engineering Sciences",
        funding_body="Anusandhan National Research Foundation (ANRF)",
        agency="Anusandhan National Research Foundation (ANRF)",
        agency_id="SERB_ANRF",
        scheme_code="ANRF_CRG",
        parent_body="Ministry of Science and Technology",
        status="active",
        max_budget_lakhs=60.0,
        deadline="2026-11-30",
        budget_rules="ANRF_CRG",
        eligibility_summary="Regular faculty in recognized Indian universities.",
        url="https://www.anrfonline.in/ANRF/crg_guidelines",
    )


@pytest.fixture
def mock_vgst_call():
    return FundingCallItem(
        call_id="VGST-KFIST-L1-2026",
        title="VGST Karnataka Fund for Infrastructure in Science & Technology Level 1",
        funding_body="Vision Group on Science and Technology (VGST - Karnataka)",
        agency="Vision Group on Science and Technology (VGST - Karnataka)",
        agency_id="VGST",
        scheme_code="VGST_KFIST_L1",
        parent_body="Dept of IT, BT and S&T, Govt of Karnataka",
        status="active",
        max_budget_lakhs=20.0,
        deadline="2026-12-15",
        budget_rules="VGST_KFIST_L1",
        eligibility_summary="Faculty in recognized Karnataka engineering colleges (KLE Tech).",
        url="https://vgst.karnataka.gov.in/kfist-level-1-guidelines",
    )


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
def mock_proposal():
    return ProposalDraftingOutput(
        run_id="RUN-TEST-001",
        title="[DRAFT] Autonomous DDoS Mitigation in Campus SDN Fabrics",
        abstract="[DRAFT] This proposal formulates an advanced framework for DDoS defense in campus SDN fabrics.",
        sections={
            "1. Objectives": "[DRAFT] 1. Formulate mathematical models. 2. Implement bounded retries.",
            "2. Background and Novelty": "[DRAFT] Evidence [@kachavimath2024hybrid] indicates SDN vulnerability.",
            "3. Methodology": "[DRAFT] Preliminary indications suggest modular architectures reduce failure cascades.",
            "4. Work Plan/Timeline (Gantt JSON)": "[DRAFT] 36-month timeline schedule.",
            "5. Expected Outcomes": "[DRAFT] 3 Q1 publications, 1 national patent disclosure.",
            "6. Deliverables": "[DRAFT] D1.1 through D4.2 milestone reports.",
            "7. Risks and Mitigation": "[DRAFT] Technical, hardware, and staff risks.",
        },
        is_draft_watermarked=True,
        watermark_label="Sections Watermarked with [DRAFT]",
        section_word_counts={"Abstract": 120, "Total": 950},
        agency_page_limits={"max_pages": 12, "abstract_words": 300, "total_word_ceiling": 4000},
        timestamp="2026-10-26T18:00:00Z",
    )


# ==============================================================================
# 1. Budget Itemization & Code-Reconciled Totals
# ==============================================================================
def test_budget_itemization_and_exact_code_totals(mock_anrf_call, mock_intake, mock_proposal):
    """Verify that totals are computed strictly by code and every item shows its calculation basis."""
    budget = budget_planning_agent.run(mock_anrf_call, mock_proposal, mock_intake)

    assert budget.reconciled_by_code is True
    assert len(budget.line_items) >= 5

    categories = set(item.category for item in budget.line_items)
    assert "Personnel" in categories
    assert "Equipment" in categories
    assert "Consumables" in categories
    assert "Travel" in categories
    assert "Contingency" in categories
    assert "Overheads" in categories

    # Code-computed total reconciliation
    sum_items = round(sum(item.total_inr_lakhs for item in budget.line_items), 2)
    expected_grand = round(budget.recurring_total_lakhs + budget.non_recurring_total_lakhs + budget.overheads_lakhs, 2)
    assert budget.grand_total_lakhs == sum_items
    assert budget.grand_total_lakhs == expected_grand
    assert budget.grand_total_lakhs <= mock_anrf_call.max_budget_lakhs
    assert budget.ceiling_exceeded is False

    # Basis shown for every figure
    for item in budget.line_items:
        assert item.basis_or_calculation, f"Line item '{item.description}' missing basis_or_calculation"
        assert len(item.basis_or_calculation.strip()) >= 5


# ==============================================================================
# 2. Scheme-Specific Variations (VGST 0% Overheads vs ANRF 10%)
# ==============================================================================
def test_vgst_karnataka_scheme_budget_rules(mock_vgst_call, mock_intake, mock_proposal):
    """VGST guidelines mandate 0% overheads and high equipment ratio."""
    budget = budget_planning_agent.run(mock_vgst_call, mock_proposal, mock_intake)

    assert budget.overheads_lakhs == 0.0
    assert budget.grand_total_lakhs <= 20.0  # VGST Level 1 Ceiling

    equipment_item = next((i for i in budget.line_items if i.category == "Equipment"), None)
    assert equipment_item is not None
    # VGST equipment should be >= 60% of budget
    assert equipment_item.total_inr_lakhs >= 12.0


# ==============================================================================
# 3. Historical Agency Benchmarking
# ==============================================================================
def test_historical_agency_benchmarking_from_projects_table(mock_anrf_call, mock_intake, mock_proposal):
    """Assert benchmarking against historical university grants for the same agency."""
    budget = budget_planning_agent.run(mock_anrf_call, mock_proposal, mock_intake)

    benchmark = budget.historical_benchmark
    assert benchmark is not None
    assert "historical_avg_lakhs" in benchmark
    assert "historical_grants_count" in benchmark
    assert "comparison_vs_historical_avg" in benchmark
    assert benchmark["historical_grants_count"] > 0
    assert len(benchmark["comparison_vs_historical_avg"]) > 20


# ==============================================================================
# 4. Mandatory Test: Injected Ceiling Violation Detection
# ==============================================================================
def test_injected_ceiling_violation_flagged_by_code(mock_anrf_call, mock_intake, mock_proposal):
    """Inject an equipment cost exceeding agency ceiling (e.g. 50L equipment on 60L cap with 60% max)."""
    # 60% of 60L = 36.0 Lakhs ceiling. Inject 48.0 Lakhs equipment
    violating_items = [
        BudgetLineItem(
            category="Equipment",
            description="Ultra-Dense High Performance Server (Exceeds 60% cap)",
            quantity=1,
            unit_cost_inr_lakhs=48.0,
            total_inr_lakhs=48.0,
            basis_or_calculation="Injected ceiling violation item for testing",
        ),
        BudgetLineItem(
            category="Personnel",
            description="JRF for 36 months",
            quantity=1,
            unit_cost_inr_lakhs=15.72,
            total_inr_lakhs=15.72,
            basis_or_calculation="DST JRF scale",
        ),
        BudgetLineItem(
            category="Consumables",
            description="Prototyping boards",
            quantity=1,
            unit_cost_inr_lakhs=3.0,
            total_inr_lakhs=3.0,
            basis_or_calculation="Supplies",
        ),
    ]

    budget = budget_planning_agent.run(
        mock_anrf_call,
        mock_proposal,
        mock_intake,
        custom_items=violating_items,
    )

    # 1. Budget agent flags line item over ceiling
    eq_item = next(i for i in budget.line_items if i.category == "Equipment")
    assert eq_item.flagged_over_ceiling is True
    assert eq_item.excess_lakhs > 0.0
    assert budget.flagged_items_count >= 1
    # Grand total (48 + 15.72 + 3 = 66.72) also exceeds 60L
    assert budget.ceiling_exceeded is True

    # 2. Compliance agent evaluates violating budget and flags FAIL
    compliance = compliance_checking_agent.run(
        intake=mock_intake,
        funding_call=mock_anrf_call,
        proposal=mock_proposal,
        budget=budget,
    )

    assert compliance.passed is False
    assert compliance.overall_status == "FAIL"

    budget_check = next((c for c in compliance.checks if c.rule_id == "RULE_06_BUDGET_CEILINGS"), None)
    assert budget_check is not None
    assert budget_check.status == "FAIL"
    assert "exceeds ceiling" in budget_check.evidence or "flagged over ceiling" in budget_check.evidence


# ==============================================================================
# 5. Mandatory Test: Injected Missing Mandatory Document
# ==============================================================================
def test_injected_missing_document_fails_compliance_with_evidence(mock_anrf_call, mock_intake, mock_proposal):
    """Inject a missing mandatory document (e.g. Endorsement from Head of Institution missing)."""
    budget = budget_planning_agent.run(mock_anrf_call, mock_proposal, mock_intake)

    # Supply an incomplete document list missing "Endorsement from Head of Institution (Dean R&D)"
    incomplete_docs = [
        "ANRF Form A - Technical Narrative",
        "Certificate from PI & Co-PI",
        "Conflict of Interest Declaration",
        # Missing: "Endorsement from Head of Institution (Dean R&D)"
    ]

    compliance = compliance_checking_agent.run(
        intake=mock_intake,
        funding_call=mock_anrf_call,
        proposal=mock_proposal,
        budget=budget,
        uploaded_documents=incomplete_docs,
    )

    # Must FAIL
    assert compliance.passed is False
    assert compliance.overall_status == "FAIL"
    assert len(compliance.missing_mandatory_documents) >= 1
    assert any("Endorsement" in d for d in compliance.missing_mandatory_documents)

    doc_check = next((c for c in compliance.checks if c.rule_id == "RULE_03_MANDATORY_DOCUMENTS"), None)
    assert doc_check is not None
    assert doc_check.status == "FAIL"
    assert "Endorsement from Head of Institution" in doc_check.evidence
    assert doc_check.evidence != "", "Mandatory rule: Never mark PASS/FAIL without evidence"


# ==============================================================================
# 6. Guardrail: Never Mark PASS Without Evidence
# ==============================================================================
def test_guardrail_never_mark_pass_without_evidence(mock_anrf_call, mock_intake, mock_proposal):
    """Every single check must contain non-empty evidence verifying the finding."""
    budget = budget_planning_agent.run(mock_anrf_call, mock_proposal, mock_intake)
    compliance = compliance_checking_agent.run(
        intake=mock_intake,
        funding_call=mock_anrf_call,
        proposal=mock_proposal,
        budget=budget,
    )

    assert len(compliance.checks) >= 5
    for check in compliance.checks:
        assert check.evidence is not None and len(check.evidence.strip()) >= 10, (
            f"Check '{check.rule_id}' has missing or trivial evidence: '{check.evidence}'"
        )
        if check.status == "PASS":
            assert "verified" in check.evidence.lower() or "within" in check.evidence.lower() or "meets" in check.evidence.lower()


# ==============================================================================
# 7. Parallel Execution via asyncio.gather
# ==============================================================================
def test_parallel_execution_via_asyncio_gather(mock_anrf_call, mock_intake, mock_proposal):
    """Assert BudgetPlanningAgent and ComplianceCheckingAgent execute concurrently via asyncio.gather."""
    budget_out, compliance_out = asyncio.run(
        run_budget_and_compliance_parallel(
            call=mock_anrf_call,
            proposal=mock_proposal,
            intake=mock_intake,
            run_id="RUN-ASYNC-TEST",
        )
    )

    assert budget_out is not None
    assert compliance_out is not None
    assert budget_out.run_id == "RUN-ASYNC-TEST"
    assert compliance_out.run_id == "RUN-ASYNC-TEST"
    assert budget_out.reconciled_by_code is True
    assert compliance_out.passed is True
    assert len(compliance_out.checks) >= 5
