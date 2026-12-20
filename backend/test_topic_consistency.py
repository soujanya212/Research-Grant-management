import json
import sys
from app.agents.literature_review import literature_review_agent
from app.agents.proposal_drafting import proposal_drafting_agent

intake = {
    "pi_id": "fac_satyadhyan-chickerur",
    "department": "CSE",
    "scheme": "ANRF_CRG",
    "research_area": "AI-Based Intelligent Campus Network Security and Automated Threat Mitigation",
    "technology_areas": [
        "Machine Learning",
        "Deep Learning",
        "Network Security",
        "Intrusion Detection",
        "Software Defined Networking",
        "Anomaly Detection",
    ],
    "duration_months": 36,
    "budget_requested_inr": 4800000.0,
    "abstract_seed": "Developing machine learning and deep learning driven anomaly detection and intrusion detection systems integrated into campus software defined networking.",
}

call = {
    "scheme_code": "ANRF_CRG",
    "agency": "ANRF",
    "max_budget_inr": 6000000.0,
    "max_duration_months": 36,
}

print("=== 1. Executing Literature Review Agent ===")
lit_out = literature_review_agent.run(intake, run_id="test-audit-consistency")
lit_dict = lit_out.model_dump()

citations = lit_dict.get("citations", [])
print(f"Retrieved Citations Count: {len(citations)}")
for i, c in enumerate(citations[:5]):
    key = c.get("key")
    title = c.get("title")
    venue = c.get("venue")
    year = c.get("year")
    doi = c.get("doi")
    print(f"  [{i+1}] {key}: {title} ({venue}, {year}) DOI: {doi}")

print("\n=== 2. Executing Proposal Drafting Agent ===")
draft_out = proposal_drafting_agent.run(intake, call, lit_dict, run_id="test-audit-consistency")
draft = draft_out.model_dump()

print(f"Draft Title: {draft.get('title')}")
print(f"Total Word Count: {sum(draft.get('section_word_counts', {}).values())}")

print("\n--- Section: Executive Abstract ---")
print(str(draft.get("abstract", ""))[:400] + "...")

sections = draft.get("sections", {})
for s_name, s_content in sections.items():
    print(f"\n--- Section: {s_name} ---")
    lines = s_content.strip().split("\n")
    print("\n".join(lines[:6]) + ("\n..." if len(lines) > 6 else ""))

print("\n=== 3. Topic Consistency & Contamination Audit ===")
full_text = json.dumps(draft).lower()
contaminants = [
    "sub-100",
    "sub-100µw",
    "standby leakage",
    "collision avoidance",
    "robotics & vlsi",
    "vlsi characterization",
    "fpga hardware prototyping",
    "energy-autonomous edge controllers",
]

found = [c for c in contaminants if c in full_text]
if found:
    print("FAIL: Contaminating phrases detected:", found)
    sys.exit(1)
else:
    print("SUCCESS: ZERO contaminating phrases detected in generated proposal!")

expected_topics = [
    "network security",
    "intrusion detection",
    "anomaly detection",
    "software defined networking",
]
matched = [t for t in expected_topics if t in full_text]
print(f"Expected Topic Concepts Matched ({len(matched)}/{len(expected_topics)}):", matched)

assert len(matched) == len(expected_topics), "Missing expected topic concepts!"
print("\nALL AUDIT CHECKS PASSED SUCCESSFULLY!")
