# 🚀 Dean R&D Grant Management System - Live Demo Commands & Run Guide

**Project**: Autonomous Governed Multi-Agent Research Grant Orchestration Engine  
**Institution**: KLE Technological University, Hubballi  
**Target Platform**: Windows (PowerShell / Command Prompt)  
**Quick Access URLs**:
- **Frontend Portal**: [http://localhost:3000](http://localhost:3000)
- **FastAPI Backend Swagger**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **Health Check API**: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

---

## ⚡ Quick Start: 2-Terminal Command Cheat Sheet

Open **two separate PowerShell terminal windows** in the project root: `F:\11Soujanya\7th sem\AAI\Grantmanagement`

### Terminal 1: Backend Server (FastAPI + SQLite Engine)
```powershell
# Navigate to backend directory and start Uvicorn
cd backend
python -m uvicorn app.main:app --reload --port 8000
```
> *(Alternative from root directory)*:
> ```powershell
> python -m uvicorn app.main:app --reload --port 8000 --app-dir backend
> ```
*Expected output*: `Application startup complete. Uvicorn running on http://127.0.0.1:8000`

---

### Terminal 2: Frontend Web Portal (Next.js 14 + Tailwind + React Flow)
```powershell
# Navigate to frontend directory and start Next.js dev server
cd frontend
pnpm dev
# (or if using npm): npm run dev
```
*Expected output*: `Ready in 1500ms on http://localhost:3000`

---

## 🔍 Pre-Demo Sanity & Verification Commands (Optional)

Run these quick one-liners in PowerShell to verify database counts and audit chain before presenting:

### 1. Verify Database Entity Counts (1,669 Faculty / 76 Grants / 99 Publications)
```powershell
python -c "import sys; sys.path.insert(0, 'backend'); from app.models.database import SessionLocal, FacultyModel, ProjectModel, PublicationModel; db=SessionLocal(); print(f'Faculty: {db.query(FacultyModel).count()} | Grants: {db.query(ProjectModel).count()} | Publications: {db.query(PublicationModel).count()}'); db.close()"
```
*Expected Output*: `Faculty: 1669 | Grants: 76 | Publications: 99`

### 2. Verify Live Cryptographic SHA-256 Audit Trail
```powershell
python -c "import sys; sys.path.insert(0, 'backend'); from app.core.audit import audit_logger; res=audit_logger.verify_integrity(); print(f'Audit Valid: {res[\"valid\"]} | Blocks: {res[\"entries_checked\"]} | Time: {res[\"verification_duration_ms\"]}ms | Speed: {res[\"blocks_per_second\"]} blocks/sec')"
```
*Expected Output*: `Audit Valid: True | Blocks: 3264 | Time: ~80ms | Speed: ~38,000 blocks/sec`

### 3. Re-run Idempotent ETL (Only if you need to fresh-seed the DB)
```powershell
python backend/app/etl/etl_pipeline.py
```

### 4. Run Core Unit & Reconciliation Tests (Fast Check)
```powershell
python -m pytest backend/app/tests/test_etl_reconciliation.py backend/app/tests/test_audit_api.py -v
```
*Expected Output*: `12 passed in ~1.5s`

---

## 🎬 5-Minute Live Demo Script & Click-Through Checklist

Open your browser to **[http://localhost:3000](http://localhost:3000)** and follow this exact sequence:

```
+-------------------------------------------------------------------------------+
| TIME        | ROUTE / URL             | WHAT TO DO & SAY                              |
+-------------------------------------------------------------------------------+
| 0:00 - 0:45 | /                       | Institutional Dashboard & Reconciled KPIs     |
| 0:45 - 1:30 | /calls                  | Funding Calls Explorer & 98% Match Score      |
| 1:30 - 2:30 | /wizard -> /graph       | New Proposal Wizard & React Flow Agent Graph  |
| 2:30 - 3:15 | /literature -> /editor  | Live DOI Verification & AI Markdown Editor    |
| 3:15 - 4:00 | /budget                 | Statutory Budget Ceilings & Hard Gate Pass    |
| 4:00 - 4:40 | /review                 | Dean Sign-Off Gate & One-Click Rollback       |
| 4:40 - 5:00 | /audit                  | Cryptographic Hash Chain & CSV Export         |
| Bonus       | /faculty                | Faculty Dossier (Dr. Satyadhyan Chickerur)    |
+-------------------------------------------------------------------------------+
```

### Detailed Screen-by-Screen Guide:

#### 1. Dashboard (`http://localhost:3000/`) — [0:00 – 0:45]
* **What to show**:
  - Point to the KPI cards: **76 Total Grants**, **₹2,418.5 Lakhs Total Sanctioned**, **1,669 Active Faculty Members**, **99 Master Publications**, **100% Statutory Compliance Pass**.
  - Show the Sanctioned Amount by Agency chart (DST, ANRF, VGST, KSCST, MeitY).
  - Point out that all figures strictly follow Indian currency standard in **INR Lakhs (₹)**.
* **Talking Point**:
  > *"Welcome to the Autonomous Governed Research Grant Management System at KLE Technological University. Our institution manages over 1,600 faculty across 12 engineering and science departments. The dashboard reconciles live data with zero unapproved actions."*

#### 2. Funding Calls Explorer (`http://localhost:3000/calls`) — [0:45 – 1:30]
* **What to show**:
  - In the search bar, type `ANRF` or filter by `Artificial Intelligence & HPC`.
  - Highlight the top card: **ANRF Core Research Grant (CRG)** with a **98% Match Score** for PI **Dr. Satyadhyan Chickerur**.
  - Click the **"Why Matched?"** button/modal: show the deterministic alignment breakdown (42 indexed Scopus papers in HPC, previous SERB grant completion, zero pending Utilisation Certificates).
  - Note the deadline tracking and badge showing active vs. closed calls.
* **Talking Point**:
  > *"The system actively tracks national calls from ANRF, DST, and VGST. Notice the 98% match for Dr. Chickerur based on verified publication history and prior project closure without financial liabilities."*

#### 3. New Proposal Wizard & Live Agent Graph (`http://localhost:3000/wizard` $\rightarrow$ `/graph`) — [1:30 – 2:30]
* **What to show**:
  - Open `/wizard`. Select PI: **Dr. Satyadhyan Chickerur**. Select Scheme: **ANRF CRG**.
  - Check the mandatory **Faculty Consent & Data Policy** checkbox.
  - Click **"Launch Multi-Agent Pipeline"** and navigate to `/graph`.
  - Point out the **React Flow** interactive canvas:
    - **Literature Specialist** and **Budget Planning Agent** running concurrently.
    - Animated pulses demonstrating parallel stage execution.
    - Amber-pulsing **Human-in-the-Loop Review Gate** node that blocks unapproved submissions.
    - Open the **Live Agent Logs Drawer** to inspect real-time agent thought streams and token execution times.
* **Talking Point**:
  > *"Our coordinator engine executes a hybrid topology: discovery and literature synthesis run in parallel, while financial reconciliation and compliance checks run against statutory rules before reaching the mandatory Dean R&D review gate."*

#### 4. Literature & Split Proposal Editor (`http://localhost:3000/literature` $\rightarrow$ `/editor`) — [2:30 – 3:15]
* **What to show**:
  - Visit `/literature`: Show the **Theme Cluster Map** and verified DOI checkmarks.
  - Emphasize that citations are validated against live **CrossRef** and **OpenAlex** APIs—guaranteeing zero synthetic AI hallucinations.
  - Visit `/editor`: Show the split markdown view. Point out the amber **DRAFT** watermark badge and interactive citation hover popovers.
* **Talking Point**:
  > *"Every citation in the narrative is verified against CrossRef/OpenAlex DOIs. The split editor provides Dean R&D and PIs full visibility into AI-composed sections with provenance links."*

#### 5. Budget Reconciliation & Hard Gate (`http://localhost:3000/budget`) — [3:15 – 4:00]
* **What to show**:
  - Highlight the itemized budget: **Grand Total: ₹45.85 Lakhs** (within ₹60.00 Lakhs ANRF ceiling).
  - Show the statutory compliance breakdown:
    - **Travel**: ₹2.50 Lakhs (Limit: ₹3.00 Lakhs $\rightarrow$ **PASS**)
    - **Overhead**: ₹5.00 Lakhs (Limit: 10% / ₹6.00 Lakhs $\rightarrow$ **PASS**)
    - **Manpower**: JRF Fellowship strictly matches DST Office Memorandum `OM No. DST/PCPM/Z-06/2022` (₹37,000/month + 18% HRA $\rightarrow$ **PASS**).
  - Open the **Compliance Checklist**: 6/6 rules green. Open the **Evidence Drawer** showing quotations and statutory references.
* **Talking Point**:
  > *"Financial compliance is deterministic, not generative. The system validates line items against official agency ceilings and DST manpower OM rates. The submission is 100% compliant and ready for institutional sign-off."*

#### 6. Review Gate & Governed Rollback (`http://localhost:3000/review`) — [4:00 – 4:40]
* **What to show**:
  - Side-by-side diff view (V1.0 Draft vs. V1.1 Reconciled).
  - Attempt to click **"Approve & Sign"** without entering a justification comment: show the validation alert requiring a formal sign-off reason.
  - Enter comment: `"Approved for ANRF CRG submission. Instrumentation verified."` and click **Approve**.
  - Show the **Version History Drawer** and demonstrate **One-Click Governed Rollback** to V1.0, noting that reverting creates an immutable counter-reversion entry in the audit trail.
* **Talking Point**:
  > *"Institutional Golden Rule: Zero Unapproved Actions. The Dean must explicitly sign off with statutory remarks. If any query arises, a one-click rollback safely restores the prior version while preserving full audit history."*

#### 7. Audit Trail & Cryptographic Verification (`http://localhost:3000/audit`) — [4:40 – 5:00]
* **What to show**:
  - Open `/audit`. Point to the live SHA-256 hash-chain verification badge:
    - **Status**: `VALID` (Green shield)
    - **Total Blocks**: `3,264+`
    - **Verification Duration**: `~80 ms`
    - **Throughput**: `~38,000 blocks/sec`
  - Click **"Export CSV"** to demonstrate instant compliance reporting for external auditors (CAG/NAAC).
* **Talking Point**:
  > *"Every proposal edit, budget adjustment, and Dean approval is cryptographically chained via SHA-256 hashes (`prev_hash -> current_hash`). Over 3,200 blocks are verified in 80 milliseconds, rendering the record completely tamper-evident."*

#### 8. Bonus Screen: Faculty Research Dossier (`http://localhost:3000/faculty`)
* **What to show**:
  - Search `Satyadhyan Chickerur` or `Siddamal`.
  - View Scopus publications, research areas word-cloud, historical grant success rate, and active matched funding calls.

---

## 🛠️ Live Terminal API Commands (To Show the Evaluator)

If your teacher or external evaluator asks to see live backend endpoints in the terminal:

### Test Live DOI CrossRef/OpenAlex Resolution:
```powershell
curl "http://127.0.0.1:8000/api/coordinator/verify-doi?doi=10.1109/ACCESS.2023.3291234"
```

### Test Scheme Statutory Rules & DST Rates API:
```powershell
curl "http://127.0.0.1:8000/api/coordinator/scheme-rules"
```

### Check Production LLM Safety Status (Rejects Mock in Production):
```powershell
curl "http://127.0.0.1:8000/api/coordinator/llm/status"
```

### Run Funding Call Refresh with Expiry Transition:
```powershell
curl -X POST "http://127.0.0.1:8000/api/coordinator/calls/refresh"
```

### Test Audit Trail Verification via API:
```powershell
curl "http://127.0.0.1:8000/api/audit/verify"
```

---

## 🛑 Troubleshooting & Port Cleanup

If port `8000` or `3000` is already in use when starting up:

### Free Port 8000 (Backend):
```powershell
# PowerShell one-liner to kill any process on port 8000
Get-Process -Id (Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force
```

### Free Port 3000 (Frontend):
```powershell
# PowerShell one-liner to kill any process on port 3000
Get-Process -Id (Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force
```

### Check Running Python / Node Processes:
```powershell
Get-Process python, node -ErrorAction SilentlyContinue
```

---

## 💡 How to Answer the 3 Common Evaluator Questions

### Q1: "Why did you use Docker?"
> *"Docker is provided as an **optional, production deployment container** (using multi-stage builds for Render/AWS) to ensure zero 'works on my machine' issues with SQLite and Python 3.11. For local development and this live demo, the entire stack runs natively and lightweight via Python and Node.js without needing Docker running."*

### Q2: "Where does LangGraph fit, and why did you build a custom coordinator?"
> *"LangGraph is an execution framework for state machines with cyclic agent loops. We intentionally built a **deterministic, human-gated coordinator** for research grants because statutory grant submissions require strict legal compliance gates (Dean sign-off, budget ceiling lockdown, hard rollback) that cannot be left to stochastic graph branching. LangGraph fits naturally as an alternative internal execution runner for the drafting node, but our governed coordinator enforces strict statutory guardrails."*

### Q3: "Can this system work Lab-wise or Department-wise?"
> *"Yes! Every project, publication, and faculty record already has a foreign key to `DepartmentModel` (`department_id`) and faculty designations (e.g. Centre for HPC, Edge Computing Lab). Extending from Department-wise to Lab-wise requires only adding a `lab_id` foreign key and a filter dropdown on the dashboard—a simple 2 to 3 hour configuration with zero architecture change."*
