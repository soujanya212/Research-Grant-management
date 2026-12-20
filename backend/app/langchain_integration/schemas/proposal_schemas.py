"""
Pydantic Schemas for Structured Proposal Section Generation via LangChain.
"""

from typing import List, Optional, Dict
from pydantic import BaseModel, Field


class ProposalSectionSynthesis(BaseModel):
    """Structured response for a single proposal section."""
    section_name: str = Field(description="Name of the proposal section.")
    content: str = Field(description="Scholarly narrative, watermarked with [DRAFT], adhering to word limits and evidence grounding.")
    word_count: int = Field(description="Word count of the generated section.")
    citations_used: List[str] = Field(default_factory=list, description="Verified DOIs or citation keys referenced in this section.")
    hedging_applied: bool = Field(default=True, description="Whether scientific hedging phrases were included.")


class ProposalNarrativeBundle(BaseModel):
    """All 7 mandatory proposal narrative sections."""
    title: str = Field(description="Proposal title, watermarked with [DRAFT].")
    abstract: str = Field(description="Executive abstract within agency word limits.")
    objectives: str = Field(description="Specific, measurable theoretical and empirical objectives.")
    background_and_novelty: str = Field(description="Literature-grounded background citing verified DOIs.")
    methodology: str = Field(description="Technical architecture with scientific hedging and fail-safe bounds.")
    expected_outcomes: str = Field(description="Anticipated publications, patents, prototypes, and student training.")
    deliverables: str = Field(description="Quarterly/Annual milestones and tangible deliverables.")
    risks_and_mitigation: str = Field(description="Technical, operational, and financial risk mitigations.")
