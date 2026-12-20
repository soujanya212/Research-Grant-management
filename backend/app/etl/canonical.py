import re
import json
from typing import Optional, Tuple, List, Dict, Any

# ==============================================================================
# 1. CANONICAL DEPARTMENTS
# Canonicalize departments: EEE/E&E, ECE/EC, CSE/CS/MCA, ME/MECH/SME,
# A&R/ARE, BT, Civil, Chem/Chemistry, Physics, SAS.
# ==============================================================================

DEPARTMENTS_CONFIG: List[Dict[str, Any]] = [
    {
        "id": "EEE",
        "canonical": "Electrical & Electronics Engineering",
        "aliases": [
            "eee", "e&e", "electrical and electronics engineering",
            "electrical & electronics engineering", "school of electrical and electronics engineering", "ee"
        ]
    },
    {
        "id": "ECE",
        "canonical": "Electronics & Communication Engineering",
        "aliases": [
            "ece", "ec", "soece", "e&c", "electronics & communication engineering",
            "electronics and communication engineering", "school of electronics and communication engineering"
        ]
    },
    {
        "id": "CSE",
        "canonical": "Computer Science & Engineering",
        "aliases": [
            "cse", "cs", "socse", "socs", "cs/ mca", "cs/mca", "mca",
            "computer science and engineering", "school of computer science and engineering",
            "master of computer applications", "computer science"
        ]
    },
    {
        "id": "ME",
        "canonical": "Mechanical Engineering",
        "aliases": [
            "me", "mech", "sme", "mechanical engineering",
            "school of mechanical engineering", "mechanical"
        ]
    },
    {
        "id": "AR",
        "canonical": "Automation & Robotics",
        "aliases": [
            "a&r", "are", "automation & robotics", "automation and robotics", "ar", "robotics"
        ]
    },
    {
        "id": "BT",
        "canonical": "Biotechnology",
        "aliases": [
            "bt", "biotechnology", "biotech", "school of biotechnology"
        ]
    },
    {
        "id": "CIVIL",
        "canonical": "Civil Engineering",
        "aliases": [
            "civil", "civil engineering", "school of civil engineering"
        ]
    },
    {
        "id": "CHEM",
        "canonical": "Chemistry",
        "aliases": [
            "chem", "chemistry", "department of chemistry"
        ]
    },
    {
        "id": "PHYS",
        "canonical": "Physics",
        "aliases": [
            "physics", "phys", "department of physics"
        ]
    },
    {
        "id": "SAS",
        "canonical": "School of Applied Sciences",
        "aliases": [
            "sas", "school of applied sciences", "applied sciences"
        ]
    },
    {
        "id": "MATHS",
        "canonical": "Mathematics",
        "aliases": [
            "maths", "mathematics", "department of mathematics"
        ]
    },
    {
        "id": "ARCH",
        "canonical": "Architecture",
        "aliases": [
            "arch", "architecture", "school of architecture"
        ]
    },
    {
        "id": "CEER",
        "canonical": "Centre for Engineering Education Research",
        "aliases": [
            "ceer", "centre for engineering education research"
        ]
    },
    {
        "id": "SMSR",
        "canonical": "School of Management Studies and Research",
        "aliases": [
            "smsr", "school of management studies and research", "management studies"
        ]
    },
    {
        "id": "OTHERS",
        "canonical": "Other / Interdisciplinary",
        "aliases": [
            "it", "others", "other", "interdisciplinary", "nil"
        ]
    }
]

def canonicalize_department(raw_dept: Optional[str]) -> str:
    """Map any raw department string to its canonical department id."""
    if not raw_dept:
        return "OTHERS"
    d = str(raw_dept).strip().lower()
    # Normalize punctuation for comparison
    d_norm = re.sub(r'[\s/_\-\.]+', ' ', d).strip()
    d_clean = re.sub(r'[^a-z0-9&]', '', d)
    
    # Check exact match in aliases
    for dept in DEPARTMENTS_CONFIG:
        for alias in dept["aliases"]:
            alias_norm = re.sub(r'[\s/_\-\.]+', ' ', alias).strip()
            alias_clean = re.sub(r'[^a-z0-9&]', '', alias)
            if d == alias or d_norm == alias_norm or d_clean == alias_clean:
                return dept["id"]
            
    # Fuzzy checks
    if "computer" in d or "cs" in d_clean or "mca" in d_clean:
        return "CSE"
    if "electronics" in d or "ece" in d_clean or d_clean in ["ec", "soece"]:
        return "ECE"
    if "electrical" in d or d_clean in ["eee", "ee"]:
        return "EEE"
    if "mechanic" in d or d_clean in ["me", "mech", "sme"]:
        return "ME"
    if "robot" in d or "autom" in d or d_clean in ["ar", "are"]:
        return "AR"
    if "bio" in d or d_clean == "bt":
        return "BT"
    if "civil" in d:
        return "CIVIL"
    if "chem" in d:
        return "CHEM"
    if "phys" in d:
        return "PHYS"
    if "applie" in d or d_clean == "sas":
        return "SAS"
    if "math" in d:
        return "MATHS"
    if "arch" in d:
        return "ARCH"
    
    return "OTHERS"


# ==============================================================================
# 2. CANONICAL AGENCIES
# Canonicalize agencies: SERB/ANRF, DST, AICTE, VGST, MeitY, UASD, DRDO,
# Samsung SRIB, La Fondation Dassault Systemes, KFIST, KBITS, TiH, MSME.
# ==============================================================================

AGENCIES_CONFIG: List[Dict[str, Any]] = [
    {
        "id": "SERB_ANRF",
        "canonical": "Anusandhan National Research Foundation (ANRF / SERB)",
        "type": "Government",
        "aliases": [
            "serb", "anrf", "serb/anrf", "serb / anrf", "serb-dst", "serb /dst", "dst-serb",
            "serb power", "serb-inae", "science and engineering research board",
            "science & engineering research board (serb)", "anusandhan national research foundation"
        ]
    },
    {
        "id": "DST",
        "canonical": "Department of Science and Technology (DST)",
        "type": "Government",
        "aliases": [
            "dst", "department of science and technology", "dst-tdt", "dst-seed",
            "dst/icps-ihds-2018", "dst/icps/digital poompuhar2017", "dst(2010-15)", "dst(2012-16)"
        ]
    },
    {
        "id": "AICTE",
        "canonical": "All India Council for Technical Education (AICTE)",
        "type": "Government",
        "aliases": [
            "aicte", "aicte atal", "atal", "atal fdp", "atal fd", "aicte rps",
            "aicte-modrob", "aicte-sttp", "aicte/atal", "institutions innovation council aicte",
            "modrob", "modrobs", "all india council for technical education"
        ]
    },
    {
        "id": "VGST",
        "canonical": "Vision Group on Science and Technology (VGST - Karnataka)",
        "type": "Government",
        "aliases": [
            "vgst", "vision group on science and technology", "vgst k-fist l2", "vgst- k-fist l1",
            "vgst k-fist", "vgst: research grant for scientist / faculty (rgs/f)", "ksteps"
        ]
    },
    {
        "id": "MEITY",
        "canonical": "Ministry of Electronics and Information Technology (MeitY)",
        "type": "Government",
        "aliases": [
            "meity", "ministry of electronics and information technology", "meity-kle-ctie",
            "meity-kle-ctie(eir)", "meity-qcal-qsdl-diabetic retinopathy"
        ]
    },
    {
        "id": "UASD",
        "canonical": "University of Agricultural Sciences Dharwad (UASD)",
        "type": "Government",
        "aliases": [
            "uasd", "uas d", "uas dharwad", "university of agricultural sciences dharwad", "gok-uasd"
        ]
    },
    {
        "id": "DRDO",
        "canonical": "Defence Research and Development Organisation (DRDO)",
        "type": "Government",
        "aliases": [
            "drdo", "defence research and development organisation", "dipas", "drdo (dipas)", "nrb"
        ]
    },
    {
        "id": "SAMSUNG_SRIB",
        "canonical": "Samsung R&D Institute India - Bangalore (Samsung SRIB)",
        "type": "Industry",
        "aliases": [
            "samsung", "samsumg", "samsung srib", "srib", "samsung electronics"
        ]
    },
    {
        "id": "DASSAULT",
        "canonical": "La Fondation Dassault Systemes",
        "type": "Non-Government",
        "aliases": [
            "la fondation dassault systemes", "dassault", "dassault systemes",
            "dassault systems foundation", "la fondation dassault"
        ]
    },
    {
        "id": "KFIST",
        "canonical": "K-FIST (VGST Scheme)",
        "type": "Government",
        "aliases": [
            "kfist", "k-fist", "k fist", "k-fist programme"
        ]
    },
    {
        "id": "KBITS",
        "canonical": "Karnataka Biotechnology and Information Technology Services (KBITS)",
        "type": "Government",
        "aliases": [
            "kbits", "k-bits", "bbc ( k-bits)", "karnataka biotechnology and information technology services"
        ]
    },
    {
        "id": "TIH",
        "canonical": "Technology Innovation Hub (TiH)",
        "type": "Government",
        "aliases": [
            "tih", "technology innovation hub", "iit tih", "(tih) technology innovation hub", "iot chanakya"
        ]
    },
    {
        "id": "MSME",
        "canonical": "Ministry of Micro, Small and Medium Enterprises (MSME)",
        "type": "Government",
        "aliases": [
            "msme", "ministry of micro, small and medium enterprises"
        ]
    },
    {
        "id": "ICMR",
        "canonical": "Indian Council of Medical Research (ICMR)",
        "type": "Government",
        "aliases": [
            "icmr", "indian council of medical research", "multi-disciplinary research unit (kims hubli)", "mru"
        ]
    },
    {
        "id": "KSCST",
        "canonical": "Karnataka State Council for Science and Technology (KSCST)",
        "type": "Government",
        "aliases": [
            "kscst", "karnataka state council for science and technology"
        ]
    },
    {
        "id": "VTU",
        "canonical": "Visvesvaraya Technological University (VTU)",
        "type": "Government",
        "aliases": [
            "vtu", "visvesvaraya technological university"
        ]
    },
    {
        "id": "INDUSTRY",
        "canonical": "Industry Sponsored Research",
        "type": "Industry",
        "aliases": [
            "continental", "amrita startups", "industry", "private"
        ]
    },
    {
        "id": "OTHERS",
        "canonical": "Other Agencies",
        "type": "Non-Government",
        "aliases": [
            "others", "other", "iisc bangalore", "department of telecommunication", "karnataka start up cell (elevate)"
        ]
    }
]

def canonicalize_agency(raw_agency: Optional[str]) -> Tuple[str, str, str]:
    """
    Map raw agency string to (agency_id, canonical_name, agency_type).
    Returns (id, canonical, type).
    """
    if not raw_agency:
        return ("OTHERS", "Other Agencies", "Non-Government")
    
    a_str = str(raw_agency).strip().lower()
    
    # Priority checks for specific keywords
    if "samsung" in a_str or "srib" in a_str or "samsumg" in a_str:
        return ("SAMSUNG_SRIB", "Samsung R&D Institute India - Bangalore (Samsung SRIB)", "Industry")
    if "dassault" in a_str:
        return ("DASSAULT", "La Fondation Dassault Systemes", "Non-Government")
    if "tih" in a_str or "iot chanakya" in a_str:
        return ("TIH", "Technology Innovation Hub (TiH)", "Government")
    if "k-bits" in a_str or "kbits" in a_str:
        return ("KBITS", "Karnataka Biotechnology and Information Technology Services (KBITS)", "Government")
    if "k-fist" in a_str or "kfist" in a_str:
        return ("KFIST", "K-FIST (VGST Scheme)", "Government")
    if "serb" in a_str or "anrf" in a_str:
        return ("SERB_ANRF", "Anusandhan National Research Foundation (ANRF / SERB)", "Government")
    if "vgst" in a_str:
        return ("VGST", "Vision Group on Science and Technology (VGST - Karnataka)", "Government")
    if "meity" in a_str:
        return ("MEITY", "Ministry of Electronics and Information Technology (MeitY)", "Government")
    if "aicte" in a_str or "atal" in a_str or "modrob" in a_str:
        return ("AICTE", "All India Council for Technical Education (AICTE)", "Government")
    if "uas" in a_str or "uasd" in a_str:
        return ("UASD", "University of Agricultural Sciences Dharwad (UASD)", "Government")
    if "drdo" in a_str or "nrb" in a_str or "dipas" in a_str:
        return ("DRDO", "Defence Research and Development Organisation (DRDO)", "Government")
    if "msme" in a_str:
        return ("MSME", "Ministry of Micro, Small and Medium Enterprises (MSME)", "Government")
    if "icmr" in a_str or "mru" in a_str:
        return ("ICMR", "Indian Council of Medical Research (ICMR)", "Government")
    if "dst" in a_str:
        return ("DST", "Department of Science and Technology (DST)", "Government")
    if "vtu" in a_str:
        return ("VTU", "Visvesvaraya Technological University (VTU)", "Government")
    if "kscst" in a_str:
        return ("KSCST", "Karnataka State Council for Science and Technology (KSCST)", "Government")
    if "continental" in a_str or "amrita" in a_str:
        return ("INDUSTRY", "Industry Sponsored Research", "Industry")
        
    return ("OTHERS", "Other Agencies", "Non-Government")


# ==============================================================================
# 3. MONEY PARSER
# Parse money strings ("63.89", "5,00,000", "--", "not yet received").
# Never silently coerce. Put unparseable values in a quarantine table.
# ==============================================================================

def parse_money(
    raw_val: Any,
    unit_hint: str = "lakhs",
    treat_dash_as_null: bool = True
) -> Tuple[Optional[float], Optional[str]]:
    """
    Parses a money representation into float INR Lakhs.
    
    Returns:
        (parsed_float_lakhs, error_reason)
        - If parsing succeeded: (float_val, None)
        - If field is naturally blank/dash and treat_dash_as_null is True: (None, None)
        - If parsing failed (unparseable text, corrupt format): (None, error_reason)
    """
    if raw_val is None:
        return (None, None)
    
    # Handle direct float / int
    if isinstance(raw_val, (int, float)):
        if pd_isna(raw_val):
            return (None, None)
        f_val = float(raw_val)
        if unit_hint == "inr" and f_val >= 10000:
            return (round(f_val / 100000.0, 4), None)
        return (round(f_val, 4), None)
    
    s = str(raw_val).strip()
    if not s or s.lower() == "nan" or s.lower() == "none":
        return (None, None)
    
    # Check for empty/dash/nil symbols
    if s in ["--", "-", "NIL", "nil", "nill", "Nill", "NA", "N/A"]:
        if treat_dash_as_null:
            return (None, None)
        else:
            return (0.0, None)
        
    # Check for known unparseable text patterns
    # e.g. "not yet received", "not yet recevied", "Consumables, Chemicals...", "awaited"
    unparseable_keywords = [
        "not yet", "recevied", "received", "consumables", "chemicals",
        "materials", "awaited", "informed", "pending", "full amount",
        "called", "permission"
    ]
    s_lower = s.lower()
    if any(k in s_lower for k in unparseable_keywords) and not re.search(r'\d+', s):
        return (None, f"Non-monetary text in money column: '{s}'")
    
    # Check if amount has descriptive text preceding/succeeding like "Consumables, Chemicals, & other materials..."
    if len(s) > 25 and not s.endswith(('L', 'l', 'lakhs', 'Lakhs', 'lakh', 'Lakh')):
        return (None, f"Unparseable descriptive text in money field: '{s}'")
    
    # Clean up commas and spaces
    # Handle "6 .00" -> "6.00"
    cleaned = re.sub(r'(\d+)\s*\.\s*(\d+)', r'\1.\2', s)
    
    # Check for Lakh suffixes: e.g. "1.5L", "18.5 L", "18.5Lakhs"
    m_lakh = re.search(r'^([0-9\.,\s]+)\s*[lL](?:akhs?|AKHS?)?$', cleaned)
    if m_lakh:
        num_str = m_lakh.group(1).replace(",", "").replace(" ", "").strip()
        try:
            val = float(num_str)
            return (round(val, 4), None)
        except ValueError:
            return (None, f"Malformed number before 'L' suffix: '{s}'")
        
    # Remove commas
    num_clean = cleaned.replace(",", "").replace(" ", "").strip()
    
    try:
        val = float(num_clean)
        # Apply INR vs Lakhs heuristic
        # If unit_hint is "inr" and val >= 10000:
        if unit_hint == "inr" and val >= 10000:
            return (round(val / 100000.0, 4), None)
        # If Indian numbering like 5,00,000 without unit_hint inr was passed
        if "," in s and val >= 10000:
            return (round(val / 100000.0, 4), None)
        return (round(val, 4), None)
    except ValueError:
        return (None, f"Unparseable currency string: '{s}'")


def pd_isna(val: Any) -> bool:
    """Helper to detect NaN without requiring pandas import here."""
    if val is None:
        return True
    try:
        import math
        return math.isnan(float(val))
    except (ValueError, TypeError):
        return False


# ==============================================================================
# 4. PI / CO-PI SPLITTER & HONORIFIC NORMALIZER
# Split PI / Co-PI by comma, "/", "&", "Co-PI:". Normalize "Dr.", "Mr.", "Prof.".
# ==============================================================================

def normalize_person_name(raw_name: str) -> str:
    """Strip titles/honorifics, rogue conjunctions, and extra whitespace from an author or investigator name."""
    if not raw_name:
        return ""
    name = str(raw_name).strip()
    # Replace line breaks and multiple spaces
    name = re.sub(r'[\r\n]+', ' ', name)
    name = re.sub(r'\s+', ' ', name)
    # Remove honorifics Dr., Prof., Mrs., Mr., Ms. with or without trailing dot or space
    # NOTE: Mrs MUST precede Mr so that Mrs does not get stripped to 's'
    name = re.sub(r'^(?:Dr|Prof|Mrs|Mr|Ms)\.?\s*', '', name, flags=re.IGNORECASE)
    # Remove underscores, e.g. Chaya_Patil -> Chaya Patil
    name = name.replace("_", " ")
    # Clean leading/trailing conjunctions like 'and' or '&'
    name = re.sub(r'^\s*(?:and|&)\s+', '', name, flags=re.IGNORECASE)
    name = re.sub(r'\s+(?:and|&)\s*$', '', name, flags=re.IGNORECASE)
    # Clean leading/trailing punctuation
    name = re.sub(r'^[,\.\s\-]+|[,\.\s\-]+$', '', name)
    return name.strip()


def split_pi_copi(pi_raw: Optional[str]) -> List[Tuple[str, str]]:
    """
    Splits raw investigator text into a list of (normalized_name, role)
    where role is 'PI' or 'Co-PI'.
    """
    if not pi_raw or pd_isna(pi_raw):
        return []
    
    text = str(pi_raw).strip().replace('\r', ' ').replace('\n', ' ')
    if not text or text.lower() == "nan":
        return []
    
    # Check if this is an institution rather than person name
    if "college of engineering" in text.lower() or "university" in text.lower():
        clean_inst = normalize_person_name(text)
        return [(clean_inst, "PI")]
    
    # Check for explicit Co-PI boundary e.g. "Co-PI:", "Co-PI-", "Co-PI", "Co -PI:"
    parts = re.split(r'\s+co[- ]*pi[:\s-]*', text, flags=re.IGNORECASE)
    results: List[Tuple[str, str]] = []
    
    delim_pattern = r'[,;/&]|\band\b|(?<=\w)\s+(?=(?:Dr|Prof|Mrs|Mr|Ms)\.?\s+[A-Z])'

    if len(parts) > 1:
        # First part belongs to PI
        pi_candidates = re.split(delim_pattern, parts[0], flags=re.IGNORECASE)
        for p in pi_candidates:
            p_clean = normalize_person_name(p)
            if p_clean and len(p_clean) > 1:
                results.append((p_clean, "PI"))
        # Subsequent parts belong to Co-PI
        for cp_part in parts[1:]:
            copi_candidates = re.split(delim_pattern, cp_part, flags=re.IGNORECASE)
            for cp in copi_candidates:
                cp_clean = normalize_person_name(cp)
                if cp_clean and len(cp_clean) > 1:
                    results.append((cp_clean, "Co-PI"))
    else:
        # Multiple names separated by delimiters or title transitions
        candidates = re.split(delim_pattern, text, flags=re.IGNORECASE)
        for idx, p in enumerate(candidates):
            p_clean = normalize_person_name(p)
            if p_clean and len(p_clean) > 1:
                role = "PI" if idx == 0 else "Co-PI"
                results.append((p_clean, role))
                    
    return results


def slugify_name(name: str) -> str:
    """Generate a consistent unique identifier slug for a faculty member."""
    clean = normalize_person_name(name).lower()
    slug = re.sub(r'[^a-z0-9]+', '-', clean).strip('-')
    return f"fac_{slug}" if slug else "fac_unknown"


# ==============================================================================
# 5. CANONICAL FACULTY IDENTITIES & ALIAS RECONCILIATION
# Resolves fragmented aliases, spelling/spacing variations, and titles into
# authoritative institutional faculty records.
# ==============================================================================

CANONICAL_FACULTY_IDENTITIES: Dict[str, Dict[str, Any]] = {
    "fac_uma-mudenagudi": {
        "id": "fac_uma-mudenagudi",
        "name": "Dr. Uma Mudenagudi",
        "dept_id": "ECE",
        "designation": "Professor & Dean (R&D)",
        "aliases": [
            "fac_uma-m", "fac_uma-mudengudi", "fac_uma-mudenagudi",
            "uma m", "uma mudenagudi", "uma mudengudi",
            "dr. uma m", "dr uma m", "dr. uma mudenagudi", "dr uma mudengudi",
            "dr uma m dr shankar g"
        ]
    },
    "fac_saroja-siddamal": {
        "id": "fac_saroja-siddamal",
        "name": "Dr. Saroja Siddamal",
        "dept_id": "ECE",
        "designation": "Professor",
        "aliases": [
            "fac_saroja-siddamal", "fac_saroja-v-siddamal", "fac_saroja-v-s",
            "saroja siddamal", "saroja v siddamal", "saroja v s", "saroja v. siddamal",
            "dr. saroja siddamal", "dr saroja siddamal", "dr. saroja v siddamal",
            "dr saroja v siddamal", "dr saroja v s"
        ]
    },
    "fac_suneeta-v-budihal": {
        "id": "fac_suneeta-v-budihal",
        "name": "Dr. Suneeta V. Budihal",
        "dept_id": "ECE",
        "designation": "Professor",
        "aliases": [
            "fac_suneeta-budihal", "fac_suneeta-v-budihal",
            "suneeta budihal", "suneeta v budihal", "suneeta v. budihal",
            "dr suneeta budihal", "dr. suneeta budihal", "dr suneeta v budihal",
            "dr. suneeta v budihal", "dr suneeta v. budihal"
        ]
    },
    "fac_arun-y-patil": {
        "id": "fac_arun-y-patil",
        "name": "Dr. Arun Y. Patil",
        "dept_id": "ME",
        "designation": "Professor",
        "aliases": [
            "fac_arun-patil", "fac_arun-y-patil",
            "arun patil", "arun y patil", "arun y. patil",
            "dr arun patil", "dr. arun patil", "dr arun y patil", "dr. arun y patil"
        ]
    },
    "fac_ashok-m-sajjan": {
        "id": "fac_ashok-m-sajjan",
        "name": "Dr. Ashok M. Sajjan",
        "dept_id": "CHEM",
        "designation": "Professor",
        "aliases": [
            "fac_ashok-m-sajjan", "fac_ashok-sajjan", "fac_a-m-sajjan",
            "ashok m sajjan", "ashok sajjan", "a m sajjan", "ashok m. sajjan",
            "dr. ashok m sajjan", "dr ashok m sajjan", "dr. ashok sajjan",
            "dr ashok sajjan", "dr. a m sajjan", "dr a m sajjan"
        ]
    },
    "fac_nagaraj-p-shetti": {
        "id": "fac_nagaraj-p-shetti",
        "name": "Dr. Nagaraj P. Shetti",
        "dept_id": "SAS",
        "designation": "Professor",
        "aliases": [
            "fac_nagaraj-p-shetti", "fac_nagaraj-shetty",
            "nagaraj p shetti", "nagaraj p. shetti", "nagaraj shetty",
            "dr nagaraj p shetti", "dr. nagaraj p shetti", "dr nagaraj shetty", "dr. nagaraj shetty"
        ]
    },
    "fac_meena-s-m": {
        "id": "fac_meena-s-m",
        "name": "Dr. Meena S. M.",
        "dept_id": "ECE",
        "designation": "Associate Professor",
        "aliases": [
            "fac_meena-s-m", "fac_meena-m",
            "meena s m", "meena m", "meena s. m.",
            "dr meena s m", "dr. meena s m", "dr meena m", "dr. meena m"
        ]
    },
    "fac_s-r-nirmala": {
        "id": "fac_s-r-nirmala",
        "name": "Dr. S. R. Nirmala",
        "dept_id": "ECE",
        "designation": "Professor",
        "aliases": [
            "fac_s-r-nirmala", "fac_nirmala-s-r",
            "s r nirmala", "nirmala s r", "s. r. nirmala",
            "dr s r nirmala", "dr. s r nirmala", "dr nirmala s r", "dr. nirmala s r"
        ]
    },
    "fac_kiran-r-patil": {
        "id": "fac_kiran-r-patil",
        "name": "Dr. Kiran R. Patil",
        "dept_id": "EEE",
        "designation": "Assistant Professor",
        "aliases": [
            "fac_kiran-r-patil", "fac_kiran-patil",
            "kiran r patil", "kiran patil", "kiran r. patil",
            "dr kiran r patil", "dr. kiran r patil", "dr kiran patil", "dr. kiran patil"
        ]
    },
    "fac_nalini-c": {
        "id": "fac_nalini-c",
        "name": "Dr. Nalini C.",
        "dept_id": "ECE",
        "designation": "Professor",
        "aliases": [
            "fac_nalini-c", "fac_nalini-c-and",
            "nalini c", "nalini c and", "nalini c.",
            "dr nalini c", "dr. nalini c"
        ]
    },
    "fac_tanuja-j": {
        "id": "fac_tanuja-j",
        "name": "Tanuja J.",
        "dept_id": "ECE",
        "designation": "Assistant Professor",
        "aliases": [
            "fac_s-tanuja-j", "fac_tanuja-j",
            "s tanuja j", "tanuja j", "tanuja j."
        ]
    },
    "fac_b-v-bhoomaraddi-college-of-engineering-technology": {
        "id": "fac_b-v-bhoomaraddi-college-of-engineering-technology",
        "name": "B V Bhoomaraddi College of Engineering & Technology (Institutional)",
        "dept_id": "BT",
        "designation": "Institutional Entity",
        "aliases": [
            "fac_b-v-bhoomaraddi-college-of-engineering-technology",
            "b v bhoomaraddi college of engineering & technology",
            "b v bhoomaraddi college of engineering and technology",
            "b.v.b. college of engineering & technology"
        ]
    }
}

# Fast lookup index mapping any alias/slug variant to canonical faculty ID
_FACULTY_ALIAS_INDEX: Dict[str, str] = {}
for can_id, info in CANONICAL_FACULTY_IDENTITIES.items():
    _FACULTY_ALIAS_INDEX[can_id.lower()] = can_id
    for alias in info.get("aliases", []):
        a_clean = alias.lower().strip()
        _FACULTY_ALIAS_INDEX[a_clean] = can_id
        # Also index slugified version of alias
        clean_alias = normalize_person_name(alias).lower()
        slug_alias = re.sub(r'[^a-z0-9]+', '-', clean_alias).strip('-')
        if slug_alias:
            _FACULTY_ALIAS_INDEX[f"fac_{slug_alias}"] = can_id
            _FACULTY_ALIAS_INDEX[slug_alias] = can_id


def resolve_canonical_faculty(raw_name: str, dept_hint: Optional[str] = None) -> Tuple[str, str, Optional[str]]:
    """
    Resolves raw investigator or author string to (canonical_faculty_id, canonical_name, canonical_dept_id).
    Preserves original name and deterministic slug when not mapped to an alias group.
    """
    norm_name = normalize_person_name(raw_name)
    slug = slugify_name(norm_name)
    
    key = norm_name.lower().strip()
    if key in _FACULTY_ALIAS_INDEX:
        can_id = _FACULTY_ALIAS_INDEX[key]
        entry = CANONICAL_FACULTY_IDENTITIES[can_id]
        return (entry["id"], entry["name"], entry["dept_id"] or dept_hint)
    
    if slug in _FACULTY_ALIAS_INDEX:
        can_id = _FACULTY_ALIAS_INDEX[slug]
        entry = CANONICAL_FACULTY_IDENTITIES[can_id]
        return (entry["id"], entry["name"], entry["dept_id"] or dept_hint)
    
    return (slug, norm_name, dept_hint)


def get_faculty_aliases(faculty_id: str) -> List[str]:
    """Return all known alias IDs for a canonical faculty ID, including itself."""
    can_id = _FACULTY_ALIAS_INDEX.get(faculty_id.lower().strip(), faculty_id)
    if can_id in CANONICAL_FACULTY_IDENTITIES:
        aliases = CANONICAL_FACULTY_IDENTITIES[can_id]["aliases"]
        slug_aliases = set()
        for a in aliases:
            if a.startswith("fac_"):
                slug_aliases.add(a)
            else:
                slug_aliases.add(slugify_name(a))
        slug_aliases.add(can_id)
        return list(slug_aliases)
    return [faculty_id]

