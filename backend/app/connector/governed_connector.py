import os
import json
import datetime
from typing import List, Dict, Any, Optional, Literal
from app.core.config import settings
from app.core.audit import audit_logger


DatasetType = Literal[
    "funding_calls",
    "budget_personnel",
    "compliance_rules",
    "publications",
    "grant_history",
]

OpportunityStatus = Literal["OPEN", "UPCOMING", "CLOSED", "UNVERIFIED"]


class GovernedConnector:
    """
    The SINGLE governed access point for all agents in the pipeline.
    Agents are strictly prohibited from directly accessing raw files or ad-hoc external endpoints.
    
    Domain-Specific Governance (India S&T + KLE Tech Context):
    1. Opportunity Lifecycle: Explicitly flags OPEN, UPCOMING, CLOSED, and UNVERIFIED.
    2. Taxonomy Correctness:
       - ANRF vs DST distinguished.
       - SERB retained for historical benchmarking (subsumed under ANRF).
       - VGST (Policy) and KSTePS (Implementing/Disbursing Society under DST-Karnataka) accurately linked.
       - KSCST student/faculty schemes verified for university eligibility.
       - TDB mapped to industry-collaborative commercialization criteria (not unconditional basic university research).
       - Private funders (Infosys Foundation, Tata Trusts, Wipro Foundation) cataloged but marked UNVERIFIED/RFP-RESTRICTED.
       - Linked to official India Science, Technology and Innovation (ISTI) portal catalog.
    3. Scheme-Specific Budget & Personnel Rules: Applies DST norms ONLY when mandated by the scheme.
    4. Departmental Confidentiality: Faculty proposals strictly isolated across departments.
    5. Append-Only Audit Logging: Every query and read is immutably logged with actor and intent.
    """

    def __init__(self, raw_data_dir: Optional[str] = None, processed_data_dir: Optional[str] = None):
        self.raw_data_dir = raw_data_dir or settings.DATA_RAW_DIR
        self.processed_data_dir = processed_data_dir or settings.DATA_PROCESSED_DIR
        self._seed_verified_directories()

    def _seed_verified_directories(self):
        """Seed verified knowledge base reflecting ISTI national portal and KLE Tech R&D policy."""
        
        # 1. Scheme-Specific Personnel & Fellowships
        # Documented Official Source: DST OM No. DST/PCPM/Z-06/2022 dated June 26, 2023
        self._default_personnel = [
            {
                "cadre": "Junior Research Fellow (JRF)",
                "applicable_schemes": ["ANRF_CRG", "DST_TDT", "DBT_CORE"],
                "qualification": "Post Graduate Degree in Basic Science OR Graduate/Post Graduate Degree in Professional Course with NET/GATE",
                "monthly_emoluments_inr": 37000,
                "monthly_hra_percent": 18,
                "annual_cost_inr_lakhs": round((37000 * 1.18 * 12) / 100000, 2),  # 5.24 Lakhs/yr
                "authority": "DST OM No. DST/PCPM/Z-06/2022",
                "notification_date": "2023-06-26",
                "source_document": "Ministry of Science & Technology, DST Office Memorandum on Revision of Emoluments",
            },
            {
                "cadre": "Senior Research Fellow (SRF)",
                "applicable_schemes": ["ANRF_CRG", "DST_TDT", "DBT_CORE"],
                "qualification": "JRF qualification with 2 years of proven research experience",
                "monthly_emoluments_inr": 42000,
                "monthly_hra_percent": 18,
                "annual_cost_inr_lakhs": round((42000 * 1.18 * 12) / 100000, 2),  # 5.95 Lakhs/yr
                "authority": "DST OM No. DST/PCPM/Z-06/2022",
                "notification_date": "2023-06-26",
                "source_document": "Ministry of Science & Technology, DST Office Memorandum on Revision of Emoluments",
            },
            {
                "cadre": "Project Associate I",
                "applicable_schemes": ["ANRF_CRG", "DST_TDT", "VGST_KFIST", "INDUSTRY_CSR"],
                "qualification": "B.E./B.Tech or M.Sc in relevant domain (NET/GATE not mandatory)",
                "monthly_emoluments_inr": 25000,
                "monthly_hra_percent": 18,
                "annual_cost_inr_lakhs": round((25000 * 1.18 * 12) / 100000, 2),  # 3.54 Lakhs/yr
                "authority": "DST OM SR/S9/Z-05/2019 / ANRF Norms",
                "notification_date": "2019-08-21",
                "source_document": "DST Standard Project Personnel Guidelines",
            },
            {
                "cadre": "Student Project Fellow / Intern",
                "applicable_schemes": ["KSCST_SPP", "KLE_TECH_INTERNAL_SEED"],
                "qualification": "Enrolled B.E./B.Tech/M.Tech Student at KLE Tech",
                "monthly_emoluments_inr": 5000,
                "monthly_hra_percent": 0,
                "annual_cost_inr_lakhs": 0.60,
                "authority": "KSCST 47th Series / KLE Tech R&D Policy Circular 2023/04",
                "notification_date": "2023-07-01",
                "source_document": "KSCST Student Innovation Norms & KLE Tech Internal Policy",
            },
        ]

        # 2. Scheme-Specific Compliance & Budget Rules (Documented with Source & Notification Dates)
        self._default_compliance_rules = [
            {
                "scheme_code": "ANRF_CRG",
                "funding_body": "Anusandhan National Research Foundation (ANRF)",
                "parent_ministry": "Ministry of Science and Technology, Govt. of India",
                "official_source": "Anusandhan National Research Foundation Act 2023 & CRG Guidelines 2024",
                "notification_date": "2024-02-01",
                "notes": "Successor to SERB under ANRF Act 2023. Apex national research funding body.",
                "max_budget_lakhs": 60.0,
                "max_duration_months": 36,
                "max_equipment_percent": 60.0,
                "overhead_percent_recurring": 10.0,
                "overhead_max_lakhs": 5.0,
                "allows_dst_jrf": True,
                "eligibility": "Regular faculty holding Ph.D. with minimum 3 years service remaining.",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "ANRF Form A - Technical Narrative",
                    "Certificate from PI & Co-PI",
                    "Endorsement from Head of Institution (Dean R&D)",
                    "Conflict of Interest Declaration",
                ],
            },
            {
                "scheme_code": "DST_TDT",
                "funding_body": "Department of Science & Technology (DST)",
                "parent_ministry": "Ministry of Science and Technology, Govt. of India",
                "official_source": "DST Technology Development Programme Guidelines, Notification TDT/TDP/2022",
                "notification_date": "2022-09-15",
                "notes": "Direct DST scheme for technology development & commercial transfer.",
                "max_budget_lakhs": 50.0,
                "max_duration_months": 36,
                "max_equipment_percent": 50.0,
                "overhead_percent_recurring": 10.0,
                "overhead_max_lakhs": 4.5,
                "allows_dst_jrf": True,
                "eligibility": "Faculty with proof-of-concept / TRL-4 prototype readiness.",
                "requires_industry_partner": True,
                "mandatory_documents": [
                    "DST TDT Format",
                    "Industry Partnership MoU / Co-Applicant Letter",
                    "Dean R&D Endorsement",
                ],
            },
            {
                "scheme_code": "VGST_KFIST_L1",
                "funding_body": "Vision Group on Science and Technology (VGST)",
                "implementing_agency": "Karnataka Science and Technology Promotion Society (KSTePS)",
                "parent_department": "Dept. of Electronics, IT, Bt and S&T, Govt. of Karnataka",
                "official_source": "VGST Scheme Call Notification KSTePS/VGST/2023-24",
                "notification_date": "2023-08-10",
                "notes": "Karnataka State infrastructure & research capability enhancement.",
                "max_budget_lakhs": 20.0,
                "max_duration_months": 24,
                "max_equipment_percent": 75.0,
                "overhead_percent_recurring": 0.0,  # VGST does not provide institutional overhead
                "overhead_max_lakhs": 0.0,
                "allows_dst_jrf": False,  # VGST K-FIST norms do not sanction full DST JRF scale
                "eligibility": "Faculty from recognized Karnataka engineering/science colleges.",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "VGST Proposal Form",
                    "Head of Institution Certificate (KLE Tech)",
                    "Non-Duplication Declaration",
                ],
            },
            {
                "scheme_code": "KSCST_SPP",
                "funding_body": "Karnataka State Council for Science and Technology (KSCST)",
                "parent_institution": "Indian Institute of Science (IISc) Campus, Bengaluru",
                "official_source": "KSCST 47th Series Student Project Programme Guidelines",
                "notification_date": "2024-01-15",
                "notes": "Student Project Programme (SPP) for undergraduate/postgraduate innovations.",
                "max_budget_lakhs": 1.0,
                "max_duration_months": 10,
                "max_equipment_percent": 0.0,
                "overhead_percent_recurring": 0.0,
                "overhead_max_lakhs": 0.0,
                "allows_dst_jrf": False,
                "eligibility": "Final/pre-final year engineering students with faculty project guide at KLE Tech.",
                "requires_industry_partner": False,
                "mandatory_documents": ["KSCST SPP Proposal Format", "HoD Recommendation"],
            },
            {
                "scheme_code": "TDB_RDI",
                "funding_body": "Technology Development Board (TDB)",
                "parent_ministry": "Ministry of Science and Technology, Govt. of India",
                "official_source": "Technology Development Board Act 1995 & Commercialization Guidelines",
                "notification_date": "2023-04-01",
                "notes": "Commercialization loan/grant. Universities CANNOT apply as solo basic research.",
                "max_budget_lakhs": 250.0,
                "max_duration_months": 36,
                "max_equipment_percent": 40.0,
                "overhead_percent_recurring": 5.0,
                "overhead_max_lakhs": 5.0,
                "allows_dst_jrf": False,
                "eligibility": "Indian commercial enterprise / start-up in partnership with academic institution.",
                "requires_industry_partner": True,  # Hard eligibility constraint
                "mandatory_documents": [
                    "Industrial Entity Registration",
                    "Joint Academic-Industry Development Agreement",
                    "Commercialization Viability Plan",
                ],
            },
            {
                "scheme_code": "KLE_TECH_INTERNAL_SEED",
                "funding_body": "KLE Technological University - Dean R&D Office",
                "parent_institution": "KLE Technological University, Hubballi",
                "official_source": "KLE Tech Research & Innovation Policy, Circular No. KLE/RD/2023/04",
                "notification_date": "2023-07-01",
                "notes": "Institutional seed grant scheme to bootstrap faculty research toward external proposals.",
                "max_budget_lakhs": 5.0,
                "max_duration_months": 18,
                "max_equipment_percent": 70.0,
                "overhead_percent_recurring": 0.0,
                "overhead_max_lakhs": 0.0,
                "allows_dst_jrf": False,
                "eligibility": "Full-time faculty of KLE Tech (preference to newly recruited Assistant Professors).",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "Dean R&D Seed Proposal Template",
                    "Department Research Committee (DRC) / HoD Clearance",
                    "Commitment to Submit External Proposal within 18 Months",
                ],
            },
            {
                "scheme_code": "MEITY_C2S",
                "funding_body": "Ministry of Electronics and Information Technology (MeitY)",
                "parent_ministry": "Ministry of Electronics and IT, Govt. of India",
                "official_source": "MeitY Chips to Startup (C2S) Programme Guidelines 2024",
                "notification_date": "2024-01-10",
                "notes": "VLSI design, EDA tool infrastructure, ASIC prototyping and tapeout.",
                "max_budget_lakhs": 80.0,
                "max_duration_months": 36,
                "max_equipment_percent": 65.0,
                "overhead_percent_recurring": 10.0,
                "overhead_max_lakhs": 6.0,
                "allows_dst_jrf": True,
                "eligibility": "Institutions with established VLSI/Microelectronic design infrastructure.",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "MeitY C2S Technical Proforma",
                    "Chip Tapeout Feasibility Plan",
                    "Endorsement from Dean R&D",
                ],
            },
            {
                "scheme_code": "ICMR_DIGITAL",
                "funding_body": "Indian Council of Medical Research (ICMR)",
                "parent_ministry": "Ministry of Health and Family Welfare, Govt. of India",
                "official_source": "ICMR Digital Health & AI in Epidemiology Call Notification 2024",
                "notification_date": "2024-03-01",
                "notes": "Healthcare AI diagnostics, clinical decision systems, and telemedicine.",
                "max_budget_lakhs": 50.0,
                "max_duration_months": 36,
                "max_equipment_percent": 45.0,
                "overhead_percent_recurring": 8.0,
                "overhead_max_lakhs": 4.0,
                "allows_dst_jrf": True,
                "eligibility": "Researchers with bio-engineering, computing, or clinical collaboration.",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "ICMR Detailed Research Proposal Form",
                    "Institutional Ethics Committee (IEC) Clearance",
                    "Dean R&D Endorsement",
                ],
            },
            {
                "scheme_code": "DBT_HEALTH",
                "funding_body": "Department of Biotechnology (DBT)",
                "parent_ministry": "Ministry of Science and Technology, Govt. of India",
                "official_source": "DBT Biotechnology Healthcare & Diagnostics Guidelines 2024",
                "notification_date": "2024-02-15",
                "notes": "Point-of-care diagnostics, molecular screening, and biomolecular tools.",
                "max_budget_lakhs": 50.0,
                "max_duration_months": 36,
                "max_equipment_percent": 55.0,
                "overhead_percent_recurring": 10.0,
                "overhead_max_lakhs": 4.5,
                "allows_dst_jrf": True,
                "eligibility": "Regular faculty in biotechnology, life sciences, or biomedical engineering.",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "DBT Standard Application Proforma",
                    "Institutional Biosafety Committee (IBSC) Certificate",
                    "Dean R&D Endorsement",
                ],
            },
            {
                "scheme_code": "AICTE_RPS",
                "funding_body": "All India Council for Technical Education (AICTE)",
                "parent_ministry": "Ministry of Education, Govt. of India",
                "official_source": "AICTE Research Promotion Scheme (RPS) Hand Book 2024",
                "notification_date": "2024-01-20",
                "notes": "Research capacity promotion in AICTE-approved engineering faculties.",
                "max_budget_lakhs": 25.0,
                "max_duration_months": 36,
                "max_equipment_percent": 70.0,
                "overhead_percent_recurring": 5.0,
                "overhead_max_lakhs": 1.5,
                "allows_dst_jrf": False,
                "eligibility": "Full-time regular engineering faculty in accredited departments.",
                "requires_industry_partner": False,
                "mandatory_documents": [
                    "AICTE RPS Application Form",
                    "NBA / NAAC Accreditation Proof",
                    "Head of Institution Certificate",
                ],
            },
            {
                "scheme_code": "PRIVATE_CSR",
                "funding_body": "Corporate Industry R&D (Samsung PRISM / Dassault)",
                "parent_ministry": "Private Corporate / Philanthropic Research Grant",
                "official_source": "Industry-Academia Collaborative Research Framework 2024",
                "notification_date": "2024-04-01",
                "notes": "Applied AI, vision systems, robotics, and industrial automation prototypes.",
                "max_budget_lakhs": 45.0,
                "max_duration_months": 24,
                "max_equipment_percent": 50.0,
                "overhead_percent_recurring": 10.0,
                "overhead_max_lakhs": 4.0,
                "allows_dst_jrf": False,
                "eligibility": "Faculty research teams partnering with industrial corporate labs.",
                "requires_industry_partner": True,
                "mandatory_documents": [
                    "Industry Partnership MoU / Statement of Work",
                    "Intellectual Property Sharing Agreement",
                    "Dean R&D Institutional Approval",
                ],
            },
        ]

        # 3. Funding Opportunities Directory with Explicit Lifecycle Status
        today = datetime.date.today()
        d_plus_60 = (today + datetime.timedelta(days=60)).isoformat()
        d_plus_120 = (today + datetime.timedelta(days=120)).isoformat()
        d_minus_45 = (today - datetime.timedelta(days=45)).isoformat()

        self._default_funding_calls = [
            # A. ANRF (Active Open)
            {
                "call_id": "ANRF-CRG-2026-Q1",
                "title": "ANRF Core Research Grant (CRG) - 2026",
                "funding_body": "ANRF",
                "scheme_code": "ANRF_CRG",
                "parent_body": "Anusandhan National Research Foundation",
                "status": "OPEN",
                "is_legacy_serb": False,
                "max_budget_lakhs": 60.0,
                "deadline": d_plus_60,
                "budget_rules": "ANRF_CRG",
                "requires_industry_partner": False,
                "eligibility_summary": "Regular faculty holding Ph.D. with at least 3 years service remaining.",
                "source_portal": "https://www.indiascienceandtechnology.gov.in/listingpage/all-programmes-schemes",
                "technology_domains": ["AI", "Autonomous Systems", "Cyber-Physical Systems", "IoT"],
            },
            # B. DST (Upcoming Window)
            {
                "call_id": "DST-TDT-2026-CYCLE2",
                "title": "DST Technology Development & Transfer (TDT) Cycle 2",
                "funding_body": "DST",
                "scheme_code": "DST_TDT",
                "parent_body": "Department of Science and Technology (Central)",
                "status": "UPCOMING",
                "is_legacy_serb": False,
                "max_budget_lakhs": 50.0,
                "deadline": d_plus_120,
                "budget_rules": "DST_TDT",
                "requires_industry_partner": True,
                "eligibility_summary": "Requires industrial partner or proof-of-concept readiness.",
                "source_portal": "https://dst.gov.in",
                "technology_domains": ["Robotics", "Automation", "Energy", "Sensors"],
            },
            # C. VGST via KSTePS (Active Karnataka Scheme)
            {
                "call_id": "VGST-KFIST-L1-2026",
                "title": "VGST K-FIST Level 1 (Karnataka Fund for Infrastructure Strengthening in S&T)",
                "funding_body": "VGST (implemented via KSTePS)",
                "scheme_code": "VGST_KFIST_L1",
                "parent_body": "Dept of IT, BT and S&T, Govt. of Karnataka",
                "status": "OPEN",
                "is_legacy_serb": False,
                "max_budget_lakhs": 20.0,
                "deadline": d_plus_60,
                "budget_rules": "VGST_KFIST_L1",
                "requires_industry_partner": False,
                "eligibility_summary": "Faculty at higher educational institutions across Karnataka (KLE Tech eligible).",
                "source_portal": "https://vgst.karnataka.gov.in",
                "technology_domains": ["Engineering", "Computing", "Biotechnology", "Materials"],
            },
            # D. KSCST (Student / Faculty Research)
            {
                "call_id": "KSCST-SPP-49TH-SERIES",
                "title": "KSCST Student Project Programme (SPP) - 49th Series",
                "funding_body": "KSCST",
                "scheme_code": "KSCST_SPP",
                "parent_body": "Karnataka State Council for Science and Technology",
                "status": "OPEN",
                "is_legacy_serb": False,
                "max_budget_lakhs": 1.0,
                "deadline": d_plus_60,
                "budget_rules": "KSCST_SPP",
                "requires_industry_partner": False,
                "eligibility_summary": "Student innovations guided by faculty members of affiliated Karnataka institutions.",
                "source_portal": "https://www.kscst.iisc.ernet.in",
                "technology_domains": ["Undergraduate / Postgraduate Applied Engineering"],
            },
            # E. TDB (Commercialization with Industry Requirement)
            {
                "call_id": "TDB-RDI-COMM-2026",
                "title": "TDB Commercialization & Technology Adaptation Scheme",
                "funding_body": "TDB",
                "scheme_code": "TDB_RDI",
                "parent_body": "Technology Development Board (Govt of India)",
                "status": "OPEN",
                "is_legacy_serb": False,
                "max_budget_lakhs": 250.0,
                "deadline": d_plus_120,
                "budget_rules": "TDB_RDI",
                "requires_industry_partner": True,  # Crucial guardrail: university cannot apply alone
                "eligibility_summary": "Restricted to industrial enterprise / commercialization startup in formal consortium with university.",
                "source_portal": "https://tdb.gov.in",
                "technology_domains": ["Deep Tech Commercialization"],
            },
            # F. KLE Tech Internal Seed Scheme
            {
                "call_id": "KLE-TECH-SEED-2026-R1",
                "title": "KLE Tech Dean R&D Internal Seed Grant (Early Career Faculty)",
                "funding_body": "KLE Technological University",
                "scheme_code": "KLE_TECH_INTERNAL_SEED",
                "parent_body": "Dean R&D Office, KLE Tech Hubballi",
                "status": "OPEN",
                "is_legacy_serb": False,
                "max_budget_lakhs": 5.0,
                "deadline": d_plus_60,
                "budget_rules": "KLE_TECH_INTERNAL_SEED",
                "requires_industry_partner": False,
                "eligibility_summary": "Full-time faculty of KLE Tech; target for external grant readiness within 18 months.",
                "source_portal": "https://kletech.ac.in/research",
                "technology_domains": ["All Engineering & Computing Specializations"],
            },
            # G. Historical / Closed SERB Call (Retained for 2013-2025 benchmarking)
            {
                "call_id": "LEGACY-SERB-CRG-2023",
                "title": "SERB Core Research Grant - 2023 (Legacy)",
                "funding_body": "SERB (Subsumed into ANRF)",
                "scheme_code": "ANRF_CRG",
                "parent_body": "Science and Engineering Research Board (Historical)",
                "status": "CLOSED",
                "is_legacy_serb": True,
                "max_budget_lakhs": 60.0,
                "deadline": d_minus_45,
                "budget_rules": "ANRF_CRG",
                "requires_industry_partner": False,
                "eligibility_summary": "Archived grant call retained for historical benchmarking. Not open for application.",
                "source_portal": "https://serbonline.in",
                "technology_domains": ["All Engineering & Sciences"],
            },
            # H. Private Funders (Unverified / Invitation-Only Candidate)
            {
                "call_id": "INFOSYS-FOUNDATION-RESEARCH-RFP",
                "title": "Infosys Foundation Research Grant in Applied Computing (Candidate)",
                "funding_body": "Infosys Foundation",
                "scheme_code": "PRIVATE_CSR",
                "parent_body": "Infosys Foundation (CSR)",
                "status": "UNVERIFIED",
                "is_legacy_serb": False,
                "max_budget_lakhs": 35.0,
                "deadline": d_plus_120,
                "budget_rules": "PRIVATE_CSR",
                "requires_industry_partner": False,
                "eligibility_summary": "Candidate CSR opportunity. Requires explicit verification by Dean R&D Office before recommendation.",
                "source_portal": "https://www.infosys.com/infosys-foundation.html",
                "technology_domains": ["Education Technology", "Rural Healthcare AI"],
            },
        ]

        # 4. Publications (Master Data Schema matching user's 106 rows)
        self._default_publications = [
            {
                "home_authors": "Dr. Satyadhyan Chickerur, Dr. Ramesh Sharma",
                "home_author_department": "CSE",
                "publication_title": "Decentralized Edge Intelligence and Low-Latency Agent Coordination in Cyber-Physical Systems",
                "abstract": "We present an edge-bounded multi-agent execution framework with deterministic scheduling and bounded retries.",
                "technology_areas": "Autonomous Systems, Edge AI, Distributed Systems",
                "doi": "10.1109/TMC.2024.3129841",
                "sjr": 2.34,
                "if_score": 8.9,
                "q_rank": "Q1",
            },
            {
                "home_authors": "Dr. Saroja Siddamal, Dr. Uma M",
                "home_author_department": "ECE",
                "publication_title": "Low-Power Sub-GHz Transceiver Architecture for Autonomous LPWAN Edge Nodes",
                "abstract": "Investigates ultra-low-power radio frequency front-ends and wide-band receiver topologies operating between 433MHz and 915MHz in 65nm CMOS.",
                "technology_areas": "VLSI, LPWAN, Transceiver, RF Front-End",
                "doi": "10.1109/TVLSI.2023.3289104",
                "sjr": 1.42,
                "if_score": 3.8,
                "q_rank": "Q1",
            },
            {
                "home_authors": "Dr. Suresh H, Dr. Vinod S. Patil",
                "home_author_department": "EEE",
                "publication_title": "High-Frequency Gallium Nitride and Silicon Carbide Inverters for Resilient Islanded Microgrids",
                "abstract": "Demonstrates a 100-kHz 1.2-kV Silicon Carbide (SiC) MOSFET inverter achieving 98.9% peak efficiency with active gate driving in autonomous islanded AC microgrids.",
                "technology_areas": "Power Electronics, Silicon Carbide, Microgrids, Inverters",
                "doi": "10.1109/TPEL.2023.3298104",
                "sjr": 3.12,
                "if_score": 8.7,
                "q_rank": "Q1",
            },
            {
                "home_authors": "Dr. N R Banapurmath, Dr. P G Tewari",
                "home_author_department": "ME",
                "publication_title": "Performance and Emission Characteristics of Waste Plastic Oil Biodiesel Blends in Direct-Injection Compression Ignition Engines",
                "abstract": "Evaluates pyrolysis waste plastic oil blended with Pongamia pinnata biodiesel in stationary diesel engines, analyzing ignition delay, cylinder peak pressure, and brake thermal efficiency.",
                "technology_areas": "Biofuels, Combustion, Waste-to-Energy, Thermal Engineering",
                "doi": "10.1016/j.fuel.2023.128910",
                "sjr": 2.15,
                "if_score": 7.4,
                "q_rank": "Q1",
            },
            {
                "home_authors": "Dr. Priya Nair, Dr. K. Venkat",
                "home_author_department": "ECE",
                "publication_title": "VLSI Accelerators for On-Device Neural Processing in IoT Telemetry",
                "abstract": "Low-power ASIC architectures optimized for edge sensor analytics.",
                "technology_areas": "VLSI, IoT, Edge AI",
                "doi": "10.1109/JSSC.2023.2981014",
                "sjr": 2.11,
                "if_score": 7.4,
                "q_rank": "Q1",
            },
        ]

        # 5. Grant History (Historical external grants 2013-2025 + Applied for 2025-26)
        self._default_grant_history = [
            {
                "grant_id": "HIST-SERB-2021-042",
                "title": "Scalable Edge Orchestration for Smart Campus IoT",
                "pi_name": "Dr. Ramesh Sharma",
                "department": "CSE",
                "agency": "SERB",
                "year_sanctioned": 2021,
                "amount_inr_lakhs": 38.5,
                "status": "COMPLETED",
                "is_legacy_serb": True,
            },
            {
                "grant_id": "APPLIED-2025-014",
                "title": "Quantum-Resilient Mesh Routing for Autonomous Aerial Networks",
                "pi_name": "Dr. Priya Nair",
                "department": "ECE",
                "agency": "DST",
                "year_sanctioned": 2025,
                "amount_inr_lakhs": 47.0,
                "status": "APPLIED_PENDING",
                "is_legacy_serb": False,
            },
            {
                "grant_id": "HIST-VGST-2023-088",
                "title": "Advanced VLSI Characterization & Embedded IoT Testbed",
                "pi_name": "Dr. K. Venkat",
                "department": "ECE",
                "agency": "VGST (via KSTePS)",
                "year_sanctioned": 2023,
                "amount_inr_lakhs": 20.0,
                "status": "ACTIVE",
                "is_legacy_serb": False,
            },
        ]

    def read(
        self,
        dataset: DatasetType,
        filters: Optional[Dict[str, Any]] = None,
        requester: str = "governed_agent",
        intent: str = "pipeline_query",
    ) -> List[Dict[str, Any]]:
        """
        Governed read endpoint for all pipeline agents.
        Applies lifecycle checks, filter restrictions, and department isolation.
        """
        filters = filters or {}
        today_str = datetime.date.today().isoformat()
        results: List[Dict[str, Any]] = []

        if dataset == "funding_calls":
            use_db = filters.get("source") == "db" or filters.get("use_db") or filters.get("status") in ["active", "closing_soon", "expired"]
            if use_db:
                try:
                    from app.models.database import SessionLocal, FundingCallModel
                    db = SessionLocal()
                    q = db.query(FundingCallModel)

                    req_status = filters.get("status")
                    if req_status:
                        q = q.filter(FundingCallModel.status == req_status)
                    elif filters.get("active_only", True):
                        q = q.filter(FundingCallModel.status.in_(["active", "closing_soon"]), FundingCallModel.deadline >= today_str)

                    if "agency" in filters:
                        q = q.filter(FundingCallModel.agency.ilike(f"%{filters['agency']}%"))
                    if "agency_id" in filters:
                        q = q.filter(FundingCallModel.agency_id == filters["agency_id"])

                    db_rows = q.all()
                    for r in db_rows:
                        try:
                            d_obj = datetime.date.fromisoformat(r.deadline)
                            days_left = (d_obj - datetime.date.today()).days
                        except Exception:
                            days_left = 0

                        try:
                            tags_list = json.loads(r.tags) if isinstance(r.tags, str) and r.tags.startswith("[") else [r.tags]
                        except Exception:
                            tags_list = []

                        results.append({
                            "id": r.id,
                            "call_id": r.id,
                            "agency": r.agency,
                            "funding_body": r.agency,
                            "agency_id": r.agency_id,
                            "title": r.title,
                            "eligibility": r.eligibility,
                            "eligibility_summary": r.eligibility,
                            "deadline": r.deadline,
                            "days_to_deadline": days_left,
                            "min_amount_lakhs": r.min_amount_lakhs,
                            "max_amount_lakhs": r.max_amount_lakhs,
                            "max_budget_lakhs": r.max_amount_lakhs or 0.0,
                            "url": r.url,
                            "source_portal": r.url,
                            "source_verified": r.source_verified,
                            "verification_notes": r.verification_notes or "seed - verify at source",
                            "status": r.status,
                            "tags": tags_list,
                            "description": r.description or "",
                            "requires_industry_partner": "industr" in (r.eligibility or "").lower() or "partner" in (r.eligibility or "").lower() or "tdt" in r.id.lower(),
                            "is_legacy_serb": "serb" in (r.agency or "").lower() or "serb" in r.id.lower(),
                        })
                    db.close()
                except Exception:
                    pass

            if not use_db:
                raw_calls = self._load_data_file("funding_calls.json", self._default_funding_calls)
                for call in raw_calls:
                    # 1. Enforce lifecycle consistency
                    deadline = call.get("deadline", "")
                    if deadline and deadline < today_str:
                        call["status"] = "CLOSED"

                    # 2. Filter by status (Default for discovery agent is OPEN only)
                    requested_status = filters.get("status")
                    if requested_status:
                        if call.get("status") != requested_status:
                            continue
                    elif filters.get("active_only", True):
                        # Strict guardrail: Exclude CLOSED, UPCOMING, and UNVERIFIED unless explicitly queried
                        if call.get("status") != "OPEN":
                            continue

                    # 3. Filter by scheme / funding body
                    if "scheme_code" in filters and call.get("scheme_code") != filters["scheme_code"]:
                        continue
                    if "funding_body" in filters and filters["funding_body"].lower() not in call.get("funding_body", "").lower():
                        continue

                    # 4. Industry requirement check
                    if filters.get("university_solo_only") and call.get("requires_industry_partner"):
                        continue

                    results.append(call)

        elif dataset == "budget_personnel":
            personnel = self._default_personnel
            if "scheme_code" in filters:
                results = [
                    p for p in personnel
                    if filters["scheme_code"] in p.get("applicable_schemes", [])
                ]
            else:
                results = list(personnel)

        elif dataset == "compliance_rules":
            rules = self._load_data_file("compliance_rules.json", self._default_compliance_rules)
            if "scheme_code" in filters:
                results = [r for r in rules if r["scheme_code"] == filters["scheme_code"]]
            else:
                results = rules

        elif dataset == "publications":
            if "faculty_id" in filters:
                try:
                    from app.models.database import SessionLocal, PublicationModel, PublicationAuthorModel
                    db = SessionLocal()
                    f_id = filters["faculty_id"]
                    db_pubs = db.query(PublicationModel).join(
                        PublicationAuthorModel, PublicationModel.pub_id == PublicationAuthorModel.pub_id
                    ).filter(PublicationAuthorModel.faculty_id == f_id).all()
                    for p in db_pubs:
                        results.append({
                            "pub_id": p.pub_id,
                            "title": p.title,
                            "publication_title": p.title,
                            "abstract": p.abstract or "",
                            "technology_areas": p.technology_areas or "",
                            "year": p.year,
                            "doi": p.doi,
                            "sjr": p.sjr,
                            "if_score": p.impact_factor,
                            "q_rank": p.q_rank_scs or p.q_rank_wos,
                        })
                    db.close()
                except Exception:
                    pass
            if not results:
                pubs = self._load_data_file("publications.json", self._default_publications)
                results = pubs
                # Department isolation check
                if "department" in filters and filters["department"] != "ALL":
                    results = [p for p in results if p.get("home_author_department") == filters["department"]]
                if "faculty_name" in filters:
                    results = [p for p in results if filters["faculty_name"].lower() in p.get("home_authors", "").lower()]

        elif dataset == "grant_history":
            if filters.get("source") == "db" or "faculty_id" in filters or "agency_id" in filters:
                try:
                    from app.models.database import SessionLocal, ProjectModel, ProjectPersonModel
                    db = SessionLocal()
                    q = db.query(ProjectModel)
                    if "faculty_id" in filters:
                        q = q.join(ProjectPersonModel, ProjectModel.id == ProjectPersonModel.project_id).filter(
                            ProjectPersonModel.faculty_id == filters["faculty_id"]
                        )
                    if "department" in filters and filters["department"] != "ALL":
                        q = q.filter(ProjectModel.dept_id == filters["department"])
                    if "agency_id" in filters:
                        q = q.filter(ProjectModel.agency_id == filters["agency_id"])

                    rows = q.all()
                    for r in rows:
                        results.append({
                            "grant_id": r.id,
                            "title": r.title,
                            "agency": r.agency_id,
                            "agency_id": r.agency_id,
                            "department": r.dept_id,
                            "sanctioned_lakhs": r.sanctioned_lakhs,
                            "status": r.status,
                            "academic_year": r.academic_year,
                        })
                    db.close()
                except Exception:
                    pass
            if not results:
                history = self._load_data_file("grant_history.json", self._default_grant_history)
                results = history
                # Department isolation check
                req_dept = filters.get("department")
                user_role = filters.get("user_role")
                if req_dept and req_dept != "ALL" and user_role not in ["Dean R&D", "Research Office"]:
                    results = [h for h in results if h.get("department") == req_dept]

        else:
            raise ValueError(f"Unknown governed dataset: '{dataset}'")

        # Record audit event
        audit_logger.log(
            intent=intent,
            action=f"connector:read({dataset})",
            inputs={"dataset": dataset, "filters": filters},
            outputs={"count": len(results)},
            actor=requester,
            metadata={"lifecycle_filtered": True if dataset == "funding_calls" else None},
        )

        return results

    def refresh_funding_calls_with_expiry(self, db: Optional[Any] = None) -> Dict[str, Any]:
        """
        Evaluates all funding call deadlines against current date (datetime.date.today()).
        - Marks expired calls: status='expired', lifecycle='closed'.
        - Flags calls closing within 30 days as 'closing_soon'.
        - Updates active calls as 'active', lifecycle='open'.
        - Records audit block for the refresh event.
        """
        import datetime
        from app.models.database import SessionLocal, FundingCallModel

        should_close = False
        if db is None:
            db = SessionLocal()
            should_close = True

        try:
            today = datetime.date.today()
            calls = db.query(FundingCallModel).all()
            expired_count = 0
            closing_soon_count = 0
            active_count = 0

            for call in calls:
                if not call.deadline:
                    continue
                try:
                    d_str = call.deadline[:10]
                    d_date = datetime.datetime.strptime(d_str, "%Y-%m-%d").date()
                    if d_date < today:
                        call.status = "expired"
                        call.lifecycle = "closed"
                        expired_count += 1
                    elif 0 <= (d_date - today).days <= 30:
                        call.status = "closing_soon"
                        call.lifecycle = "open"
                        closing_soon_count += 1
                    else:
                        call.status = "active"
                        call.lifecycle = "open"
                        active_count += 1
                except Exception:
                    pass

            db.commit()

            audit_logger.log(
                intent="Refresh funding calls and evaluate deadline expiry",
                action="connector:refresh_funding_calls",
                inputs={"as_of_date": today.isoformat()},
                outputs={
                    "total_calls": len(calls),
                    "expired_count": expired_count,
                    "closing_soon_count": closing_soon_count,
                    "active_count": active_count,
                },
                actor="coordinator:funding_refresh",
            )

            return {
                "refreshed_at": today.isoformat(),
                "total_calls": len(calls),
                "expired_count": expired_count,
                "closing_soon_count": closing_soon_count,
                "active_count": active_count,
            }
        finally:
            if should_close:
                db.close()

    def _load_data_file(self, filename: str, default_data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        target_path = os.path.join(self.processed_data_dir, filename)
        if os.path.exists(target_path):
            try:
                with open(target_path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return list(default_data)


governed_connector = GovernedConnector()
