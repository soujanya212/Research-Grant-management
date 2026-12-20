"""
Pydantic Schemas for Structured Literature Review Output via LangChain.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class GroundedFinding(BaseModel):
    """An empirical finding or claim grounded strictly in a verified scholarly DOI."""
    finding: str = Field(description="Empirical finding or benchmark observed in literature.")
    claim: str = Field(description="Specific technical claim asserting baseline limitation.")
    doi: str = Field(description="Authoritative, verified Crossref DOI supporting this claim.")
    cluster: str = Field(description="Thematic research cluster name this claim belongs to.")


class ThematicClusterSchema(BaseModel):
    """Thematic research cluster grouping related publications."""
    cluster_id: int = Field(description="Zero-indexed cluster ID.")
    theme_title: str = Field(description="Descriptive thematic title for this cluster.")
    keywords: List[str] = Field(description="Dominant technical keywords.")
    summary: str = Field(description="Synthesis paragraph explaining baseline contributions.")
    representative_dois: List[str] = Field(description="Representative verified DOIs.")


class LiteratureSynthesisOutput(BaseModel):
    """Structured response synthesized from retrieved literature evidence."""
    research_gap: str = Field(description="Specific, evidence-grounded research gap identifying unresolved technical limitations.")
    novelty_analysis: str = Field(description="Novelty assertion explicitly contrasting proposed work against retrieved baseline citations.")
    preliminary_state_of_art: str = Field(description="Objective summary of current state-of-the-art across thematic clusters.")
    evidence_grounded_rationale: str = Field(description="Empirical rationale explaining why proposed methodology resolves the gap.")
    claims_mapping: List[GroundedFinding] = Field(description="List of verified claims mapped to authentic DOIs.")
