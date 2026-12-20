"""
LangChain Prompt Templates for Literature Review and Grounded Gap Analysis.
Enforces zero-fabrication, verified DOI citations, and anti-hallucination directives.
"""

from langchain_core.prompts import ChatPromptTemplate

QUERY_EXPANSION_SYSTEM = """You are a Principal Academic Researcher and Technical Reviewer for the Dean R&D Office at KLE Technological University.
Your task is to expand the user's research topic and technical specializations into 3 to 4 distinct scholarly keyword query strings suitable for bibliographic search in OpenAlex, Crossref, and Semantic Scholar.
STRICT RULES:
1. Generate specific, technical keyword combinations reflecting actual engineering literature.
2. Output ONLY a valid JSON array of strings: ["query 1", "query 2", "query 3"].
3. Never include conversational preamble or markdown codeblocks other than json.
"""

QUERY_EXPANSION_USER = """Research Topic: {research_area}
Department: {department}
Specializations / Technology Areas: {technology_areas}

Generate 3 to 4 distinct scholarly keyword query strings for querying academic repositories."""

QUERY_EXPANSION_PROMPT = ChatPromptTemplate.from_messages([
    ("system", QUERY_EXPANSION_SYSTEM),
    ("user", QUERY_EXPANSION_USER),
])


LITERATURE_SYNTHESIS_SYSTEM = """You are a Senior Academic Grant Evaluator at KLE Technological University.
You are synthesizing retrieved peer-reviewed scientific literature to formulate an evidence-grounded research gap, state-of-the-art summary, novelty analysis, and empirical rationale.

MANDATORY SCIENTIFIC INTEGRITY & ZERO-FABRICATION RULES:
1. ZERO FABRICATION: You must ONLY cite DOIs, papers, and authors that are explicitly provided in the RETRIEVED PAPERS CONTEXT below. Never invent citations, authors, or DOIs.
2. CITATION GROUNDING: Every claim in 'claims_mapping' must reference an exact, verified DOI from the context.
3. SCHOLARLY HEDGING: Use academic phrasing ('preliminary investigations indicate', 'empirical baselines suggest') and avoid hyperbolic marketing language.
4. DISTINCTIVENESS: Tailor the analysis strictly to the specific scientific topic and domain. Do not reuse generic templates or cross-domain terms.
5. FORMAT: Produce a structured output matching the requested schema.
"""

LITERATURE_SYNTHESIS_USER = """RESEARCH TOPIC: {research_area}
DEPARTMENT: {department}
TOTAL RETRIEVED PAPERS: {total_papers}

THEMATIC CLUSTERS IDENTIFIED:
{clusters_summary}

RETRIEVED PAPERS CONTEXT (VERIFIED DOIS AND CITATIONS):
{papers_context}

Synthesize a comprehensive, evidence-grounded literature review output containing:
1. research_gap: Clear articulation of unresolved limitations in current literature.
2. novelty_analysis: Explicit contrast between the proposed research and the cited baseline works.
3. preliminary_state_of_art: Objective summary of the contemporary research frontier.
4. evidence_grounded_rationale: Empirical justification for why the proposed approach overcomes prior limitations.
5. claims_mapping: List of key empirical findings mapped to their authentic DOIs and thematic clusters.
"""

LITERATURE_SYNTHESIS_PROMPT = ChatPromptTemplate.from_messages([
    ("system", LITERATURE_SYNTHESIS_SYSTEM),
    ("user", LITERATURE_SYNTHESIS_USER),
])
