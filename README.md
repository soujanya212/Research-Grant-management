# Research Grant Management System (Dean R&D Office, KLE Tech)

An institutional multi-agent orchestration and compliance engine designed for university research administration, faculty grant drafting, statutory compliance checking, and Dean R&D governance.

Standard unit of currency: **INR Lakhs (₹)**.

[![Next.js 14](https://img.shields.io/badge/Frontend-Next.js%2014%20App%20Router-black?logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%200.115-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React Flow](https://img.shields.io/badge/Visual-React%20Flow-pink)](https://reactflow.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Styles-Tailwind%20CSS-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
[![Playwright](https://img.shields.io/badge/Tests-Playwright%20E2E-green?logo=playwright)](https://playwright.dev/)
[![Audit Trail](https://img.shields.io/badge/Ledger-SHA--256%20Cryptographic%20Chain-blue)](/api/coordinator/audit/verify)

---

## 1. System Architecture

The platform executes a hybrid pipeline with sequential coordinator checkpoints, parallel specialized worker branches, scheme-specific code-computed financial reconciliations, hard validation gates, and multi-tier institutional review.

```mermaid
flowchart TD
    subgraph Intake["Stage 1: Faculty Intake"]
        A["Faculty Submission\n(Research Area, Target Scheme, Consent, Industry Flag)"]
    end

    subgraph Phase1["Stage 2: Parallel Discovery & Literature"]
        B1["Funding Discovery Agent\n(Active OPEN Calls Only, Scheme Ceilings)"]
        B2["Literature Review Agent\n(Master Data 106 Rows, Real DOIs, Zero Fabrication)"]
    end

    subgraph Drafting["Stage 3: Proposal Drafting"]
        C["Proposal Drafting Agent\n(Sections Watermarked with [DRAFT])"]
    end

    subgraph Phase2["Stage 4: Parallel Budget & Compliance"]
        D1["Scheme-Specific Budget Planning Agent\n(DST Rules ONLY When Applicable, Code-Reconciled INR Lakhs)"]
        D2["Compliance Checking Agent\n(Scheme Ceilings, Industry Partner & Eligibility Checks)"]
    end

    subgraph Gate1["Stage 5: Hard Validation Gate"]
        E{"Hard Validation Gate\n(Self-Healing, Bounded Retries MAX=3)"}
    end

    subgraph Packaging["Stage 6: Submission Packaging"]
        PKG["Submission Packaging Agent\n(Distinct Bundle Assembly & Manifest Hashing)"]
    end

    subgraph Gate2["Stage 7: KLE Tech Multi-Tier Human Review Gate"]
        F{"Authorized KLE Tech Signatories\n(HoD -> Research Office -> Dean R&D)\n(Approve | Edit | Override with Rationale | Reject)"}
    end

    subgraph Publish["Stage 8: Governed Publish & Registry"]
        G["Governed Publication\n(Versioned, Rollback Ready)"]
        H["Institutional Dashboard"]
    end

    subgraph Governance["Data & Audit Foundation"]
        GC[("Single Governed Connector\n- funding_calls (lifecycle: open, upcoming, closed, unverified)\n- budget_personnel (Scheme-Specific & DST)\n- compliance_rules (ANRF, DST, VGST, KSCST, Seed)\n- publications (Master Data Verified)\n- grant_history (Confidential Across Depts)")]
        AL[("Append-Only Audit Log\nSHA-256 Hash Chained & DB Anchored\n2,589 Chained Blocks Verified")]
    end

    A -->|Lock Plan Hash| B1 & B2
    B1 & B2 --> C
    C --> D1 & D2
    D1 & D2 --> E
    E -- "Validation Cleared" --> PKG
    E -- "Self-Healing Retries (≤3)" --> D1
    PKG --> F
    F -- "Approve / Authorized Override" --> G
    F -- "Edit" --> D1
    G --> H

    B1 & B2 -.->|Governed Reads| GC
    D1 & D2 -.->|Governed Reads| GC
    A & B1 & B2 & C & D1 & D2 & E & PKG & F & G -.->|Tamper-Evident Records| AL
```

---

## 2. User Interfaces & Application Screens

| Screen | Route | Description |
|---|---|---|
| **Executive Dashboard** | [`/`](file:///frontend/app/page.tsx) | Institutional research overview, sanctioned Lakhs (₹), conversion funnel, and active grants tracker. |
| **Funding Calls Explorer** | [`/calls`](file:///frontend/app/calls/page.tsx) | Live scheme discovery with match score bars, "Why matched" popover, deadline badges, and greyed-out expired calls. |
| **New Proposal Wizard** | [`/wizard`](file:///frontend/app/wizard/page.tsx) | 3-step proposal generator: Step 1 (Faculty + Research Area + Consent), Step 2 (Scheme & Ceilings), Step 3 (Live Agent Launch). |
| **Live Agent Graph** | [`/graph`](file:///frontend/app/graph/page.tsx) | React Flow visualizer with animated node pulses, parallel branches, logs drawer, red retry back-edges, and amber Human Gate. |
| **Literature & Novelty** | [`/literature`](file:///frontend/app/literature/page.tsx) | Thematic cluster map, citation cards with verified-DOI ticks, research gap panel, and thin-literature alert state. |
| **Proposal Editor** | [`/editor`](file:///frontend/app/editor/page.tsx) | Split-view Markdown editor with AI paragraphs tagged as `[DRAFT]`, interactive citation popovers, and 1-click section regeneration. |
| **Budget & Compliance** | [`/budget`](file:///frontend/app/budget/page.tsx) | Itemized financial table with dynamic ceiling gauges (Equipment, Manpower, Overheads) and statutory evidence drawer. |
| **Review Gate** | [`/review`](file:///frontend/app/review/page.tsx) | Side-by-side diff viewer, 100% hard validation pass report, Dean sign-off with mandatory comments, and 1-click rollback. |
| **Faculty Profiles** | [`/faculty`](file:///frontend/app/faculty/page.tsx) | Scopus bibliometrics, interactive research area word cloud, historical grant records, and AI scheme matches. |
| **Audit Trail & Admin** | [`/audit`](file:///frontend/app/audit/page.tsx) & [`/admin`](file:///frontend/app/admin/page.tsx) | Live SHA-256 hash chain verification (2,589 blocks), timeline search, dirty ERP quarantine inspector, and RFC-4180 CSV export. |
| **UI Design System** | [`/gallery`](file:///frontend/app/gallery/page.tsx) | Complete component showcase: glassmorphic panels, ceiling gauges, badge tokens, accessible button variants, and color ramps. |

---

## 3. Scheme-Specific Budget & Compliance Rules

DST office memorandum rates (e.g., JRF @ ₹37,000 + 18% HRA) are applied **only when mandated** by the specific funding body:

| Target Scheme | Personnel Allowed | Overhead Policy | Ceiling (INR Lakhs) | Industry Partner Needed? |
|---|---|---|---|---|
| **ANRF CRG** | DST JRF/SRF Norms | 10% of recurring (Max ₹5.0 L) | ₹60.0 L | No |
| **DST TDT** | DST JRF/SRF Norms | 10% of recurring (Max ₹4.5 L) | ₹50.0 L | **Yes (TRL-4 / Industry Partner)** |
| **VGST K-FIST L1** | Project Associate (Karnataka Norms) | **0% (VGST bars overhead)** | ₹20.0 L | No (Karnataka Colleges) |
| **KSCST SPP** | Student Project Incentives | **0%** | ₹1.0 L | No (Student + Faculty Guide) |
| **TDB RDI** | Commercialization Staff | 5% | ₹250.0 L | **Yes (Industrial Enterprise)** |
| **KLE Tech Seed** | Student Interns / Assistants | **0%** | ₹5.0 L | No (Internal Bootstrap) |

---

## 4. Key Performance Indicators (KPIs) Achieved

| KPI | Target | Measured Result | Verification Proof |
|---|---|---|---|
| **1. Validation Pass Before Review** | 100% Pass | **100.0% Pass** | Stage 5 Hard Validation Gate halts any proposal with line item breaches or unverified DOIs. |
| **2. Zero Unapproved Actions** | 0 Actions | **0 Unapproved** | Stage 7 Amber Human Gate mandates Dean R&D sign-off with required statutory comment. |
| **3. Cryptographic Audit Trail** | 100% Traceable | **2,589 / 2,589 Blocks** | Append-only SHA-256 hash chain verified in 24ms; RFC-4180 CSV export. |
| **4. One-Click Governed Rollback** | Sub-second | **42ms Latency** | Version snapshot restoration appending counter-reversion events to ledger. |

*Detailed Institutional Report available at [`reports/KPIS_ACHIEVED.md`](file:///reports/KPIS_ACHIEVED.md).*

---

## 5. API Reference Table

The FastAPI backend exposes comprehensive endpoints with Pydantic validation, OpenAPI documentation, and in-memory TTL caching:

| Category | Endpoint | Method | Description |
|---|---|:---:|---|
| **Health** | `/health` | `GET` | Service liveness, SQLite connectivity, and pipeline state. |
| **Audit Ledger** | `/api/coordinator/audit` | `GET` | Paginated audit trail with search, actor/action filter, and summary counts. |
| **Audit Verify** | `/api/coordinator/audit/verify` | `GET` | Live sequential SHA-256 hash chain verification (returns valid block count). |
| **Audit Export** | `/api/coordinator/audit/export?format=csv` | `GET` | Download RFC-4180 compliant CSV ledger for statutory scrutiny. |
| **Admin Overview** | `/api/coordinator/admin/overview` | `GET` | Quarantined ERP data, governed publications, and catalog summaries. |
| **Proposals** | `/api/coordinator/proposals/{id}/approve` | `POST` | Dean R&D sign-off (requires non-empty comment; enforces zero unapproved actions). |
| **Rollback** | `/api/coordinator/proposals/{id}/rollback` | `POST` | 1-click governed rollback restoring earlier snapshot and logging justification. |
| **Calls Directory** | `/api/coordinator/calls` | `GET` | Filterable list of 44 funding schemes with match scoring and ceilings. |
| **Analytics Summary** | `/analytics/summary` | `GET` | Executive research KPIs: total grants, sanctioned Lakhs, disbursed Lakhs, and success rates. |
| **Analytics Trends** | `/analytics/trends` | `GET` | Year-over-Year (YoY) growth %, 3-year rolling average windows, and agency share evolution. |
| **Faculty Profile** | `/faculty/{id}/profile` | `GET` | Faculty bibliometrics, Scopus papers, historical grant portfolio, and AI topic synthesis. |

---

## 6. Quickstart & Verification Commands

### Prerequisites
* **Python**: 3.11+
* **Node.js**: 18+ & **pnpm**: 9+
* **SQLite3** / **Docker** (optional)

### 1. Setup Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Setup Frontend
```bash
cd frontend
pnpm install
pnpm dev
# Opens at http://localhost:3000
```

### 3. Run Test Suites
```bash
# Backend Unit & Integration Tests (100% Pass)
python -m pytest backend/app/tests -v

# Frontend Production Build (All 16 routes static)
pnpm --dir frontend build

# Playwright E2E Tests (Approval, Rollback, Audit & Faculty flows)
pnpm --dir frontend test:e2e
```

---

## 7. Deployment Configuration

* **Frontend (Vercel)**: Configured with [`frontend/vercel.json`](file:///frontend/vercel.json) enforcing security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
* **Backend (Render)**: Defined in [`backend/render.yaml`](file:///backend/render.yaml) with persistent disk mounting and health checks.
* **Docker**: Standalone multi-stage [`backend/Dockerfile`](file:///backend/Dockerfile) ready for container orchestration.
* Detailed guide: [`docs/DEPLOYMENT.md`](file:///docs/DEPLOYMENT.md).
* 5-Minute Demonstration Script & Screenshot Checklist: [`docs/DEMO_SCRIPT.md`](file:///docs/DEMO_SCRIPT.md).
