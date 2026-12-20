import os
import csv
import json
import re

RAW_DIR = "data/raw"

files = [
    # Grants
    "Applied_Sanctioned_Grants_2025-26-Format.csv",
    "External_Funded_Project_List-Details_2022-23-24-25.csv",
    "External_Funded_Project_List-Sheet1.csv",
    "Sanctioned_External_Funded_Projects_2013_2024_Details.csv",
    "Sanctioned_External_Funded_Projects_2013_2024_Summary.csv",
    "External_Funded_Project_List-Applied-Sanctoon_R1.csv",
    "External_Funded_Project_List-Applied-Sanctoon_R2.csv",
    # Publications
    "2024-25 Aug 2024- July 2025-Master Data.csv",
    "2024-25 Aug 2024- July 2025-Faculty.csv",
    "2024-25 Aug 2024- July 2025-M.Tech.csv",
    "2024-25 Aug 2024- July 2025-NBA Student Papers.csv",
    "2024-25 Aug 2024- July 2025-Total Publication UG.csv",
    "2025-26 Aug 2025  - July 2026-Master Copy as it is Reserg.csv",
    "2025-26 Aug 2025  - July 2026-NBA Students.csv",
    "2023-24 Aug 2023- July 2024 Correct-MASTER.csv",
    "2022-23 Aug 22- July 2023 (1)-Master Copy.csv",
]

# Run analysis on distinct values in grant details files
depts = set()
agencies = set()
schemes = set()
statuses = set()

for f in ["Applied_Sanctioned_Grants_2025-26-Format.csv", "External_Funded_Project_List-Details_2022-23-24-25.csv", "External_Funded_Project_List-Sheet1.csv", "Sanctioned_External_Funded_Projects_2013_2024_Details.csv"]:
    path = os.path.join(RAW_DIR, f)
    with open(path, "r", encoding="utf-8-sig", errors="replace") as fp:
        reader = list(csv.reader(fp))
        # Find headers
        h_idx = 0
        for i, row in enumerate(reader[:5]):
            if any(k in " ".join(row).lower() for k in ["title", "project", "pi", "dept"]):
                h_idx = i
                break
        headers = [c.strip().lower() for c in reader[h_idx]]
        data_rows = reader[h_idx+1:]
        
        # Dept
        d_idx = [i for i, h in enumerate(headers) if "dept" in h or "department" in h]
        a_idx = [i for i, h in enumerate(headers) if "agency" in h or "funding agency" in h]
        s_idx = [i for i, h in enumerate(headers) if "scheme" in h]
        st_idx = [i for i, h in enumerate(headers) if "status" in h or "completion" in h or "remarks" in h]

        for r in data_rows:
            # Skip section headers
            non_empty = [c for c in r if c.strip()]
            if len(non_empty) <= 1:
                continue
            if any("total" in c.lower() for c in non_empty):
                continue
            for i in d_idx:
                if i < len(r) and r[i].strip() and r[i].strip() not in ["--", "NA", "N/A"]:
                    depts.add(r[i].strip())
            for i in a_idx:
                if i < len(r) and r[i].strip() and r[i].strip() not in ["--", "NA", "N/A"]:
                    agencies.add(r[i].strip())
            for i in s_idx:
                if i < len(r) and r[i].strip() and r[i].strip() not in ["--", "NA", "N/A"]:
                    schemes.add(r[i].strip())
            for i in st_idx:
                if i < len(r) and r[i].strip() and r[i].strip() not in ["--", "NA", "N/A"]:
                    statuses.add(r[i].strip())

print("ALL EXTRACTED DEPTS:", sorted(list(depts)))
print("\nALL EXTRACTED AGENCIES:", sorted(list(agencies)))
print("\nALL EXTRACTED SCHEMES:", sorted(list(schemes)))
print("\nALL EXTRACTED STATUSES / REMARKS:", sorted(list(statuses)))
