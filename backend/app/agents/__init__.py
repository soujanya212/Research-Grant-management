"""Agent message contracts and worker interfaces."""
from .contracts import (
    OpportunityStatus,
    ReviewerRole,
    FacultyIntakeInput,
    FacultyIntakeOutput,
    FundingCallItem,
    FundingDiscoveryInput,
    FundingDiscoveryOutput,
    CitationRecord,
    LiteratureReviewInput,
    LiteratureReviewOutput,
    ProposalDraftingInput,
    ProposalDraftingOutput,
    BudgetLineItem,
    BudgetPlanningInput,
    BudgetPlanningOutput,
    ComplianceCheckResult,
    ComplianceCheckingInput,
    ComplianceCheckingOutput,
    HardValidationGateOutput,
    SubmissionPackagingOutput,
    HumanReviewDecision,
    PublishOutput,
)

__all__ = [
    "OpportunityStatus",
    "ReviewerRole",
    "FacultyIntakeInput",
    "FacultyIntakeOutput",
    "FundingCallItem",
    "FundingDiscoveryInput",
    "FundingDiscoveryOutput",
    "CitationRecord",
    "LiteratureReviewInput",
    "LiteratureReviewOutput",
    "ProposalDraftingInput",
    "ProposalDraftingOutput",
    "SectionRegenerateInput",
    "BudgetLineItem",
    "BudgetPlanningInput",
    "BudgetPlanningOutput",
    "ComplianceCheckResult",
    "ComplianceCheckingInput",
    "ComplianceCheckingOutput",
    "HardValidationGateOutput",
    "SubmissionPackagingOutput",
    "HumanReviewDecision",
    "PublishOutput",
]

from .funding_discovery import FundingDiscoveryAgent, funding_discovery_agent
from .literature_review import LiteratureReviewAgent, literature_review_agent
from .proposal_drafting import ProposalDraftingAgent, proposal_drafting_agent
from .budget_planning import BudgetPlanningAgent, budget_planning_agent
from .compliance_checking import ComplianceCheckingAgent, compliance_checking_agent
from .parallel_budget_compliance import run_budget_and_compliance_parallel

__all__.extend([
    "FundingDiscoveryAgent",
    "funding_discovery_agent",
    "LiteratureReviewAgent",
    "literature_review_agent",
    "ProposalDraftingAgent",
    "proposal_drafting_agent",
    "BudgetPlanningAgent",
    "budget_planning_agent",
    "ComplianceCheckingAgent",
    "compliance_checking_agent",
    "run_budget_and_compliance_parallel",
])
