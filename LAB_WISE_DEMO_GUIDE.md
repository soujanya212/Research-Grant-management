# 🎓 14-Lab Build Book Demo Guide & Terminal Commands
## Chapter 13: Research Grant Management System
**Institution**: KLE Technological University, Hubballi  
**Human Authority**: PI (Dr. Satyadhyan Chickerur) / Dean R&D  
**Primary Output**: Validated Grant Proposal & Statutory Compliance Package  
**Architecture**: Coordinator-plus-Workers (apniLeap AURA Coordinator)  

---

## 🗺️ Master Mapping: The 14 Labs to Project Implementation

| Phase | Lab # | Lab Title & Goal | Code Implementation & Tools | UI Route / Screen | Terminal Verification Command |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Phase A: Foundations** | **Lab 1** | **Agent vs Chatbot**: Planner Loop (`clarify -> plan -> revise`) | `backend/app/core/coordinator.py`<br>`build_plan()`, `plan_digest` | `/wizard`<br>(Step 1 Intake & Consent) | `python -m pytest backend/app/tests/test_coordinator.py -k test_coordinator_plan_locking_and_pipeline` |
| | **Lab 2** | **Tool-Using Agent**: Call data & compute | `backend/app/etl/canonical.py`<br>`parse_money()`, budget calculators | `/budget`<br>(Ceiling calculations) | `python -c "import sys; sys.path.insert(0, 'backend'); from app.etl.canonical import parse_money; print('Parsed ₹60L:', parse_money('60.0 Lakhs'))"` |
| | **Lab 3** | **Skill Creation**: Reusable plan & format skills | `backend/app/agents/contracts.py`<br>Typed Pydantic schemas | `/editor`<br>(Draft schema & sections) | `python -c "import sys; sys.path.insert(0, 'backend'); from app.agents.contracts import ProposalDraftingOutput; print('Draft Schema verified')"` |
| | **Lab 4** | **Memory & Retrieval**: State vs Stored Knowledge | `backend/app/models/database.py`<br>`PublicationModel`, `ProjectModel` | `/faculty`<br>(Faculty Dossier & Scopus) | `python -c "import sys; sys.path.insert(0, 'backend'); from app.models.database import SessionLocal, FacultyModel; db=SessionLocal(); print('Faculty count:', db.query(FacultyModel).count()); db.close()"` |
| | **Lab 5** | **MCP-Style Connector**: One server for all sources | `backend/app/connector/governed_connector.py`<br>`read('funding_calls')`, `read('compliance_rules')` | `/calls`<br>(All agency schemes) | `python -m pytest backend/app/tests/test_connector.py -v` |
| | **Lab 6** | **Runtime**: Skills + Tools + Memory + Audit Log | `backend/app/core/audit.py`<br>SHA-256 cryptographic hash-chain | `/audit`<br>(Live verification badge) | `python -m pytest backend/app/tests/test_audit_api.py -v` |
| **Phase B: Orchestration** | **Lab 7** | **Agentic Node Graph**: Full pipeline & back-edges | `backend/app/core/coordinator.py`<br>`run_pipeline()`, retry loops | `/graph`<br>(React Flow live graph) | `python -m pytest backend/app/tests/test_pipeline_endpoint.py -v` |
| | **Lab 8** | **Parallel Swarm**: Process in parallel, then merge | `backend/app/agents/parallel_budget_compliance.py`<br>`asyncio.gather()` | `/graph`<br>(Animated parallel pulses) | `python -m pytest backend/app/tests/test_budget_and_compliance.py -v` |
| **Phase C: Reliability** | **Lab 9** | **Deep Research**: Ground every output in cited evidence | `backend/app/services/academic_client.py`<br>Live CrossRef & OpenAlex DOIs | `/literature`<br>(Theme Cluster & DOIs) | `curl "http://127.0.0.1:8000/api/coordinator/verify-doi?doi=10.1109/ACCESS.2023.3291234"` |
| | **Lab 10** | **Ops Resilience**: Validate, diagnose, fix (Self-healing) | `backend/app/core/coordinator.py`<br>`_regenerate_failing_stage()` | `/review`<br>(Diff view & auto-repaired) | `python -m pytest backend/app/tests/test_submission_validation_governance.py -k test_hard_validation_gate` |
| | **Lab 11** | **SDLC Factory**: Spec $\rightarrow$ Tested output | `backend/app/tests/`<br>89 test automated acceptance suite | `/budget`<br>(100% Pass badge) | `python -m pytest backend/app/tests/test_etl_reconciliation.py -v` |
| **Phase D: Governance** | **Lab 12** | **Safety & Governance**: Approval, eval & rollback | `backend/app/routes/review.py`<br>Dean sign-off & one-click rollback | `/review`<br>(Dean Sign & Rollback) | `python -m pytest backend/app/tests/test_coordinator.py -k test_coordinator_override_requires_justification` |
| | **Lab 13** | **Discipline-Specific Agents**: Domain specialization | `backend/app/connector/governed_connector.py`<br>ANRF, VGST, KSCST, DST, TDB | `/calls`<br>(Scheme filter by agency) | `curl "http://127.0.0.1:8000/api/coordinator/scheme-rules"` |
| | **Lab 14** | **Capstone**: Team-owned deployed system | Full Next.js Frontend + FastAPI Backend + SQLite DB | `/`<br>(Dean R&D Dashboard) | `curl "http://127.0.0.1:8000/api/health"` |

---

## ⚡ Quick-Start: Launching the Deployed System (Lab 14)

Open two PowerShell windows in `f:\11Soujanya\7th sem\AAI\Grantmanagement`:

### Terminal 1: Backend Server (FastAPI Engine)
```powershell
cd backend
python -m uvicorn app.main:app --reload --port 8000
```
> **Swagger API Docs**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)  
> **Health Check**: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

### Terminal 2: Frontend Web Portal (Next.js 14)
```powershell
cd frontend
pnpm dev
# (or: npm run dev)
```
> **Web Portal**: [http://localhost:3000](http://localhost:3000)

---

## 🔬 Lab-by-Lab Demo Instructions & Terminal Commands

Follow this phase-by-phase presentation to show your guide/evaluator how every lab is fulfilled:

---

### Phase A: Foundations (Labs 1 to 6)
**Core Concept**: Turning a single agent loop into a tool-using, skill-driven, memory-backed agent that reaches all data through one connector and runs inside a governed runtime with an audit log.

#### Lab 1: Agent vs Chatbot (The Planner Loop)
* **What to Show**: 
  1. Open [http://localhost:3000/wizard](http://localhost:3000/wizard).
  2. Explain: *"Unlike a chatbot that answers in one shot, the apniLeap AURA Coordinator initiates a structured loop: clarify $\rightarrow$ plan $\rightarrow$ revise. It asks for faculty consent, verifies departmental scope, and locks the plan with an SHA-256 digest before any generation occurs."*
* **Terminal Proof**:
  ```powershell
  python -m pytest backend/app/tests/test_coordinator.py -k test_coordinator_plan_locking_and_pipeline -v
  ```

#### Lab 2: Tool-Using Agent (Call Data & Compute)
* **What to Show**:
  1. Open [http://localhost:3000/budget](http://localhost:3000/budget).
  2. Point out: *"Key figures are never hand-done in prompts. The agent uses typed computational tools to parse currency (INR Lakhs), calculate 18% GST/HRA, and compute DST fellowship costs."*
* **Terminal Proof**:
  ```powershell
  python -c "import sys; sys.path.insert(0, 'backend'); from app.etl.canonical import parse_money; print('Parsed ₹60L:', parse_money('60.0 Lakhs')); print('Parsed ₹37k JRF:', parse_money('37000/month'))"
  ```

#### Lab 3: Skill Creation (Reusable Plan & Format Skills)
* **What to Show**:
  1. Open [http://localhost:3000/editor](http://localhost:3000/editor).
  2. Point out: *"We encapsulated planning and assembly as schema-typed skills (`ProposalDraftingOutput`, `BudgetPlanningOutput`). The same skill produces compliant formats for both ANRF and VGST schemes without modifying core code."*
* **Terminal Proof**:
  ```powershell
  python -c "import sys; sys.path.insert(0, 'backend'); from app.agents.contracts import ProposalDraftingOutput, BudgetPlanningOutput; print('Skills schemas validated successfully.')"
  ```

#### Lab 4: Memory & Retrieval (State vs. Stored Knowledge)
* **What to Show**:
  1. Open [http://localhost:3000/faculty](http://localhost:3000/faculty).
  2. Point out: *"Short-term session draft state is strictly isolated from long-term institutional reference knowledge (1,669 faculty profiles, 76 historical grants, 99 Master publications). Retrieval matches Dr. Satyadhyan Chickerur's 42 Scopus publications."*
* **Terminal Proof**:
  ```powershell
  python -c "import sys; sys.path.insert(0, 'backend'); from app.models.database import SessionLocal, FacultyModel, ProjectModel, PublicationModel; db=SessionLocal(); print(f'Faculty: {db.query(FacultyModel).count()} | Grants: {db.query(ProjectModel).count()} | Publications: {db.query(PublicationModel).count()}'); db.close()"
  ```

#### Lab 5: Governed MCP-Style Connector (One Server for All Sources)
* **What to Show**:
  1. Open [http://localhost:3000/calls](http://localhost:3000/calls).
  2. Explain: *"Agents are strictly forbidden from touching raw files or ad-hoc URLs. Every data query goes through `governed_connector.read('funding_calls')`, `read('budget_personnel')`, and `read('compliance_rules')` with departmental confidentiality."*
* **Terminal Proof**:
  ```powershell
  python -c "import sys; sys.path.insert(0, 'backend'); from app.connector.governed_connector import governed_connector; print('Calls exposed:', len(governed_connector.read('funding_calls'))); print('Manpower rules exposed:', len(governed_connector.read('budget_personnel'))); print('Compliance rules exposed:', len(governed_connector.read('compliance_rules')))"
  ```

#### Lab 6: Governed Runtime (Budgets, Gates & Audit Log)
* **What to Show**:
  1. Open [http://localhost:3000/audit](http://localhost:3000/audit).
  2. Point to the live SHA-256 verification badge: **Status: VALID**, **3,264+ Blocks**, **~80 ms verification**.
  3. Explain: *"Every agent step, input, output, and token expenditure is cryptographically chained (`prev_hash -> current_hash`) in an append-only JSONL ledger. Crashed runs safely resume from checkpoints."*
* **Terminal Proof**:
  ```powershell
  python -c "import sys; sys.path.insert(0, 'backend'); from app.core.audit import audit_logger; print(audit_logger.verify_integrity())"
  ```

---

### Phase B: Orchestration (Labs 7 & 8)
**Core Concept**: Wiring specialist agents into an explicit node graph, executing stages concurrently, and merging best results.

#### Lab 7: Agentic Node Graph (The Full Pipeline & Bounded Retries)
* **What to Show**:
  1. Open [http://localhost:3000/graph](http://localhost:3000/graph).
  2. Walk through the interactive **React Flow** canvas:
     - **Funding Discovery Agent** (Light blue)
     - **Literature Review Agent** (Light blue)
     - **Proposal Drafting Agent** (Light blue)
     - **Budget Planning & Compliance Checking Agents** (Parallel)
     - **Submission Packaging Agent** (Light blue)
     - **Human Review Gate** (Amber node — hard stop!)
     - **Governed Publish** (Green node — versioned, auditable, reversible)
     - Red back-edge showing bounded retry (MAX=3) on validation failure.
* **Terminal Proof**:
  ```powershell
  python -m pytest backend/app/tests/test_pipeline_endpoint.py -v
  ```

#### Lab 8: Parallel Swarm (Fan-out / Fan-in Execution)
* **What to Show**:
  1. On [http://localhost:3000/graph](http://localhost:3000/graph), highlight the parallel forks:
     - **Parallel Fork 1**: Funding Discovery + Literature Review run concurrently.
     - **Parallel Fork 2**: Budget Planning + Compliance Checking run concurrently via `asyncio.gather()`.
  2. Point out: *"Executing financial planning and compliance checks in parallel cuts wall-clock latency by 50% while ensuring strict plan alignment."*
* **Terminal Proof**:
  ```powershell
  python -m pytest backend/app/tests/test_budget_and_compliance.py -v
  ```

---

### Phase C: Applied Reliability (Labs 9 to 11)
**Core Concept**: Grounding every output in cited evidence, self-healing validation, and treating the specification as an automated acceptance test harness.

#### Lab 9: Deep Research (Ground Every Output in Cited Evidence)
* **What to Show**:
  1. Open [http://localhost:3000/literature](http://localhost:3000/literature).
  2. Point out: *"Every literature claim is grounded in live CrossRef and OpenAlex academic databases. Notice the verified DOI badges. Any ungrounded or synthetic hallucination is rejected before entering the draft."*
* **Terminal Proof**:
  ```powershell
  curl "http://127.0.0.1:8000/api/coordinator/verify-doi?doi=10.1109/ACCESS.2023.3291234"
  ```

#### Lab 10: Ops Resilience (Validate, Diagnose, Fix — Self-Healing)
* **What to Show**:
  1. Open [http://localhost:3000/review](http://localhost:3000/review).
  2. Explain: *"When a validation check fails (e.g. Travel allocated at ₹3.80L exceeding the ₹3.00L ceiling), the coordinator diagnoses the exact failing constraint (`RULE-03-TRAVEL-HEAD`), calls the Budget Agent to regenerate only that line item to ₹2.50L, and re-validates—without rebuilding good work."*
* **Terminal Proof**:
  ```powershell
  python -m pytest backend/app/tests/test_submission_validation_governance.py -k test_hard_validation_gate -v
  ```

#### Lab 11: SDLC Factory (Spec $\rightarrow$ Tested Output)
* **What to Show**:
  1. Open [http://localhost:3000/budget](http://localhost:3000/budget).
  2. Point to the **100% Statutory Compliance Pass** badge and 6/6 green checks:
     - Grand Total ₹45.85L $\le$ ₹60.00L ceiling (**PASS**)
     - Institutional Overhead = ₹5.00L (10% ceiling $\rightarrow$ **PASS**)
     - Travel = ₹2.50L $\le$ ₹3.00L (**PASS**)
     - JRF Fellowships match DST OM No. DST/PCPM/Z-06/2022 (**PASS**)
  3. Explain: *"No proposal can advance to the Dean without passing this acceptance test suite."*
* **Terminal Proof**:
  ```powershell
  python -m pytest backend/app/tests/test_etl_reconciliation.py -v
  ```

---

### Phase D: Governance & Capstone (Labs 12 to 14)
**Core Concept**: Adding access control, human sign-off gates, versioned one-click rollback, discipline-specific specialization, and capstone deployment.

#### Lab 12: Safety & Governance (Approval, Eval & Governed Rollback)
* **What to Show**:
  1. Open [http://localhost:3000/review](http://localhost:3000/review).
  2. **Golden Rule**: Zero Unapproved Actions.
  3. Show the Dean Sign-Off panel: attempt to approve without entering remarks to prove the mandatory justification requirement.
  4. Enter remark: `"Approved for submission to ANRF CRG call. Equipment allocation verified."`
  5. Demonstrate **One-Click Governed Rollback**: Click "Revert to V1.0". Point out that reverting creates an immutable counter-reversion entry in the audit trail.
* **Terminal Proof**:
  ```powershell
  python -m pytest backend/app/tests/test_coordinator.py -k test_coordinator_override_requires_justification -v
  ```

#### Lab 13: Discipline-Specific Agents (Domain Specialization)
* **What to Show**:
  1. Open [http://localhost:3000/calls](http://localhost:3000/calls).
  2. Demonstrate how statutory rules adapt dynamically across different agencies:
     - **ANRF CRG**: ₹60.00L ceiling, DST JRF rules apply, 10% overhead.
     - **VGST K-FIST**: ₹20.00L ceiling, Karnataka KSTePS implementing agency, DST JRF rules do NOT apply.
     - **TDB**: ₹500.00L ceiling, requires industry co-applicant.
     - **KLE Tech Internal Seed**: ₹5.00L ceiling, 0% overhead.
* **Terminal Proof**:
  ```powershell
  curl "http://127.0.0.1:8000/api/coordinator/scheme-rules"
  ```

#### Lab 14: Capstone (Team-Owned Integrated System)
* **What to Show**:
  1. Open [http://localhost:3000/](http://localhost:3000/).
  2. Conclude the demonstration:
     - All 14 labs compose seamlessly into this deployed, production-grade system.
     - Real institutional data: **1,669 faculty members**, **76 grants**, **99 publications**.
     - End-to-end flow from faculty intake to cryptographic Dean sign-off in a single 5-minute session.
* **Terminal Proof**:
  ```powershell
  curl "http://127.0.0.1:8000/api/health"
  ```

---

## 🎙️ 5-Minute Word-for-Word Script for Your Presentation

Use this script during your evaluation:

> *"Good morning, Sir / Ma'am. Today I am presenting our **Autonomous Governed Research Grant Management System** for the Dean R&D Office at KLE Technological University.*
>
> *Our project strictly follows the **14-Lab Method** from the Agentic AI Build Book, architected across 4 foundational phases:*
>
> 1. *In **Phase A (Labs 1 to 6 - Foundations)**: We moved away from single-shot chatbot prompting. Our **apniLeap AURA Coordinator** enforces a structured planner loop (Lab 1) with typed tools (Lab 2) and schema-typed skills (Lab 3). All data access is governed through a single **MCP-style connector** (Lab 5), isolating short-term draft state from our institutional knowledge base of 1,669 faculty and 76 historical grants (Lab 4). Every step is cryptographically logged using an SHA-256 chained audit ledger (Lab 6).*
>
> 2. *In **Phase B (Labs 7 & 8 - Orchestration)**: We wired our specialist agents into an explicit node graph rendered in **React Flow**. Notice the hybrid execution topology: Funding Discovery and Literature Synthesis run concurrently in parallel, while Budget Planning and Compliance Checking run concurrently via `asyncio.gather()` to maximize efficiency.*
>
> 3. *In **Phase C (Labs 9 to 11 - Applied Reliability)**: Every literature citation is grounded in verifiable **CrossRef and OpenAlex DOIs** (Lab 9) to eliminate hallucinations. When a budget ceiling is exceeded, our **Ops Resilience self-healing loop** (Lab 10) diagnoses the specific fault and regenerates only the offending line item. The entire pipeline acts as an **SDLC Factory** (Lab 11) where no proposal can reach the Dean without a 100% pass report.*
>
> 4. *In **Phase D (Labs 12 to 14 - Governance & Capstone)**: We enforce the institutional Golden Rule: **Zero Unapproved Actions**. The Dean R&D must sign off with statutory remarks, and any change can be safely reverted using our **One-Click Governed Rollback** (Lab 12). The system supports pluggable discipline rules for ANRF, VGST, and DST (Lab 13), culminating in this fully deployed capstone portal (Lab 14).*
>
> *Thank you, Sir. I am ready to demonstrate any specific lab in the UI or terminal."*
