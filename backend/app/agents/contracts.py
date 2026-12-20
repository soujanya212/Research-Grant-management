import datetime
from typing import List, Dict, Optional, Literal, Any
from pydantic import BaseModel, Field, field_validator


OpportunityStatus = Literal["OPEN", "UPCOMING", "CLOSED", "UNVERIFIED"]
ReviewerRole = Literal[
    "Dean R&D", "HoD", "Research Office", "Faculty", "Department Research Committee (DRC)",
    "DEAN_RD", "HOD", "RESEARCH_OFFICE", "FACULTY", "ADMIN", "Administrator", "Dean"
]


# ==============================================================================
# 1. Faculty Intake Contracts
# ==============================================================================
class FacultyIntakeInput(BaseModel):
    faculty_id: str = Field(..., description="Unique Faculty Employee ID (e.g., KLE-CSE-102)")
    faculty_name: str = Field(..., description="Full Name of the PI")
    department: str = Field(..., description="Academic Department (CSE, ECE, Biotech, Mechanical)")
    research_area: str = Field(..., description="Primary research domain / keywords")
    technology_areas: Optional[List[str]] = Field(default_factory=list, description="Sub-domains")
    target_scheme: Literal[
        "ANRF_CRG",
        "DST_TDT",
        "VGST_KFIST_L1",
        "KSCST_SPP",
        "TDB_RDI",
        "KLE_TECH_INTERNAL_SEED",
        "PRIVATE_CSR",
    ] = Field(..., description="Target funding scheme code")
    project_title_hint: Optional[str] = Field(None, description="Working tentative project title")
    has_industry_partner: bool = Field(default=False, description="Whether PI has confirmed industrial co-applicant")
    consent_given: bool = Field(
        ...,
        description="Mandatory consent acknowledging confidentiality and AI drafting workflow"
    )

    @field_validator("consent_given")
    @classmethod
    def validate_consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Faculty intake cannot proceed without affirmative compliance consent.")
        return v


class FacultyIntakeOutput(BaseModel):
    run_id: str
    faculty_id: str
    department: str
    research_area: str
    target_scheme: str
    status: str = "INTAKE_ACCEPTED"
    timestamp: str


# ==============================================================================
# 2. Funding Discovery Agent Contracts
# ==============================================================================
class FundingCallItem(BaseModel):
    call_id: str
    agency: str = ""
    funding_body: str = ""
    title: str
    scheme_code: str = ""
    parent_body: str = ""
    status: str
    is_legacy_serb: bool = False
    min_amount_lakhs: Optional[float] = None
    max_amount_lakhs: Optional[float] = None
    max_budget_lakhs: float = 0.0
    deadline: str
    days_to_deadline: int = 0
    url: str = ""
    source_portal: Optional[str] = None
    source_verified: bool = False
    verification_notes: str = "seed - verify at source"
    budget_rules: str = ""
    requires_industry_partner: bool = False
    eligibility: str = ""
    eligibility_summary: str = ""
    tags: List[str] = Field(default_factory=list)
    relevance_score: float = Field(default=0.0, ge=0.0, le=1.0)
    score: float = Field(default=0.0, ge=0.0, le=1.0)
    score_breakdown: Dict[str, Any] = Field(default_factory=dict)
    why_matched: str = ""


class FundingDiscoveryInput(BaseModel):
    run_id: str = "run_default"
    faculty_id: Optional[str] = None
    department: str = "CSE"
    research_area: str = ""
    target_scheme: Optional[str] = None
    has_industry_partner: bool = False
    consent_given: bool = True
    top_k: int = 5


class FundingDiscoveryOutput(BaseModel):
    run_id: str
    faculty_id: Optional[str] = None
    matched_calls: List[FundingCallItem]
    selected_call: Optional[FundingCallItem] = None
    selection_rationale: str
    faculty_profile_summary: Optional[str] = None
    total_active_evaluated: int = 0
    timestamp: str


# ==============================================================================
# 3. Literature Review Agent Contracts
# ==============================================================================
class CitationRecord(BaseModel):
    title: str
    authors: List[str] = Field(default_factory=list)
    year: int
    doi: Optional[str] = None
    venue: Optional[str] = None
    citation_count: int = 0
    sjr: Optional[float] = None
    if_score: Optional[float] = None
    q_rank: Optional[str] = None
    source_database: str = Field(default="OpenAlex/SemanticScholar/Verified")
    relevance_summary: str = ""
    verified_real_source: bool = Field(
        default=True,
        description="Zero-hallucination guardrail flag: Must resolve to real DOI or Master publication"
    )
    crossref_verified: bool = Field(
        default=True,
        description="Crossref API resolved and verified status"
    )
    cluster_id: Optional[int] = None
    cluster_theme: Optional[str] = None
    is_seed_paper: bool = False


class LiteratureReviewInput(BaseModel):
    run_id: str = "run_default"
    research_area: str
    technology_areas: List[str] = Field(default_factory=list)
    department: str = "CSE"
    faculty_id: str = ""
    topic_id: Optional[str] = None
    min_papers_threshold: int = 5
    top_n_target: int = 35


class LiteratureReviewOutput(BaseModel):
    run_id: str
    citations: List[CitationRecord]
    clusters: List[Dict[str, Any]] = Field(default_factory=list)
    research_gap: str
    novelty_analysis: str = ""
    preliminary_state_of_art: str
    evidence_grounded_rationale: str = ""
    topic_id: Optional[str] = None
    is_thin_literature: bool = False
    total_retrieved: int = 0
    evidence_table_markdown: str = ""
    bibtex: str = ""
    claims_to_doi_mapping: List[Dict[str, str]] = Field(default_factory=list)
    zero_fabrication_verified: bool = True
    timestamp: str

    @property
    def thematic_clusters(self) -> List[Dict[str, Any]]:
        return self.clusters


# ==============================================================================
# 4. Proposal Drafting Agent Contracts
# ==============================================================================
class ProposalDraftingInput(BaseModel):
    run_id: str
    intake: FacultyIntakeInput
    funding_call: FundingCallItem
    literature_review: LiteratureReviewOutput


class ProposalDraftingOutput(BaseModel):
    run_id: str
    title: str
    abstract: str
    sections: Dict[str, str]
    is_draft_watermarked: bool = True
    watermark_label: str = "Sections Watermarked with [DRAFT]"
    gantt_chart: List[Dict[str, Any]] = Field(default_factory=list)
    similar_funded_projects: List[Dict[str, Any]] = Field(default_factory=list)
    section_word_counts: Dict[str, int] = Field(default_factory=dict)
    agency_page_limits: Dict[str, Any] = Field(default_factory=dict)
    compliance_flags: List[str] = Field(default_factory=list)
    version: int = 1
    timestamp: str


class SectionRegenerateInput(BaseModel):
    run_id: str
    section_name: str
    faculty_instructions: str
    current_draft: Optional[ProposalDraftingOutput] = None


# ==============================================================================
# 5. Budget Planning Agent Contracts (Scheme-Specific Rules)
# ==============================================================================
class BudgetLineItem(BaseModel):
    category: Literal[
        "Personnel",
        "Equipment",
        "Consumables",
        "Travel",
        "Contingency",
        "Overheads",
        "Student_Incentive",
        "Other",
    ]
    description: str
    quantity: int = 1
    unit_cost_inr_lakhs: float
    total_inr_lakhs: float
    basis_or_calculation: str = ""
    ceiling_lakhs: Optional[float] = None
    flagged_over_ceiling: bool = False
    excess_lakhs: float = 0.0


class BudgetPlanningInput(BaseModel):
    run_id: str
    scheme_code: str
    proposal_title: str
    agency_ceiling_lakhs: float
    duration_months: int = 24
    department: str


class BudgetPlanningOutput(BaseModel):
    run_id: str
    scheme_code: str
    line_items: List[BudgetLineItem]
    recurring_total_lakhs: float
    non_recurring_total_lakhs: float
    overheads_lakhs: float
    grand_total_lakhs: float
    agency_ceiling_lakhs: float
    ceiling_exceeded: bool
    flagged_items_count: int = 0
    reconciled_by_code: bool = True
    historical_benchmark: Optional[Dict[str, Any]] = None
    applied_rules_summary: str
    reconciliation_formula: str
    timestamp: str


# ==============================================================================
# 6. Compliance Checking Agent Contracts
# ==============================================================================
class ComplianceCheckResult(BaseModel):
    rule_id: str
    rule_name: str
    status: Literal["PASS", "FAIL", "NEEDS_HUMAN", "FLAG"]
    evidence: str = ""
    message: str


class ComplianceCheckingInput(BaseModel):
    run_id: str
    intake: FacultyIntakeInput
    funding_call: FundingCallItem
    proposal: ProposalDraftingOutput
    budget: BudgetPlanningOutput


class ComplianceCheckingOutput(BaseModel):
    run_id: str
    passed: bool
    overall_status: Literal["PASS", "FAIL", "NEEDS_HUMAN"] = "PASS"
    checks: List[ComplianceCheckResult]
    flagged_reasons: List[str]
    mandatory_documents_verified: List[str] = Field(default_factory=list)
    missing_mandatory_documents: List[str] = Field(default_factory=list)
    is_hard_gate_cleared: bool
    timestamp: str


# ==============================================================================
# 7. Hard Validation Gate & Submission Packaging
# ==============================================================================
class DiagnosticReport(BaseModel):
    root_cause: str
    failing_stage: str
    retry_attempts_exhausted: int
    attempted_actions: List[str] = Field(default_factory=list)
    recommended_human_action: str
    escalated_to: str = "Dean R&D"


class HardValidationGateOutput(BaseModel):
    run_id: str
    gate_status: Literal["PASSED", "FAILED", "SELF_HEALED", "ESCALATED_TO_HUMAN"]
    retry_count: int = 0
    max_retries: int = 3
    self_healing_notes: Optional[str] = None
    diagnosis: Optional[DiagnosticReport] = None
    cleared_for_packaging: bool = False
    budget_reconciled: bool = True
    compliance_cleared: bool = True
    deadline_tracked: bool = True
    days_to_deadline: int = 0
    timestamp: str


class SubmissionPackagingOutput(BaseModel):
    run_id: str
    version: int = 1
    submission_bundle_id: str
    package_hash: str
    status: Literal["READY_FOR_HUMAN_REVIEW", "PACKAGING_FAILED"]
    assembled_artifacts: List[str]
    pdf_path: Optional[str] = None
    docx_path: Optional[str] = None
    zip_path: Optional[str] = None
    file_sizes: Dict[str, int] = Field(default_factory=dict)
    timestamp: str


# ==============================================================================
# 8. KLE Tech Multi-Tier Human Review Gate Contracts
# ==============================================================================
class HumanReviewDecision(BaseModel):
    run_id: str
    proposal_id: Optional[str] = Field(
        None,
        description="Stable proposal identifier to prevent cross-proposal review tampering"
    )
    reviewer_role: ReviewerRole
    reviewer_name: str
    decision: Literal["APPROVE", "EDIT", "OVERRIDE", "REJECT"]
    comments: str
    override_reason: Optional[str] = Field(
        None,
        description="Mandatory justification when Dean R&D exercises administrative policy override"
    )
    expected_version: Optional[int] = Field(
        None,
        description="Concurrency guard: ensures approval/rejection is evaluated against the current proposal version"
    )
    modified_fields: Optional[Dict[str, Any]] = None
    timestamp: str = Field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())

    @field_validator("comments")
    @classmethod
    def validate_comments(cls, v: str, info) -> str:
        data = info.data
        if data.get("decision") == "REJECT":
            if not v or len(v.strip()) < 5:
                raise ValueError("Substantive comments (minimum 5 characters) are mandatory when rejecting a proposal draft.")
        return v

    @field_validator("override_reason")
    @classmethod
    def validate_override(cls, v: Optional[str], info) -> Optional[str]:
        # If decision is OVERRIDE, override_reason must be provided
        data = info.data
        if data.get("decision") == "OVERRIDE":
            if not v or len(v.strip()) < 5:
                raise ValueError("An explicit override_reason (minimum 5 characters) is mandatory when Dean R&D overrides compliance flags.")
        return v


# ==============================================================================
# 9. Governed Publish Contracts
# ==============================================================================
class PublishOutput(BaseModel):
    proposal_id: str
    run_id: str
    version: int
    title: str
    department: str
    funding_agency: str
    scheme_code: str
    amount_inr_lakhs: float
    status: str = "PUBLISHED"
    approved_by: str
    published_at: str
    is_active: bool = True
    audit_entry_id: str
