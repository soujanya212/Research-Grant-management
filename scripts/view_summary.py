import json

with open("data/raw_profile_summary.json", "r", encoding="utf-8") as f:
    data = json.load(f)

summary = data["summary"]
profiles = data["profiles"]

print("=================================================================")
print("1. GRANT FILES SHAPES & DETECTED HEADERS")
print("=================================================================")
for gf in summary["grant_files"]:
    p = profiles[gf]
    print(f"\nFILE: {gf}")
    print(f"Shape: {p['shape']} (rows x cols) | Encoding: {p['encoding']}")
    print(f"Detected Header Row Index: {p['detected_header_row_index']}")
    print(f"Headers ({len(p['headers'])}): {p['headers']}")
    print("First 4 raw lines:")
    for l in p["raw_8_lines"][:4]:
        print("  RAW:", repr(l))

print("\n=================================================================")
print("2. PUBLICATION FILES SHAPES & DETECTED HEADERS")
print("=================================================================")
for pf in summary["pub_files"]:
    p = profiles[pf]
    print(f"\nFILE: {pf}")
    print(f"Shape: {p['shape']} | Header Row: {p['detected_header_row_index']}")
    print(f"Headers ({len(p['headers'])}): {p['headers'][:8]}...")

print("\n=================================================================")
print("3. DISTINCT VALUES (Grant Files)")
print("=================================================================")
print(f"Departments ({len(summary['distinct_departments'])}):", summary["distinct_departments"])
print(f"\nAgencies ({len(summary['distinct_agencies'])}):", summary["distinct_agencies"])
print(f"\nSchemes ({len(summary['distinct_schemes'])}):", summary["distinct_schemes"])
print(f"\nStatuses ({len(summary['distinct_statuses'])}):", summary["distinct_statuses"])

print("\n=================================================================")
print("4. DUPLICATES & QUIRKS")
print("=================================================================")
print(f"Duplicates between Applied R1 and R2: {summary['duplicates_r1_r2_count']}")
for ex in summary["duplicates_r1_r2_examples"]:
    print(f"  - {ex}")

print("\nQuirks per file:")
for fname, p in profiles.items():
    if p["quirks"]:
        print(f"\nFile: {fname}")
        for q in p["quirks"][:6]:
            print(f"  * {q}")
