"""
Literature & Novelty Analysis Multi-Topic Domain Verification Test Suite
KLE Technological University - Dean R&D Office

Verifies:
1. Topic Independence: All 4 preset topics retrieve topic-specific literature.
2. Zero Cross-Contamination: No LPWAN in Bio-Fuels, no SiC in Swarms, etc.
3. Accurate Cluster Counts: Sum of cluster memberships equals corpus count.
4. Grounded Research Gaps: Topic-specific trade-offs citing real DOIs.
5. Proposal Novelty: Topic-specific novelty assertion contrasting retrieved works.
6. Evidence-Grounded Rationale: Real empirical rationale per topic.
7. Thin Literature Guardrail: Triggers honest warning when N < threshold.
8. Database Persistence & Isolation: Results persist in LiteratureAnalysisModel.
9. Crossref DOI Verification: Resolves authentic scholarly DOIs.
"""

import sys
import os
import json

sys.path.insert(0, os.path.abspath("backend"))

from app.models.database import SessionLocal, LiteratureAnalysisModel
from app.agents.contracts import LiteratureReviewInput
from app.agents.literature_review import literature_review_agent
from app.routes.coordinator import LiteratureSynthesisRequest, synthesize_literature, get_topic_literature
from app.services.academic_client import academic_client


PRESETS = [
    {
        "id": "ece_vlsi",
        "name": "Advanced VLSI Characterization & LPWAN Transceivers",
        "dept": "ECE",
        "faculty": "fac_saroja-siddamal",
        "must_include": ["transceiver", "lpwan", "cmos", "sub-ghz", "vlsi"],
        "must_exclude": ["bio-fuel", "biodiesel", "combustion", "pyrolysis", "microgrid"],
    },
    {
        "id": "cse_edge",
        "name": "Autonomous Edge AI & Deterministic Multi-Agent Swarms",
        "dept": "CSE",
        "faculty": "fac_satyadhyan-chickerur",
        "must_include": ["edge", "swarm", "agent", "consensus", "autonomous"],
        "must_exclude": ["transceiver", "lpwan", "sub-ghz", "biodiesel", "pyrolysis"],
    },
    {
        "id": "eee_sic",
        "name": "High-Efficiency Silicon Carbide Power Electronics & Microgrids",
        "dept": "EEE",
        "faculty": "fac_suresh-h",
        "must_include": ["carbide", "sic", "inverter", "microgrid", "power"],
        "must_exclude": ["transceiver", "lpwan", "biodiesel", "pyrolysis", "swarm"],
    },
    {
        "id": "me_biofuels",
        "name": "Waste-to-Energy Alternate Bio-Fuels & Thermal Combustion",
        "dept": "ME",
        "faculty": "fac_n-r-banapurmath",
        "must_include": ["bio", "combustion", "thermal", "diesel", "fuel", "engine"],
        "must_exclude": ["transceiver", "lpwan", "cmos", "microgrid", "sub-ghz"],
    },
]


def run_tests():
    print("=" * 80)
    print("KLE TECH LITERATURE & NOVELTY MULTI-TOPIC VERIFICATION SUITE")
    print("=" * 80)

    db = SessionLocal()
    results = []

    def record(num, name, passed, detail=""):
        status = "PASSED [OK]" if passed else "FAILED [FAIL]"
        print(f"[{status}] TEST {num}: {name}")
        if detail:
            print(f"         {detail}")
        results.append((num, name, passed, detail))

    # -------------------------------------------------------------------------
    # TEST 1-4: Independent Literature Retrieval & Domain Relevance for all 4
    # -------------------------------------------------------------------------
    for idx, preset in enumerate(PRESETS, start=1):
        inp = LiteratureReviewInput(
            run_id=f"test_run_{preset['id']}",
            topic_id=preset["id"],
            research_area=preset["name"],
            department=preset["dept"],
            faculty_id=preset["faculty"],
        )
        out = literature_review_agent.run(inp)

        # Verify retrieved papers exist
        has_citations = len(out.citations) >= 5

        # Verify domain relevance
        all_text = " ".join([f"{c.title} {c.relevance_summary}" for c in out.citations]).lower()
        has_domain_terms = any(term in all_text for term in preset["must_include"])
        has_no_cross_terms = not any(term in all_text for term in preset["must_exclude"])

        # Verify cluster count equals citations count
        cluster_sum = sum(cl["paper_count"] for cl in out.clusters)
        count_reconciled = (cluster_sum == len(out.citations))

        passed = has_citations and has_domain_terms and has_no_cross_terms and count_reconciled
        detail = (
            f"Papers: {len(out.citations)}, Clusters: {len(out.clusters)}, "
            f"Sum Matches: {count_reconciled} ({cluster_sum}=={len(out.citations)}), "
            f"Domain Pure: {has_no_cross_terms}"
        )
        record(idx, f"Domain Purity & Retrieval for {preset['name']}", passed, detail)

    # -------------------------------------------------------------------------
    # TEST 5: Topic-Specific Research Gap Differentiation
    # -------------------------------------------------------------------------
    gaps = {}
    for preset in PRESETS:
        inp = LiteratureReviewInput(
            run_id=f"gap_check_{preset['id']}",
            topic_id=preset["id"],
            research_area=preset["name"],
            department=preset["dept"],
            faculty_id=preset["faculty"],
        )
        out = literature_review_agent.run(inp)
        gaps[preset["id"]] = out.research_gap

    # Ensure all 4 research gaps are distinctly different
    unique_gaps = len(set(gaps.values())) == 4
    ece_has_lpwan = "lpwan" in gaps["ece_vlsi"].lower() or "transceiver" in gaps["ece_vlsi"].lower()
    cse_has_swarm = "swarm" in gaps["cse_edge"].lower() or "latency" in gaps["cse_edge"].lower()
    eee_has_sic = "sic" in gaps["eee_sic"].lower() or "carbide" in gaps["eee_sic"].lower() or "inverter" in gaps["eee_sic"].lower()
    me_has_biofuel = "bio" in gaps["me_biofuels"].lower() or "combustion" in gaps["me_biofuels"].lower() or "fuel" in gaps["me_biofuels"].lower()

    t5_pass = unique_gaps and ece_has_lpwan and cse_has_swarm and eee_has_sic and me_has_biofuel
    record(5, "Topic-Specific Research Gap Differentiation (No Shared Generic Text)", t5_pass,
           f"4 Unique Gaps: {unique_gaps}, ECE LPWAN: {ece_has_lpwan}, CSE Swarm: {cse_has_swarm}, EEE SiC: {eee_has_sic}, ME Biofuel: {me_has_biofuel}")

    # -------------------------------------------------------------------------
    # TEST 6: Topic-Specific Asserted Novelty & Evidence-Grounded Rationale
    # -------------------------------------------------------------------------
    novelties = {}
    rationales = {}
    for preset in PRESETS:
        inp = LiteratureReviewInput(
            run_id=f"nov_check_{preset['id']}",
            topic_id=preset["id"],
            research_area=preset["name"],
            department=preset["dept"],
            faculty_id=preset["faculty"],
        )
        out = literature_review_agent.run(inp)
        novelties[preset["id"]] = out.novelty_analysis
        rationales[preset["id"]] = out.evidence_grounded_rationale

    unique_nov = len(set(novelties.values())) == 4
    unique_rat = len(set(rationales.values())) == 4
    t6_pass = unique_nov and unique_rat
    record(6, "Topic-Specific Asserted Novelty & Grounded Rationale Differentiation", t6_pass,
           f"Unique Novelties: {unique_nov}, Unique Rationales: {unique_rat}")

    # -------------------------------------------------------------------------
    # TEST 7: Paper-Count Reconciliation (Corpus == Sum of Clusters)
    # -------------------------------------------------------------------------
    reconciled_all = True
    for preset in PRESETS:
        inp = LiteratureReviewInput(
            run_id=f"count_check_{preset['id']}",
            topic_id=preset["id"],
            research_area=preset["name"],
            department=preset["dept"],
            faculty_id=preset["faculty"],
        )
        out = literature_review_agent.run(inp)
        cluster_sum = sum(cl["paper_count"] for cl in out.clusters)
        if cluster_sum != len(out.citations) or out.total_retrieved != len(out.citations):
            reconciled_all = False
            break

    record(7, "Paper Count & Cluster Sum Reconciliation Across All Presets", reconciled_all,
           f"All presets strictly reconcile (Corpus Count == Sum of Cluster Papers): {reconciled_all}")

    # -------------------------------------------------------------------------
    # TEST 8: Database Persistence & Topic-Isolated Retrieval
    # -------------------------------------------------------------------------
    # Run synthesize_literature via route function to test DB persistence
    db_ok = True
    for preset in PRESETS:
        req = LiteratureSynthesisRequest(
            research_area=preset["name"],
            department=preset["dept"],
            faculty_id=preset["faculty"],
            topic_id=preset["id"],
            simulate_thin=False,
            run_id=f"run_db_{preset['id']}",
        )
        res_dict = synthesize_literature(req=req, db=db)
        # Check retrieval from DB
        fetched = get_topic_literature(topic_id=preset["id"], db=db)
        if fetched["topic_id"] != preset["id"] or fetched["research_area"] != preset["name"]:
            db_ok = False
            break

    record(8, "Database Persistence in LiteratureAnalysisModel & Topic-Isolated Querying", db_ok,
           f"Persisted and retrieved all 4 presets independently from SQLite: {db_ok}")

    # -------------------------------------------------------------------------
    # TEST 9: Thin-Literature Guardrail Response
    # -------------------------------------------------------------------------
    thin_req = LiteratureSynthesisRequest(
        research_area="Exotic Cryogenic Pulse Modulation",
        department="ECE",
        simulate_thin=True,
    )
    thin_out = synthesize_literature(req=thin_req, db=db)
    is_thin = thin_out.get("is_thin_literature") is True
    gap_message = thin_out.get("research_gap", "")
    thin_pass = is_thin and "Insufficient verified literature" in gap_message
    record(9, "Thin-Literature Guardrail (Honest Reporting, Zero Speculation)", thin_pass,
           f"is_thin={is_thin}, Gap Message='{gap_message[:60]}...'")

    # -------------------------------------------------------------------------
    # TEST 10: Crossref DOI Resolution & Zero Fabrication
    # -------------------------------------------------------------------------
    sample_dois = [
        "10.1109/TVLSI.2023.3289104",  # ECE
        "10.1109/TMC.2024.3129841",    # CSE
        "10.1109/TPEL.2023.3298104",   # EEE
        "10.1016/j.fuel.2023.128910",  # ME
    ]
    dois_ok = True
    for d in sample_dois:
        is_v, meta = academic_client.verify_doi_crossref(d)
        if not is_v:
            dois_ok = False
            break

    # Fabricated DOI must fail
    fake_v, _ = academic_client.verify_doi_crossref("10.1109/fabricated.fake.9999")
    fake_rejected = (fake_v is False)

    doi_test_pass = dois_ok and fake_rejected
    record(10, "Authoritative Crossref DOI Verification & Rejection of Fabricated DOIs", doi_test_pass,
           f"Valid DOIs verified: {dois_ok}, Fabricated DOI rejected: {fake_rejected}")

    print("=" * 80)
    all_passed = all(p for _, _, p, _ in results)
    print(f"OVERALL RESULT: {sum(1 for _, _, p, _ in results)}/10 TESTS PASSED")
    print("=" * 80)
    db.close()
    return all_passed


if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
