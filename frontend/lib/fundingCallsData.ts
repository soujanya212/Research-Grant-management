export interface FundingCallItem {
  id: string;
  agency: string;
  agency_id?: string;
  title: string;
  eligibility: string;
  deadline: string; // YYYY-MM-DD
  min_amount_lakhs?: number;
  max_amount_lakhs?: number;
  url: string;
  status: "active" | "closing_soon" | "expired";
  tags: string[];
  description?: string;
}

export const ALL_VERIFIED_FUNDING_CALLS: FundingCallItem[] = [
  {
    "id": "DST-COVID-2021-EXP",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Rapid Response Call for Respiratory & Diagnostic Devices [EXPIRED]",
    "eligibility": "Special emergency call for respiratory support, PPE development, and disinfection robots.",
    "deadline": "2021-08-30",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 35.0,
    "url": "https://dst.gov.in/expired/rapid-covid-devices",
    "status": "expired",
    "tags": [
      "covid-19",
      "diagnostics",
      "expired",
      "emergency"
    ],
    "description": "Emergency pandemic response grant cycle completed in 2021. Not active."
  },
  {
    "id": "ICMR-RESP-2023-EXP",
    "agency": "Indian Council of Medical Research (ICMR)",
    "agency_id": "ICMR",
    "title": "ICMR Airborne Pathogen Aerosol Dynamics Special Call [EXPIRED]",
    "eligibility": "Mechanical ventilation and aerosol fluid dynamics researchers.",
    "deadline": "2023-10-31",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 35.0,
    "url": "https://main.icmr.nic.in/content/expired-airborne-call",
    "status": "expired",
    "tags": [
      "respiratory",
      "pathogens",
      "expired",
      "ventilation"
    ],
    "description": "Past specialized grant on hospital HVAC viral aerosol dispersal, expired in 2023."
  },
  {
    "id": "AICTE-MARGDARSHAN-2023-EXP",
    "agency": "All India Council for Technical Education (AICTE)",
    "agency_id": "AICTE",
    "title": "AICTE Margdarshan Institutional Mentorship Scheme [EXPIRED]",
    "eligibility": "Mentor institutions conducting NBA accreditation guidance for mentee colleges.",
    "deadline": "2023-11-15",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 30.0,
    "url": "https://www.aicte-india.org/schemes/margdarshan-archive",
    "status": "expired",
    "tags": [
      "mentorship",
      "nba accreditation",
      "expired",
      "quality improvement"
    ],
    "description": "Past institutional mentoring program closed in late 2023."
  },
  {
    "id": "SERB-EMR-2023-LEGACY",
    "agency": "Science and Engineering Research Board (SERB - Legacy)",
    "agency_id": "SERB_ANRF",
    "title": "SERB Extra Mural Research (EMR) - Special Call 2023 [ARCHIVED]",
    "eligibility": "Historical SERB scheme now superseded by ANRF Core Research Grant under the ANRF Act 2023.",
    "deadline": "2023-12-31",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 45.0,
    "url": "https://www.serbonline.in/SERB/emr_legacy_archive",
    "status": "expired",
    "tags": [
      "legacy serb",
      "extra mural",
      "historical",
      "closed"
    ],
    "description": "Archived grant scheme for reference and project audit tracking. Closed to new applications."
  },
  {
    "id": "AICTE-ATAL-2026",
    "agency": "All India Council for Technical Education (AICTE)",
    "agency_id": "AICTE",
    "title": "AICTE ATAL Faculty Development Research Scheme in Emerging Areas",
    "eligibility": "Faculty coordinators with expertise in AI, ML, IoT, Cyber Security, or Green Technology.",
    "deadline": "2026-11-01",
    "min_amount_lakhs": 5.0,
    "max_amount_lakhs": 15.0,
    "url": "https://www.aicte-india.org/atal",
    "status": "closing_soon",
    "tags": [
      "faculty training",
      "emerging technologies",
      "pedagogy",
      "artificial intelligence",
      "data science"
    ],
    "description": "Conducts intensive continuous learning programs for engineering educators in industry-aligned emerging domains."
  },
  {
    "id": "DST-STUTI-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Synergistic Training Program Utilizing Scientific Infrastructure (STUTI)",
    "eligibility": "Academic institutions hosting DST-supported instrumentation centers (FIST, PURSE, SAIF).",
    "deadline": "2026-11-02",
    "min_amount_lakhs": 10.0,
    "max_amount_lakhs": 25.0,
    "url": "https://dst.gov.in/stuti-call-capacity-building",
    "status": "closing_soon",
    "tags": [
      "capacity building",
      "hands-on training",
      "workshops",
      "infrastructure",
      "spectroscopy"
    ],
    "description": "Capacity-building workshops imparting hands-on training to scholars on sophisticated R&D analytical instruments."
  },
  {
    "id": "DBT-BISEP-2026",
    "agency": "Department of Biotechnology (DBT)",
    "agency_id": "OTHERS",
    "title": "DBT Biotechnology Finishing School & Skill Consortium (BiSEP)",
    "eligibility": "Recognized state university biotech departments with industry placement records.",
    "deadline": "2026-11-03",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 35.0,
    "url": "https://dbtindia.gov.in/bisep-consortium-call",
    "status": "closing_soon",
    "tags": [
      "biotech training",
      "skill development",
      "industry readiness",
      "bioprocessing",
      "fermentation"
    ],
    "description": "Bridges academia-industry gap in downstream bioprocessing, fermentation engineering, and regulatory affairs."
  },
  {
    "id": "DST-AMT-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Advanced Manufacturing Technologies (AMT) Programme",
    "eligibility": "Faculty in Mechanical, Automation, Mechatronics, and Metallurgy departments.",
    "deadline": "2026-11-05",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 55.0,
    "url": "https://dst.gov.in/advanced-manufacturing-technologies",
    "status": "closing_soon",
    "tags": [
      "additive manufacturing",
      "robotics",
      "automation",
      "industry 4.0",
      "precision engineering"
    ],
    "description": "Funding for digital manufacturing, 3D printing of aerospace alloys, and smart robotic manufacturing cells."
  },
  {
    "id": "MEITY-CYBER-2026",
    "agency": "Ministry of Electronics and Information Technology (MeitY)",
    "agency_id": "MEITY",
    "title": "MeitY Cyber Security R&D - Blockchain & Threat Intelligence",
    "eligibility": "Faculty in Information Security, Cryptography, Computer Networks, and Cloud Infrastructure.",
    "deadline": "2026-11-06",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 60.0,
    "url": "https://meity.gov.in/cyber-security-rnd",
    "status": "closing_soon",
    "tags": [
      "cybersecurity",
      "blockchain",
      "network security",
      "intrusion detection",
      "sdn",
      "ddos"
    ],
    "description": "Next-generation intrusion detection systems, software-defined network (SDN) defense against multi-vector DDoS attacks, and zero-trust crypto."
  },
  {
    "id": "SAMSUNG-PRISM-2026",
    "agency": "Samsung R&D Institute India - Bangalore (Samsung SRIB)",
    "agency_id": "SAMSUNG_SRIB",
    "title": "Samsung PRISM Faculty Collaborative Research Award",
    "eligibility": "Faculty in Computer Science, AI, and Electronics with active student research labs in partnered universities.",
    "deadline": "2026-11-21",
    "min_amount_lakhs": 8.0,
    "max_amount_lakhs": 20.0,
    "url": "https://www.samsungprism.com",
    "status": "active",
    "tags": [
      "industry",
      "samsung srib",
      "artificial intelligence",
      "vision",
      "mobile computing",
      "on-device ai"
    ],
    "description": "Collaborative university worklets focused on on-device machine learning, computational photography, and next-gen mobile system intelligence."
  },
  {
    "id": "VGST-RGSF-2026",
    "agency": "Vision Group on Science and Technology (VGST - Karnataka)",
    "agency_id": "VGST",
    "title": "VGST Research Grants for Scientists / Faculty (RGS/F)",
    "eligibility": "Individual regular faculty members in Karnataka higher education institutions.",
    "deadline": "2026-11-23",
    "min_amount_lakhs": 3.0,
    "max_amount_lakhs": 5.0,
    "url": "https://vgst.karnataka.gov.in/rgsf-call",
    "status": "active",
    "tags": [
      "karnataka",
      "vgst",
      "individual faculty",
      "seed grant",
      "ksteps",
      "innovation"
    ],
    "description": "Discretionary research grants enabling individual faculty to explore novel scientific hypotheses and publish high-impact results."
  },
  {
    "id": "ANRF-SRG-2026",
    "agency": "Anusandhan National Research Foundation (ANRF)",
    "agency_id": "SERB_ANRF",
    "title": "ANRF Start-up Research Grant (SRG) for Early Career Faculty",
    "eligibility": "Young researchers within 2 years of regular faculty appointment with Ph.D. degree.",
    "deadline": "2026-11-25",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 30.0,
    "url": "https://www.anrfonline.in/ANRF/srg_guidelines",
    "status": "active",
    "tags": [
      "early career",
      "young faculty",
      "seed grant",
      "all engineering"
    ],
    "description": "Jump-starts research careers of young faculty members by providing rapid seed capital for experimental investigations."
  },
  {
    "id": "VGST-KFIST-L1-2026",
    "agency": "Vision Group on Science and Technology (VGST - Karnataka)",
    "agency_id": "VGST",
    "title": "VGST Karnataka Fund for Infrastructure in Science & Technology (KFIST) Level 1",
    "eligibility": "Faculty in recognized Karnataka engineering and science colleges (e.g. KLE Tech) with basic equipment requirements.",
    "deadline": "2026-11-27",
    "min_amount_lakhs": 10.0,
    "max_amount_lakhs": 20.0,
    "url": "https://vgst.karnataka.gov.in/kfist-level-1-guidelines",
    "status": "active",
    "tags": [
      "karnataka",
      "vgst",
      "infrastructure",
      "engineering colleges",
      "ksteps",
      "lab upgrade"
    ],
    "description": "Grant for establishing modern laboratory facilities and acquiring specialized instruments in Karnataka state institutions."
  },
  {
    "id": "VGST-SMYSR-2026",
    "agency": "Vision Group on Science and Technology (VGST - Karnataka)",
    "agency_id": "VGST",
    "title": "VGST Seed Money to Young Scientists for Research (SMYSR)",
    "eligibility": "Karnataka faculty under 40 years of age who have completed their Ph.D. within the last 5 years.",
    "deadline": "2026-11-29",
    "min_amount_lakhs": 3.0,
    "max_amount_lakhs": 5.0,
    "url": "https://vgst.karnataka.gov.in/smysr-call",
    "status": "active",
    "tags": [
      "karnataka",
      "young faculty",
      "phd",
      "seed money",
      "ksteps",
      "early career"
    ],
    "description": "Financial impetus to young promising Karnataka scientists at early stages of their academic careers."
  },
  {
    "id": "ANRF-SURE-2026",
    "agency": "Anusandhan National Research Foundation (ANRF)",
    "agency_id": "SERB_ANRF",
    "title": "ANRF State University Research Excellence (SURE) Scheme",
    "eligibility": "Faculty in state public and private universities with research infrastructure needs (priority for tier-2/3 institutions).",
    "deadline": "2026-11-30",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 30.0,
    "url": "https://www.anrfonline.in/ANRF/sure_scheme",
    "status": "active",
    "tags": [
      "state university",
      "engineering",
      "capacity building",
      "young investigators"
    ],
    "description": "Targeted funding to foster research ecosystem and modernize laboratory capabilities in state university engineering departments."
  },
  {
    "id": "MEITY-IT-RD-2026",
    "agency": "Ministry of Electronics and Information Technology (MeitY)",
    "agency_id": "MEITY",
    "title": "MeitY R&D in Information Technology - AI, NLP and Language Tech",
    "eligibility": "University faculty in Computer Science, AI, Computational Linguistics, and Data Science.",
    "deadline": "2026-12-01",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 70.0,
    "url": "https://meity.gov.in/content/research-development-information-technology",
    "status": "active",
    "tags": [
      "nlp",
      "indic language",
      "machine learning",
      "computer vision",
      "artificial intelligence",
      "deep learning"
    ],
    "description": "Large-scale AI models for regional Indian languages (Bhashini ecosystem), speech-to-speech translation, and multimodal computer vision."
  },
  {
    "id": "DST-DDP-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Device Development Programme (DDP) for Biomedical Instruments",
    "eligibility": "Multidisciplinary academic groups in electronics, biomedical engineering, and clinical healthcare.",
    "deadline": "2026-12-03",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 45.0,
    "url": "https://dst.gov.in/device-development-programme-ddp",
    "status": "active",
    "tags": [
      "biomedical devices",
      "instrumentation",
      "sensors",
      "point-of-care",
      "healthcare electronics"
    ],
    "description": "Fosters indigenous hardware development of diagnostic instruments, lab-on-a-chip, and patient monitoring systems."
  },
  {
    "id": "DST-NM-ICPS-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST National Mission on Interdisciplinary Cyber-Physical Systems (NM-ICPS)",
    "eligibility": "Engineering faculty with research focus on CPS, AI, IoT, robotics, or autonomous cyber systems.",
    "deadline": "2026-12-05",
    "min_amount_lakhs": 30.0,
    "max_amount_lakhs": 80.0,
    "url": "https://dst.gov.in/nm-icps-call-proposals",
    "status": "active",
    "tags": [
      "cyber-physical systems",
      "iot",
      "artificial intelligence",
      "sensors",
      "embedded",
      "sdn"
    ],
    "description": "National mission mission-mode projects addressing smart mobility, cyber security, industrial IoT, and digital infrastructure."
  },
  {
    "id": "TATA-TRUSTS-2026",
    "agency": "Tata Trusts",
    "agency_id": "OTHERS",
    "title": "Tata Trusts Higher Education & Biomedical Innovation Grant",
    "eligibility": "Faculty in medical instrumentation, nutrition science, public health, and affordable biomedical devices.",
    "deadline": "2026-12-05",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 50.0,
    "url": "https://www.tatatrusts.org/our-work/education",
    "status": "active",
    "tags": [
      "csr",
      "healthcare",
      "assistive devices",
      "social impact",
      "biomedical"
    ],
    "description": "Empowers research institutions developing frugal biomedical innovations that directly serve underprivileged communities."
  },
  {
    "id": "AICTE-MODROBS-2026",
    "agency": "All India Council for Technical Education (AICTE)",
    "agency_id": "AICTE",
    "title": "AICTE Modernization and Removal of Obsolescence (MODROBS)",
    "eligibility": "Department heads and faculty in NBA-accredited technical departments seeking lab upgrades.",
    "deadline": "2026-12-07",
    "min_amount_lakhs": 10.0,
    "max_amount_lakhs": 20.0,
    "url": "https://www.aicte-india.org/schemes/institutional-development-schemes/modrobs",
    "status": "active",
    "tags": [
      "lab infrastructure",
      "equipment modernization",
      "accreditation",
      "ug-pg lab",
      "hardware"
    ],
    "description": "Equips engineering laboratories with modern experimental setups and computational facilities to meet NBA benchmarks."
  },
  {
    "id": "ICMR-AMR-2026",
    "agency": "Indian Council of Medical Research (ICMR)",
    "agency_id": "ICMR",
    "title": "ICMR Antimicrobial Resistance (AMR) Diagnostic Technologies",
    "eligibility": "Biotechnology and Electronics faculty developing microfluidic or electrochemical biosensors.",
    "deadline": "2026-12-09",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 45.0,
    "url": "https://main.icmr.nic.in/content/amr-innovation-call",
    "status": "active",
    "tags": [
      "amr",
      "pathogen detection",
      "biosensors",
      "point of care",
      "microfluidics"
    ],
    "description": "Rapid phenotypic and molecular identification devices for multi-drug resistant superbugs in hospital settings."
  },
  {
    "id": "VGST-KFIST-L2-2026",
    "agency": "Vision Group on Science and Technology (VGST - Karnataka)",
    "agency_id": "VGST",
    "title": "VGST Karnataka Fund for Infrastructure in Science & Technology (KFIST) Level 2",
    "eligibility": "Karnataka postgraduate departments and university centers with strong prior publication and patent records.",
    "deadline": "2026-12-09",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 40.0,
    "url": "https://vgst.karnataka.gov.in/kfist-level-2-guidelines",
    "status": "active",
    "tags": [
      "karnataka",
      "vgst",
      "advanced infrastructure",
      "research lab",
      "ksteps",
      "postgraduate"
    ],
    "description": "High-tier institutional grant for setting up advanced computational and experimental research hubs across Karnataka."
  },
  {
    "id": "ANRF-CRG-2026-ENG",
    "agency": "Anusandhan National Research Foundation (ANRF)",
    "agency_id": "SERB_ANRF",
    "title": "ANRF Core Research Grant (CRG) - Engineering Sciences",
    "eligibility": "Regular faculty holding Ph.D. with minimum 3 years service remaining in recognized Indian universities (e.g. KLE Tech).",
    "deadline": "2026-12-10",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 65.0,
    "url": "https://www.anrfonline.in/ANRF/crg_guidelines",
    "status": "active",
    "tags": [
      "engineering",
      "artificial intelligence",
      "iot",
      "robotics",
      "materials",
      "signal processing"
    ],
    "description": "Individual and collaborative research projects in core engineering domains to generate fundamental intellectual property and societal solutions."
  },
  {
    "id": "DASSAULT-STEM-2026",
    "agency": "La Fondation Dassault Systemes",
    "agency_id": "DASSAULT",
    "title": "La Fondation Dassault Systemes Research Initiative in STEM & Simulation",
    "eligibility": "Faculty in Aerospace, Mechanical, Robotics, and Civil engineering using 3D simulation tools.",
    "deadline": "2026-12-10",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 30.0,
    "url": "https://lafondation.3ds.com/india-initiatives",
    "status": "active",
    "tags": [
      "csr",
      "simulation",
      "aerospace",
      "mechanical",
      "3d design",
      "robotics",
      "dassault"
    ],
    "description": "Promotes hands-on 3D digital simulation, additive manufacturing prototypes, and next-gen engineering education."
  },
  {
    "id": "MEITY-IOT-AGRI-2026",
    "agency": "Ministry of Electronics and Information Technology (MeitY)",
    "agency_id": "MEITY",
    "title": "MeitY IoT Applications for Smart Agriculture and Cold-Chain Logistics",
    "eligibility": "Engineering faculty with IoT sensor prototyping, LoRaWAN, and cloud telemetry expertise.",
    "deadline": "2026-12-11",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 45.0,
    "url": "https://meity.gov.in/iot-schemes-smart-agriculture",
    "status": "active",
    "tags": [
      "iot",
      "smart agriculture",
      "sensors",
      "edge computing",
      "wireless",
      "lorawan"
    ],
    "description": "Deploys rugged low-power soil and moisture telemetry probes, temperature monitors, and automated farm irrigation controllers."
  },
  {
    "id": "DBT-HEALTH-2026",
    "agency": "Department of Biotechnology (DBT)",
    "agency_id": "OTHERS",
    "title": "DBT Healthcare Biotechnology & AI-Driven Diagnostics Call",
    "eligibility": "Faculty in Biotechnology, Biomedical, Bioinformatics, and Computer Science collaborating on health solutions.",
    "deadline": "2026-12-13",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 50.0,
    "url": "https://dbtindia.gov.in/whats-new/call-for-proposals/healthcare-ai",
    "status": "active",
    "tags": [
      "biotechnology",
      "diagnostics",
      "ai in healthcare",
      "bioinformatics",
      "genomics",
      "machine learning"
    ],
    "description": "Funds artificial intelligence applications in clinical diagnostics, cancer pathology image analysis, and targeted therapeutics."
  },
  {
    "id": "DST-TDT-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Technology Development Transfer (TDT) Scheme",
    "eligibility": "Faculty with proof-of-concept / TRL-4 prototype readiness. Mandatory industrial co-applicant required.",
    "deadline": "2026-12-15",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 50.0,
    "url": "https://dst.gov.in/technology-development-transfer-tdt",
    "status": "active",
    "tags": [
      "technology transfer",
      "applied research",
      "industry collaboration",
      "trl-5",
      "prototyping"
    ],
    "description": "Accelerates commercialization of lab-scale engineering prototypes into viable industry-grade solutions with commercial partners."
  },
  {
    "id": "AICTE-RPS-2026",
    "agency": "All India Council for Technical Education (AICTE)",
    "agency_id": "AICTE",
    "title": "AICTE Research Promotion Scheme (RPS) for Technical Faculty",
    "eligibility": "Full-time regular faculty in AICTE-approved engineering institutions and state technical universities.",
    "deadline": "2026-12-15",
    "min_amount_lakhs": 10.0,
    "max_amount_lakhs": 25.0,
    "url": "https://www.aicte-india.org/schemes/research-innovations-development-schemes/rps",
    "status": "active",
    "tags": [
      "faculty research",
      "technical education",
      "innovation",
      "engineering",
      "applied science"
    ],
    "description": "Promotes research in newly emerging and frontier engineering disciplines with special emphasis on practical applications."
  },
  {
    "id": "ICMR-ADHOC-2026",
    "agency": "Indian Council of Medical Research (ICMR)",
    "agency_id": "ICMR",
    "title": "ICMR Ad-hoc Research Grant for Biomedical Engineering & Implants",
    "eligibility": "University engineering researchers with medical co-investigators or hospital collaboration.",
    "deadline": "2026-12-17",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 40.0,
    "url": "https://main.icmr.nic.in/content/ad-hoc-research-schemes",
    "status": "active",
    "tags": [
      "medical devices",
      "biomedical",
      "assistive tech",
      "clinical trial",
      "prosthetics"
    ],
    "description": "Supports translation of engineering prototypes into clinically validated medical hardware, sensors, and assistive mobility devices."
  },
  {
    "id": "WIPRO-EARTHIAN-2026",
    "agency": "Wipro Foundation",
    "agency_id": "OTHERS",
    "title": "Wipro Earthian Sustainability Research & Environmental Tech Award",
    "eligibility": "Faculty teams researching environmental sustainability, waste-to-energy, water conservation, and green computing.",
    "deadline": "2026-12-19",
    "min_amount_lakhs": 10.0,
    "max_amount_lakhs": 25.0,
    "url": "https://wiprofoundation.org/initiatives/sustainability",
    "status": "active",
    "tags": [
      "csr",
      "sustainability",
      "waste management",
      "water",
      "green energy",
      "environment"
    ],
    "description": "Grants to academic faculty advancing ecological sustainability, environmental footprint reduction, and campus clean technologies."
  },
  {
    "id": "ANRF-CRG-2026-PHY",
    "agency": "Anusandhan National Research Foundation (ANRF)",
    "agency_id": "SERB_ANRF",
    "title": "ANRF Core Research Grant (CRG) - Physical & Mathematical Sciences",
    "eligibility": "Regular university faculty in physics, chemistry, mathematics, and applied computing disciplines.",
    "deadline": "2026-12-20",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 50.0,
    "url": "https://www.anrfonline.in/ANRF/crg_physical",
    "status": "active",
    "tags": [
      "physics",
      "mathematics",
      "quantum",
      "modeling",
      "nanotechnology"
    ],
    "description": "Supports deep fundamental research inquiries in physical, chemical, and computational mathematical domains."
  },
  {
    "id": "DBT-BIODESIGN-2026",
    "agency": "Department of Biotechnology (DBT)",
    "agency_id": "OTHERS",
    "title": "DBT Bio-Design Innovation Research Initiative",
    "eligibility": "Interdisciplinary teams of engineers, biotechnologists, and clinicians developing medical device solutions.",
    "deadline": "2026-12-23",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 40.0,
    "url": "https://dbtindia.gov.in/schemes-programmes/biodesign",
    "status": "active",
    "tags": [
      "biodesign",
      "medical technology",
      "biomaterials",
      "implants",
      "prosthetics"
    ],
    "description": "Supports frugal biomedical innovations, implant designs, and rapid point-of-care infectious disease diagnostics."
  },
  {
    "id": "ANRF-POWER-2026",
    "agency": "Anusandhan National Research Foundation (ANRF)",
    "agency_id": "SERB_ANRF",
    "title": "ANRF Promoting Opportunities for Women in Exploratory Research (POWER)",
    "eligibility": "Women scientists and engineers holding regular faculty positions in Indian academic institutions.",
    "deadline": "2026-12-25",
    "min_amount_lakhs": 25.0,
    "max_amount_lakhs": 60.0,
    "url": "https://www.anrfonline.in/ANRF/power_grants",
    "status": "active",
    "tags": [
      "women scientists",
      "gender diversity",
      "engineering",
      "biotech",
      "computing"
    ],
    "description": "Empowers women researchers in STEM through structured funding, fellowships, and lab equipment support."
  },
  {
    "id": "DBT-AGRI-2026",
    "agency": "Department of Biotechnology (DBT)",
    "agency_id": "OTHERS",
    "title": "DBT Agricultural Biotechnology & Climate-Resilient Bio-inputs",
    "eligibility": "Faculty working in agro-biotech, microbial inoculants, plant genomics, and drone-based precision farming.",
    "deadline": "2026-12-27",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 45.0,
    "url": "https://dbtindia.gov.in/schemes-programmes/agriculture-biotech",
    "status": "active",
    "tags": [
      "agriculture",
      "bio-fertilizers",
      "crop resilience",
      "biotechnology",
      "precision farming"
    ],
    "description": "Develops microbial bio-fertilizers, drought-tolerant crop traits, and smart agricultural biotechnology solutions."
  },
  {
    "id": "DST-CERI-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Clean Energy Research Initiative (CERI) - EV & Grid Integration",
    "eligibility": "Faculty in Electrical, Mechanical, and Chemical engineering departments.",
    "deadline": "2026-12-30",
    "min_amount_lakhs": 30.0,
    "max_amount_lakhs": 65.0,
    "url": "https://dst.gov.in/clean-energy-research-initiative-ceri",
    "status": "active",
    "tags": [
      "clean energy",
      "ev",
      "smart grid",
      "power electronics",
      "battery storage",
      "renewable"
    ],
    "description": "R&D for electric vehicle fast-charging, sodium/solid-state battery chemistry, and micro-grid energy management systems."
  },
  {
    "id": "MEITY-C2S-2026",
    "agency": "Ministry of Electronics and Information Technology (MeitY)",
    "agency_id": "MEITY",
    "title": "MeitY Chips to Startup (C2S) Programme for VLSI / Embedded Systems",
    "eligibility": "Academic institutions offering VLSI, Microelectronics, and Embedded Systems degree programmes.",
    "deadline": "2026-12-30",
    "min_amount_lakhs": 30.0,
    "max_amount_lakhs": 80.0,
    "url": "https://www.c2s.gov.in",
    "status": "active",
    "tags": [
      "vlsi",
      "semiconductor",
      "embedded systems",
      "chip design",
      "eda",
      "risc-v",
      "asic"
    ],
    "description": "Develops specialized talent in semiconductor design and fabless chip tape-outs using open RISC-V architectures and commercial EDA tools."
  },
  {
    "id": "INFOSYS-CSR-2026",
    "agency": "Infosys Foundation",
    "agency_id": "OTHERS",
    "title": "Infosys Foundation Research Grant in Computer Science & Social Tech",
    "eligibility": "Autonomous engineering colleges and universities with demonstrated focus on affordable societal technologies.",
    "deadline": "2027-01-02",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 35.0,
    "url": "https://www.infosys.com/infosys-foundation/initiatives/education",
    "status": "active",
    "tags": [
      "csr",
      "computer science",
      "rural technologies",
      "education tech",
      "accessibility",
      "software"
    ],
    "description": "CSR funding for computer science applications enhancing rural accessibility, smart learning tools, and open-source civic tech."
  },
  {
    "id": "DST-WTI-2026",
    "agency": "Department of Science and Technology (DST)",
    "agency_id": "DST",
    "title": "DST Water Technology Initiative (WTI) - Smart Water Networks & Treatment",
    "eligibility": "University engineering faculty in Civil, Environmental, Biotech, or IoT sensing departments.",
    "deadline": "2027-01-04",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 45.0,
    "url": "https://dst.gov.in/water-technology-initiative-wti",
    "status": "active",
    "tags": [
      "water technology",
      "sensors",
      "civil engineering",
      "iot",
      "membrane treatment",
      "purification"
    ],
    "description": "Develops affordable, scalable water desalination, decentralized wastewater recycling, and IoT river monitoring sensors."
  },
  {
    "id": "VGST-CISEE-2026",
    "agency": "Vision Group on Science and Technology (VGST - Karnataka)",
    "agency_id": "VGST",
    "title": "VGST Centers of Innovative Science, Engineering and Education (CISEE)",
    "eligibility": "Established departments proposing dedicated center-of-excellence research and training labs.",
    "deadline": "2027-01-04",
    "min_amount_lakhs": 15.0,
    "max_amount_lakhs": 30.0,
    "url": "https://vgst.karnataka.gov.in/cisee-guidelines",
    "status": "active",
    "tags": [
      "karnataka",
      "vgst",
      "centers of excellence",
      "innovative education",
      "stem"
    ],
    "description": "Funding for specialized interdisciplinary centers fostering teaching, innovation, and cutting-edge laboratory facilities."
  },
  {
    "id": "AICTE-IDEALAB-2026",
    "agency": "All India Council for Technical Education (AICTE)",
    "agency_id": "AICTE",
    "title": "AICTE IDEA Lab (Idea Development, Evaluation & Application) Scheme",
    "eligibility": "Technical institutions with proven track record of student incubation and maker activities.",
    "deadline": "2027-01-09",
    "min_amount_lakhs": 30.0,
    "max_amount_lakhs": 55.0,
    "url": "https://idealab.aicte-india.org",
    "status": "active",
    "tags": [
      "maker lab",
      "stem",
      "prototyping",
      "student innovation",
      "interdisciplinary",
      "hands-on"
    ],
    "description": "Establishes round-the-clock prototyping centers encouraging students and faculty in STEM ideation and patent generation."
  },
  {
    "id": "ICMR-DIGITAL-2026",
    "agency": "Indian Council of Medical Research (ICMR)",
    "agency_id": "ICMR",
    "title": "ICMR Digital Health and Artificial Intelligence in Epidemiology",
    "eligibility": "Faculty in Computer Science, Data Science, and Public Health departments.",
    "deadline": "2027-01-14",
    "min_amount_lakhs": 20.0,
    "max_amount_lakhs": 50.0,
    "url": "https://main.icmr.nic.in/content/digital-health-ai-call",
    "status": "active",
    "tags": [
      "digital health",
      "epidemiology",
      "artificial intelligence",
      "telemedicine",
      "surveillance",
      "big data"
    ],
    "description": "Applies big data analytics, predictive deep learning, and remote mobile telemetry for outbreak forecasting and rural health access."
  },
  {
    "id": "DBT-SYNTHBIO-2026",
    "agency": "Department of Biotechnology (DBT)",
    "agency_id": "OTHERS",
    "title": "DBT Synthetic Biology and Engineered Microbial Systems",
    "eligibility": "Faculty in Biotech, Chemical Engineering, and Systems Biology.",
    "deadline": "2027-01-19",
    "min_amount_lakhs": 30.0,
    "max_amount_lakhs": 60.0,
    "url": "https://dbtindia.gov.in/schemes-programmes/synthetic-biology",
    "status": "active",
    "tags": [
      "synthetic biology",
      "microbial engineering",
      "enzymes",
      "bio-refinery",
      "bio-manufacturing"
    ],
    "description": "Harnesses engineered microbes for green chemical production, enzyme catalysts, and bioplastic syntheses."
  },
  {
    "id": "ANRF-HRHR-2026",
    "agency": "Anusandhan National Research Foundation (ANRF)",
    "agency_id": "SERB_ANRF",
    "title": "ANRF High-Risk High-Reward Research (HRHR) Scheme",
    "eligibility": "Tenured faculty proposing radically disruptive hypotheses without standard incremental preliminary data.",
    "deadline": "2027-01-24",
    "min_amount_lakhs": 50.0,
    "max_amount_lakhs": 100.0,
    "url": "https://www.anrfonline.in/ANRF/hrhr_proposals",
    "status": "active",
    "tags": [
      "high risk",
      "breakthrough",
      "deep tech",
      "quantum computing",
      "novel paradigms"
    ],
    "description": "Supports conceptually daring, boundary-pushing research ideas that have the potential to initiate new fields of technology."
  },
  {
    "id": "MEITY-QUANTUM-2026",
    "agency": "Ministry of Electronics and Information Technology (MeitY)",
    "agency_id": "MEITY",
    "title": "MeitY National Quantum Mission - Quantum Computing & Hardware",
    "eligibility": "Faculty in Computer Science, Electronics, and Physics with expertise in quantum algorithms and photonic circuits.",
    "deadline": "2027-02-13",
    "min_amount_lakhs": 40.0,
    "max_amount_lakhs": 100.0,
    "url": "https://meity.gov.in/quantum-mission",
    "status": "active",
    "tags": [
      "quantum computing",
      "quantum cryptography",
      "qiskit",
      "hardware",
      "post-quantum"
    ],
    "description": "Development of quantum simulators, post-quantum cryptographic primitives, and superconducting qubit interfaces."
  }
];
