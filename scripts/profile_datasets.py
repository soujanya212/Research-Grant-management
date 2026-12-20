import os
import csv
import json
import re
from collections import Counter, defaultdict

RAW_DIR = os.path.abspath("data/raw")


def detect_encoding(file_path):
    encodings = ["utf-8-sig", "utf-8", "cp1252", "latin-1"]
    for enc in encodings:
        try:
            with open(file_path, "r", encoding=enc) as f:
                f.read(10000)
            return enc
        except UnicodeDecodeError:
            continue
    return "latin-1"


def get_first_n_raw_lines(file_path, n=8):
    enc = detect_encoding(file_path)
    lines = []
    with open(file_path, "r", encoding=enc, errors="replace") as f:
        for _ in range(n):
            line = f.readline()
            if not line:
                break
            lines.append(line.rstrip("\r\n"))
    return lines


def detect_real_header_row(file_path):
    """
    Detect the real header row by analyzing row density, column count,
    and presence of known header keywords (e.g., 'title', 'pi', 'department', 'amount', 'sl', 'agency', 'authors').
    """
    enc = detect_encoding(file_path)
    with open(file_path, "r", encoding=enc, errors="replace") as f:
        reader = csv.reader(f)
        candidate_rows = []
        for idx in range(12):
            try:
                row = next(reader)
            except StopIteration:
                break
            candidate_rows.append(row)

    keywords = {
        "sl", "s.no", "sno", "sn", "title", "department", "dept", "faculty", "pi", "co-pi",
        "agency", "funding", "amount", "sanctioned", "status", "scheme", "authors", "abstract",
        "doi", "sjr", "if", "q rank", "financial year", "duration", "role"
    }

    best_idx = 0
    best_score = -1

    for idx, row in enumerate(candidate_rows):
        non_empty = [c.strip() for c in row if c.strip()]
        if len(non_empty) < 2:
            continue
        # Count keyword matches
        text_joined = " ".join(non_empty).lower()
        score = sum(1 for kw in keywords if re.search(r'\b' + re.escape(kw) + r'\b', text_joined))
        
        # Penalize title rows like "External Grant - 2021-22" or "List of External Grants Applied"
        if len(non_empty) <= 3 and any("external grant" in c.lower() or "list of" in c.lower() for c in non_empty):
            score -= 5

        if score > best_score:
            best_score = score
            best_idx = idx

    return best_idx, candidate_rows[best_idx] if candidate_rows else (0, [])


def infer_dtype(values):
    non_nulls = [v.strip() for v in values if v is not None and v.strip() not in ["", "--", "NA", "N/A", "null", "-", "nil"]]
    if not non_nulls:
        return "empty"
    
    # Try integer
    is_int = True
    for v in non_nulls:
        # Strip commas or quotes
        clean_v = v.replace(",", "").replace("₹", "").replace("Rs.", "").strip()
        if not re.match(r'^-?\d+$', clean_v):
            is_int = False
            break
    if is_int:
        return "integer"

    # Try float
    is_float = True
    for v in non_nulls:
        clean_v = v.replace(",", "").replace("₹", "").replace("Rs.", "").replace("Lakhs", "").replace("L", "").strip()
        if not re.match(r'^-?\d+(\.\d+)?$', clean_v):
            is_float = False
            break
    if is_float:
        return "float"

    return "string"


def profile_file(file_name):
    file_path = os.path.join(RAW_DIR, file_name)
    enc = detect_encoding(file_path)
    raw_8_lines = get_first_n_raw_lines(file_path, 8)
    header_idx, candidate_header = detect_real_header_row(file_path)

    # Read the full dataset starting from header_idx
    with open(file_path, "r", encoding=enc, errors="replace") as f:
        reader = csv.reader(f)
        for _ in range(header_idx):
            next(reader, None)
        
        try:
            raw_headers = next(reader)
        except StopIteration:
            return None

        # Clean headers, handling duplicates and empty headers
        headers = []
        counts = Counter()
        for idx, h in enumerate(raw_headers):
            clean_h = h.strip()
            if not clean_h:
                clean_h = f"Unnamed_{idx}"
            counts[clean_h] += 1
            if counts[clean_h] > 1:
                clean_h = f"{clean_h}_{counts[clean_h]-1}"
            headers.append(clean_h)

        rows = []
        for r in reader:
            # Pad row if ragged
            if len(r) < len(headers):
                r = r + [""] * (len(headers) - len(r))
            elif len(r) > len(headers):
                r = r[:len(headers)]
            rows.append(r)

    total_rows = len(rows)
    total_cols = len(headers)

    # Compute null counts, dtypes, and samples per column
    col_profiles = {}
    quirks = []

    for c_idx, col_name in enumerate(headers):
        vals = [r[c_idx] for r in rows]
        null_count = sum(1 for v in vals if not v or v.strip() in ["", "--", "NA", "N/A", "null", "-", "nil", "none"])
        dtype = infer_dtype(vals)

        # Check for quirks in column
        for v in vals:
            v_str = str(v).strip()
            if "--" in v_str:
                quirks.append(f"Column '{col_name}' contains '--' placeholder")
                break
            if re.search(r'\b(lakhs?|rs\.?|inr)\b', v_str, re.IGNORECASE) and dtype != "string":
                quirks.append(f"Column '{col_name}' has unit text mixed with numeric values: '{v_str}'")
                break
            if v != v.strip() and v_str != "":
                quirks.append(f"Column '{col_name}' contains untrimmed trailing/leading whitespace")
                break

        col_profiles[col_name] = {
            "dtype": dtype,
            "null_count": null_count,
            "null_pct": round((null_count / total_rows * 100), 1) if total_rows > 0 else 0,
        }

    sample_rows = rows[:5]

    return {
        "file_name": file_name,
        "encoding": enc,
        "shape": (total_rows, total_cols),
        "raw_8_lines": raw_8_lines,
        "detected_header_row_index": header_idx,
        "headers": headers,
        "col_profiles": col_profiles,
        "sample_rows": sample_rows,
        "quirks": list(set(quirks)),
        "all_rows": rows,
    }


def main():
    csv_files = [f for f in os.listdir(RAW_DIR) if f.endswith(".csv")]
    csv_files.sort()

    profiles = {}
    for f in csv_files:
        profiles[f] = profile_file(f)

    # Categorize into Grant files vs Publication files
    grant_files = [
        f for f in csv_files if "external" in f.lower() or "grant" in f.lower() or "applied" in f.lower() or "sanctioned" in f.lower()
    ]
    pub_files = [f for f in csv_files if f not in grant_files]

    # Analyze shared vs non-shared columns across grant files
    grant_col_counts = Counter()
    for gf in grant_files:
        for c in profiles[gf]["headers"]:
            grant_col_counts[c.lower().strip()] += 1

    # Extract distinct values for department, agency, scheme, status across all grant files
    distinct_departments = set()
    distinct_agencies = set()
    distinct_schemes = set()
    distinct_statuses = set()

    for gf in grant_files:
        p = profiles[gf]
        headers_lower = [h.lower() for h in p["headers"]]
        
        # Dept
        dept_idx = [i for i, h in enumerate(headers_lower) if "dept" in h or "department" in h]
        agency_idx = [i for i, h in enumerate(headers_lower) if "agency" in h or "funding agency" in h or "organization" in h]
        scheme_idx = [i for i, h in enumerate(headers_lower) if "scheme" in h or "program" in h]
        status_idx = [i for i, h in enumerate(headers_lower) if "status" in h]

        for r in p["all_rows"]:
            for i in dept_idx:
                val = r[i].strip()
                if val and val not in ["--", "NA", "N/A", "-"]:
                    distinct_departments.add(val)
            for i in agency_idx:
                val = r[i].strip()
                if val and val not in ["--", "NA", "N/A", "-"]:
                    distinct_agencies.add(val)
            for i in scheme_idx:
                val = r[i].strip()
                if val and val not in ["--", "NA", "N/A", "-"]:
                    distinct_schemes.add(val)
            for i in status_idx:
                val = r[i].strip()
                if val and val not in ["--", "NA", "N/A", "-"]:
                    distinct_statuses.add(val)

    # Check duplicates across R1 and R2
    r1_titles = set()
    r2_titles = set()
    r1_file = "External_Funded_Project_List-Applied-Sanctoon_R1.csv"
    r2_file = "External_Funded_Project_List-Applied-Sanctoon_R2.csv"
    
    if r1_file in profiles and r2_file in profiles:
        r1_headers = [h.lower() for h in profiles[r1_file]["headers"]]
        r2_headers = [h.lower() for h in profiles[r2_file]["headers"]]
        
        t1_idx = next((i for i, h in enumerate(r1_headers) if "title" in h or "project" in h), None)
        t2_idx = next((i for i, h in enumerate(r2_headers) if "title" in h or "project" in h), None)

        if t1_idx is not None:
            r1_titles = set(r[t1_idx].strip().lower() for r in profiles[r1_file]["all_rows"] if r[t1_idx].strip())
        if t2_idx is not None:
            r2_titles = set(r[t2_idx].strip().lower() for r in profiles[r2_file]["all_rows"] if r[t2_idx].strip())

    duplicates_r1_r2 = r1_titles.intersection(r2_titles)

    summary_out = {
        "grant_files": grant_files,
        "pub_files": pub_files,
        "grant_col_counts": dict(grant_col_counts),
        "distinct_departments": sorted(list(distinct_departments)),
        "distinct_agencies": sorted(list(distinct_agencies)),
        "distinct_schemes": sorted(list(distinct_schemes)),
        "distinct_statuses": sorted(list(distinct_statuses)),
        "duplicates_r1_r2_count": len(duplicates_r1_r2),
        "duplicates_r1_r2_examples": list(duplicates_r1_r2)[:5],
    }

    # Save summary
    with open("data/raw_profile_summary.json", "w", encoding="utf-8") as f:
        # Don't serialize all_rows
        serializable_profiles = {}
        for k, v in profiles.items():
            item = dict(v)
            item.pop("all_rows", None)
            serializable_profiles[k] = item
        json.dump({"summary": summary_out, "profiles": serializable_profiles}, f, indent=2)

    print("Profiling complete. Summary saved to data/raw_profile_summary.json")


if __name__ == "__main__":
    main()
