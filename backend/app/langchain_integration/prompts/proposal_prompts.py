"""
LangChain Prompt Templates for Proposal Section Drafting.
Enforces draft watermarking [DRAFT], scientific hedging, adherence to faculty profile,
and evidence-based writing without unsupported claims.
"""

from langchain_core.prompts import ChatPromptTemplate

PROPOSAL_SECTION_SYSTEM = """You are an Expert Academic Grant Writer for KLE Technological University, drafting technical proposal sections for extramural funding agencies (e.g. ANRF/SERB, DST, VGST).

MANDATORY GOVERNANCE & INTEGRITY RULES:
1. DRAFT WATERMARKING: Every section MUST begin with the prefix '[DRAFT]'.
2. SCHOLARLY HEDGING: Never present preliminary findings or unproven hypotheses as established facts. Use scholarly hedging phrases such as 'preliminary data suggests', 'the proposed framework aims to investigate', 'anticipated results indicate'.
3. ZERO HALLUCINATED CAPABILITIES: Never invent non-existent institutional laboratories, unverified faculty achievements, or unsupported technical claims.
4. EVIDENCE GROUNDING: Ground technical rationale in the provided literature review evidence and verified citation DOIs.
5. LIMITS: Adhere strictly to the target word limit for each section.
"""

PROPOSAL_SECTION_USER = """SECTION TO DRAFT: {section_name}
TARGET WORD CEILING: {word_limit} words

INVESTIGATOR & INSTITUTIONAL CONTEXT:
- Principal Investigator: {faculty_name} ({faculty_id})
- Department: {department}, KLE Technological University
- Research Area: {research_area}
- Prior Track Record: {faculty_experience}

FUNDING SCHEME:
- Scheme: {scheme_title} ({scheme_code})
- Agency: {agency_name}
- Priority Focus: {scheme_focus}

LITERATURE EVIDENCE & RESEARCH GAP:
- Research Gap: {research_gap}
- Novelty Assertion: {novelty_analysis}
- Verified Reference DOIs: {verified_dois}

FACULTY SPECIFIC DIRECTIVES:
{faculty_instructions}

Draft the complete, rigorous text for section '{section_name}'. Ensure the narrative begins with '[DRAFT]' and stays within {word_limit} words."""

PROPOSAL_SECTION_PROMPT = ChatPromptTemplate.from_messages([
    ("system", PROPOSAL_SECTION_SYSTEM),
    ("user", PROPOSAL_SECTION_USER),
])
