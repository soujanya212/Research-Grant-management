import os
import csv
import json
from collections import Counter

RAW_DIR = "data/raw"

grant_files = [
    "Applied_Sanctioned_Grants_2025-26-Format.csv",
    "External_Funded_Project_List-Details_2022-23-24-25.csv",
    "External_Funded_Project_List-Sheet1.csv",
    "Sanctioned_External_Funded_Projects_2013_2024_Details.csv",
    "External_Funded_Project_List-Applied-Sanctoon_R1.csv",
    "External_Funded_Project_List-Applied-Sanctoon_R2.csv",
    "Sanctioned_External_Funded_Projects_2013_2024_Summary.csv",
]

# Standardize column mapping to see semantic overlap
# e.g., Title vs Project Title vs Titlt vs Name of the Scheme/Project...
print("--- RAW HEADERS PER GRANT FILE ---")
for f in grant_files:
    path = os.path.join(RAW_DIR, f)
    with open(path, "r", encoding="utf-8-sig", errors="replace") as fp:
        reader = csv.reader(fp)
        lines = [next(reader) for _ in range(6)]
        print(f"\nFile: {f}")
        for i, l in enumerate(lines):
            non_empty = [c for c in l if c.strip()]
            print(f"  Row {i} (non-empty={len(non_empty)}): {non_empty[:8]}")
