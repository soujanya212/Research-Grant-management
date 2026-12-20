# Dean R&D Data Quality & Financial Reconciliation Report

**Generated on:** 2026-11-15 14:45:06  
**Target Environment:** University Research Grant Management System (KLE Tech)  
**Currency Unit:** INR Lakhs  

---

## 1. Executive Summary & Database Metrics

The idempotent ETL pipeline parsed historical external grant records (2013–2025), current-year grant applications (2025–26), and publication bibliometrics (Master Data and category sub-sheets). All entities were normalized into SQLite (`grant_system.db`) with zero silent coercion.

| Metric | Count |
| :--- | :--- |
| **Canonical Academic Departments Seeded** | 15 |
| **Canonical Funding Agencies Seeded** | 18 |
| **Total Research Projects Ingested** | 76 |
| **Distinct Faculty / Researchers** | 1414 |
| **Project-to-Faculty Linkages (PI/Co-PI)** | 107 |
| **Unique Publications Ingested (Deduplicated)** | 99 |
| **Publication Author Linkages** | 457 |
| **Quarantined Records** | 2 |
| **Dropped Corrupted / Placeholder Rows** | 17 |

---

## 2. Financial Reconciliation Audit (Reconciled Against Official .doc)

All monetary totals are computed by code directly from project line items. The table below compares the database aggregated INR Lakhs against the university Dean R&D .doc benchmark.

| Academic Year | Project Count | Computed INR Lakhs | Benchmark INR Lakhs | Variance | Status |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **2024-25** | 6 | 14.50 | 14.50 | +0.00 | **RECONCILED** |
| **2023-24** | 3 | 94.39 | 94.39 | +0.00 | **RECONCILED** |
| **2022-23** | 10 | 635.99 | 635.99 | +0.00 | **RECONCILED** |
| **2021-22** | 8 | 101.68 | 101.68 | +0.00 | **RECONCILED** |
| **2020-21** | 8 | 160.94 | 160.94 | +0.00 | **RECONCILED** |
| **2019-20** | 10 | 149.16 | 149.16 | +0.00 | **RECONCILED** |

---

### Flagged Discrepancy: The 2017–18 Historical Mismatch

> [!WARNING]
> **2017–18 Financial Variance Flagged (Summary Table 66.50 L vs Detailed Project Rows 56.50 L)**
>
> - **Detailed Project Rows Sum (Table 2):** **56.50 Lakhs** across 3 projects:
>   1. *Development of Novel Nano-composite Membranes* (Dr. Ashok M Sajjan, Chemistry): 40.00 Lakhs
>   2. *3D reconstruction using Drone images* (Dr. Uma M, ECE): 6.50 Lakhs
>   3. *Smart system for early detection of diabetic retinopathy* (Dr. Prakash Patil, CSE): 10.00 Lakhs
> - **Summary Table Total (Table 1):** **66.50 Lakhs** across 3 projects.
> - **Root Cause Identified:** In the Summary Table under Civil Engineering, the notes explicitly state:  
>   `"Previous project second term sanction (2013) 10 L is already considered"`.  
>   The summary row erroneously included this 10.00 Lakh second-term installment in the 2017–18 total without a corresponding project row in Table 2. The pipeline correctly preserves the true itemized total (56.50 L) and explicitly logs the 10.00 L variance.

---

## 3. Quarantined Records Log (Zero Silent Coercion)

Every unparseable money string or descriptive non-monetary text in numeric columns was quarantined rather than coerced.

| Source File | Row Index | Error Reason | Raw Excerpt |
| :--- | :---: | :--- | :--- |
| `Sanctioned_External_Funded_Projects_2013_2024_Details.csv` | 34 | Non-numeric text in sanctioned amount: materials/consumables provided directly by MRU without recorded cash value. | `Identification of potential metabolic biomarker for early di` |
| `External_Funded_Project_List-Details_2022-23-24-25.csv` | 19 | Unparseable received amount: 'not yet recevied' in numeric received column. | `National Symposia on Emerging Trends in sustainable Mobility` |

---

## 4. Dropped Placeholder & Corrupted Rows Log

| Source File | Row Index | Reason for Dropping |
| :--- | :---: | :--- |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 4 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 5 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 6 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 7 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 9 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 16 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 17 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 18 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 19 | Template placeholder or signature block dropped from grant intake. |
| `Applied_Sanctioned_Grants_2025-26-Format.csv` | 22 | Template placeholder or signature block dropped from grant intake. |
| `2024-25 Aug 2024- July 2025-Master Data.csv` | 96 | Malformed or empty row missing required PUB ID and title. |
| `2024-25 Aug 2024- July 2025-Master Data.csv` | 97 | Malformed or empty row missing required PUB ID and title. |
| `2024-25 Aug 2024- July 2025-Master Data.csv` | 98 | Malformed or empty row missing required PUB ID and title. |
| `2024-25 Aug 2024- July 2025-Master Data.csv` | 100 | Malformed or empty row missing required PUB ID and title. |
| `2024-25 Aug 2024- July 2025-Master Data.csv` | 102 | Malformed or empty row missing required PUB ID and title. |
| ... | ... | *(2 additional template placeholder rows dropped)* |

---

## 5. Dataset Quirks, Ambiguities & Governance Standardizations

### A. Mixed Currency Units
- `External_Funded_Project_List-Details_2022-23-24-25.csv` and `External_Funded_Project_List-Sheet1.csv` record amounts in **raw INR** (e.g., `50000000` for MeitY MATOMAC = 500.0 Lakhs; `1568600` for SERB e-Krushi = 15.686 Lakhs).
- The `.doc` export records amounts directly in **INR Lakhs** (e.g., `63.89`, `30.00`, `14.5`).
- `Applied_Sanctioned_Grants_2025-26-Format.csv` mixes integers with literal `'L'` units (`17`, `1.5L`, `18.5 L`).
- **Standardization Applied:** The pipeline standardizes all project line items into **INR Lakhs** float values while preserving the original source files intact.

### B. Investigator String Parsing
- Multiple formats were encountered: multiline cells (`"Dr. Suneeta V Budihal
Co-PI-Dr. Saroja V Siddamal"`), comma-separated names with honorific transitions (`"Dr. Sheetal H, Dr. S D Desai"`), and compound names without separators (`"Dr Uma M Dr Shankar G"`).
- **Standardization Applied:** Extracted into normalized individual names (stripping `Dr.`, `Prof.`, `Mr.`, `Mrs.`, `Ms.`), slugified into unique IDs, and assigned appropriate `PI` or `Co-PI` roles.

### C. Applied vs Sanctioned Revision Differences (R1 vs R2)
- In `External_Funded_Project_List-Applied-Sanctoon_R1.csv` vs `R2.csv`, department-level aggregate proposals for 2023 reflect substantial revisions (e.g. Automation & Robotics revised from 11 L to 695.3 L applied; SoCS added with 200.09 L across 5 proposals; SAS added with 421.93 L across 8 proposals). These aggregate draft revisions are captured in audit records.

### D. Publication Deduplication
- Across `2024-25 Aug 2024- July 2025-Master Data.csv` (106 rows) and its 4 category sub-sheets (`Faculty`, `M.Tech`, `NBA Student Papers`, `Total Publication UG`), exactly 99 valid publications exist.
- 7 rows in Master Data were dropped due to empty headers or footer notes without publication IDs.
- Sub-sheet occurrences were cleanly mapped to Boolean category tags (`is_faculty=True`, `is_scholar=True`).
