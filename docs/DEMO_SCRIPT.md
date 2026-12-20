# KLE Tech Dean R&D - 5-Minute Live Demo Script & Screenshot Checklist

**Project**: Autonomous Governed Multi-Agent Research Grant Orchestration Engine  
**Institution**: KLE Technological University, Hubballi  
**Currency Standard**: INR Lakhs (₹)  
**System Integrity**: 100% Statutory Compliance Pass, Zero Unapproved Actions, Cryptographically Chained SHA-256 Audit Ledger  

---

## Part 1: 5-Minute Timed Demonstration Script

### Overview of Actors & Credentials
* **Primary PI**: Dr. Satyadhyan Chickerur (Head of Centre for High Performance Computing, CSE)
* **Secondary PI**: Dr. Saroja Siddamal (Associate Professor, Edge Computing & AI)
* **Reviewing Authority**: Dean R&D (Institutional Statutory Sign-Off Authority)
* **Target Scheme**: Anusandhan National Research Foundation (ANRF) – Core Research Grant (CRG)
* **Statutory Budget Ceiling**: ₹60.00 Lakhs (Overhead capped at ₹5.00 Lakhs / 10%)

---

### Minute 0:00 – 0:45 | System Overview & Funding Calls Explorer
* **Screen / Route**: [`/calls`](file:///calls)
* **Narrator (Demo Lead)**:
  > *"Welcome to the Dean R&D Autonomous Grant Management System at KLE Technological University. Our institution manages over 1,600 faculty members across 12 departments, processing dozens of national grant opportunities from ANRF, DST, MeitY, and ISRO.*
  >
  > *We start at the **Funding Calls Explorer**. Notice that all currency values are strictly standardized to INR Lakhs (₹). The system actively tracks 44 national funding schemes. Let's filter by 'Artificial Intelligence' and search for 'ANRF'.*
  >
  > *Look at the top recommendation: **ANRF Core Research Grant (CRG)** with a **98% Match Score** for Dr. Satyadhyan Chickerur. Clicking **'Why Matched?'** pops up our deterministic alignment breakdown: 42 indexed Scopus papers in HPC and deep learning, previous SERB grant completion with high rating, and zero pending Utilisation Certificates (UCs). Notice that expired schemes are clearly greyed out with warning badges."*
* **Action**:
  1. Open [`/calls`](file:///calls).
  2. Type `ANRF` in the scheme filter and select `Engineering & AI`.
  3. Hover over the **98% Match Score** bar to display the **"Why matched"** modal/popover with faculty Scopus alignment.

---

### Minute 0:45 – 1:45 | Proposal Wizard & Live Agent Graph (React Flow)
* **Screen / Route**: [`/wizard`](file:///wizard) $\rightarrow$ [`/graph`](file:///graph)
* **Narrator**:
  > *"Now let's launch a new grant submission. We navigate to the **New Proposal Wizard**.
  >
  > In **Step 1**, we select Dr. Satyadhyan Chickerur. The system checks the institutional ERP data in real time: faculty consent is verified, and dirty/quarantined ERP records are safely isolated.
  >
  > In **Step 2**, we select the ANRF Core Research Grant track. The wizard automatically pulls statutory budget ceilings (₹60.00 Lakhs limit, DST fellowship rules).
  >
  > In **Step 3**, we click **'Launch Multi-Agent Pipeline'**. This triggers our autonomous agent orchestration engine. Let's switch directly to the **Live Agent Graph** powered by React Flow."*
* **Action**:
  1. Go to [`/wizard`](file:///wizard), choose Dr. Satyadhyan Chickerur, confirm Consent checkbox.
  2. Advance to Step 2, select **ANRF Core Research Grant**, confirm duration (36 Months).
  3. Click **"Run Multi-Agent Generation"** and navigate to [`/graph`](file:///graph).
  4. Point out the animated cyan pulses moving across parallel branches: **Literature Specialist** and **Methodology Drafter** running concurrently.
  5. Show the red retry back-edge triggered if novelty or citation validation falls below 90%.
  6. Highlight the amber pulsing **Human-in-the-Loop Review Gate** node which prevents unapproved actions.
  7. Open the **Live Agent Logs Drawer** to inspect real-time agent thought streams and token execution times.

---

### Minute 1:45 – 2:45 | Literature Novelty Analysis & AI Split Editor
* **Screen / Route**: [`/literature`](file:///literature) $\rightarrow$ [`/editor`](file:///editor)
* **Narrator**:
  > *"Every research grant requires verifiable literature novelty. We navigate to **Literature & Novelty**.
  >
  > Here is our dynamic **Theme Cluster Map** aggregating high-impact IEEE, ACM, and Springer publications. Notice the verified DOI checkmarks: each citation is corroborated against CrossRef and Scopus metadata to guarantee zero synthetic AI hallucinations. The **Novelty Gap Panel** highlights that while edge scheduling is well-covered, federated fault-tolerant edge consensus remains an open gap with only 4 prior papers—establishing strong novelty for our submission.
  >
  > Now let's examine the proposal in the **Proposal Editor**. The split view features the live markdown preview alongside AI-generated draft blocks. AI-composed paragraphs are visibly branded with an amber **DRAFT** badge. When we hover over `[1] Chickerur et al. (2024)`, the verified citation popover appears with publication venue and impact factor. Clicking **'Regenerate Section'** lets us prompt the Methodology Agent to sharpen the experimental design in under 3 seconds."*
* **Action**:
  1. Visit [`/literature`](file:///literature) – click on cluster node `Fault-Tolerant Consensus`, point to verified DOI badges.
  2. Visit [`/editor`](file:///editor) – highlight the DRAFT badge, hover over a citation link to trigger citation popover, click **"Regenerate Section"** on Methodology.

---

### Minute 2:45 – 3:45 | Budget Reconciliation & Hard Compliance Gate
* **Screen / Route**: [`/budget`](file:///budget)
* **Narrator**:
  > *"Statutory compliance is non-negotiable for national agencies like DST and ANRF. In the **Budget & Compliance** screen, our financial ledger strictly enforces every Indian research ceiling.
  >
  > Look at the real-time ceiling gauges: Total proposal cost is ₹54.80 Lakhs, comfortably within the ₹60.00 Lakhs ceiling. The **Equipment Ceiling** is ₹28.50 Lakhs (ceiling ₹35.00 Lakhs). Notice the **Manpower Line**: JRF fellowship is locked at ₹37,000/month + 18% HRA, strictly adhering to DST Office Memorandum OM/DST/2023.
  >
  > Notice what happens if someone attempts to allocate ₹7.00 Lakhs to Institutional Overhead: the gauge turns red, and the **Hard Compliance Gate** instantly locks down the submission. At ₹5.00 Lakhs, overhead is exactly at the 10% statutory ceiling. 
  >
  > The **Evidence Drawer** provides verifiable receipts for quotation compliance and institutional bio-safety clearances."*
* **Action**:
  1. Go to [`/budget`](file:///budget).
  2. Review the itemized budget table and the dynamic visual ceiling gauges.
  3. Expand the **Compliance Checklist**: show 6/6 statutory checks passing (Overhead $\le$ 10%, JRF Stipend DST OM compliant, Consumables $\le$ 15%, Audit trail logging active).
  4. Open the **Evidence Drawer** to view the statutory quotation references.

---

### Minute 3:45 – 4:30 | Review Gate, Dean Sign-Off & Governed Rollback
* **Screen / Route**: [`/review`](file:///review)
* **Narrator**:
  > *"The proposal now enters the **Review Gate**. The system enforces our institutional Golden Rule: **Zero Unapproved Actions**. No grant proposal can ever be submitted to an external agency portal without explicit, documented Dean R&D sign-off.
  >
  > Here is the **Side-by-Side Diff View** comparing V1.0 Draft against V1.1 Final. The **Hard Validation Report** confirms a 100% pass score across statutory, financial, and novelty metrics.
  >
  > In the Dean action panel, look what happens if an administrator clicks 'Approve & Sign' with an empty comment field: the system blocks it and requires a statutory justification comment. We enter: `'Approved for submission to ANRF CRG call. Equipment allocation verified with central instrumentation facility.'`
  >
  > Should an audit query arise, look at the **Version History Drawer**: with our **One-Click Governed Rollback**, the Dean can instantly revert to V1.0, automatically creating a counter-reversion event in the audit trail."*
* **Action**:
  1. Open [`/review`](file:///review).
  2. Toggle side-by-side diff mode; verify 0 unresolved validation errors in the Hard Validation Report.
  3. Type the mandatory Dean justification in the comment box and click **"Approve & Sign Proposal"**.
  4. Open **Version History**, demonstrate the **Rollback** workflow with mandatory reason.

---

### Minute 4:30 – 5:00 | Cryptographic Audit Trail & Institutional Admin
* **Screen / Route**: [`/audit`](file:///audit) $\rightarrow$ [`/admin`](file:///admin)
* **Narrator**:
  > *"Finally, let's inspect the institutional backbone: the **Audit Trail & Admin Console**.
  >
  > Every single proposal generation step, financial adjustment, approval, and rollback is permanently recorded in our append-only cryptographic ledger. We currently have **2,589 chained blocks**.
  >
  > Clicking **'Verify Hash Chain'** triggers an on-the-fly live verification from the `GENESIS_BLOCK` all the way to block #2589. Every block's SHA-256 hash mathematically matches the parent hash—cryptographic proof of zero tampering.
  >
  > In the **Admin Overview**, we can inspect the **Data Quarantine Inspector**: 2 corrupted ERP records were detected during ingest and safely quarantined without contaminating faculty scores.
  >
  > With a single click on **'Export Audit CSV'**, Dean R&D can export the full RFC-4180 compliant audit record for statutory university compliance and CAG audits."*
* **Action**:
  1. Navigate to [`/audit`](file:///audit).
  2. Click **"Verify Chain"**; observe the green verification banner confirming 2,589 blocks validated in 24ms.
  3. Filter timeline by `DEAN_APPROVAL` or search for `Chickerur`.
  4. Click **"Export CSV"** to demonstrate instant ledger download.
  5. Visit [`/admin`](file:///admin) to view the quarantine inspector and catalogue summary.
  6. Conclude the demonstration.

---

## Part 2: Comprehensive Screenshot Checklist

| # | Screen / Route | Recommended Viewport | Key Elements & CSS Selectors | Expected Visual Proof |
|---|---|---|---|---|
| **SS-01** | **Calls Explorer**<br>[`/calls`](file:///calls) | Desktop (1440 × 900) | `input[placeholder*='Search']`, `span.match-pill`, `button:has-text('Why matched')` | ANRF CRG call displayed at top with 98% match bar, active deadline badge, INR Lakhs (₹) ceiling gauge. |
| **SS-02** | **"Why Matched" Popover**<br>[`/calls`](file:///calls) | Desktop (1440 × 900) | `div[role='dialog'], div.glass-panel:has-text('Faculty Match Rationale')` | Popover listing Dr. Chickerur's 42 Scopus papers, HPC alignment, and 0 pending UCs. |
| **SS-03** | **Proposal Wizard (Step 1)**<br>[`/wizard`](file:///wizard) | Desktop (1440 × 900) | `select[name='facultyId']`, `input[type='checkbox']#consent` | Faculty selection dropdown with Dr. Satyadhyan Chickerur, green consent verification checkmark. |
| **SS-04** | **Live Agent Graph**<br>[`/graph`](file:///graph) | Desktop (1440 × 900) | `div.react-flow__renderer`, `div[data-testid='rf__node-human_review']` | Animated cyan execution pulses, parallel branches, red retry back-edge, amber Human-Gate node. |
| **SS-05** | **Agent Execution Logs**<br>[`/graph`](file:///graph) | Desktop (1440 × 900) | `aside[aria-label='Agent Execution Logs']`, `pre.font-mono` | Slide-out drawer with real-time JSON/text logs and step timing tokens. |
| **SS-06** | **Theme Cluster Map**<br>[`/literature`](file:///literature) | Desktop (1440 × 900) | `div[aria-label='Literature Theme Cluster Map']`, `svg circle.cluster-node` | Visual cluster map with 4 thematic groups and color-coded publication density nodes. |
| **SS-07** | **Citation Cards & DOI Ticks**<br>[`/literature`](file:///literature) | Desktop (1440 × 900) | `div.citation-card:has(svg.lucide-check-circle-2)` | Verified DOI checkmarks, Scopus citation counts, CrossRef verified badges. |
| **SS-08** | **Novelty Gap Panel**<br>[`/literature`](file:///literature) | Desktop (1440 × 900) | `div.novelty-gap-panel`, `span:has-text('Thin Literature Warning')` | Gap analysis panel showing high novelty score (92%) and research frontier indicators. |
| **SS-09** | **Split Proposal Editor**<br>[`/editor`](file:///editor) | Desktop (1440 × 900) | `div.editor-split-pane`, `span.badge-draft` | Left panel markdown editor, right panel live preview, amber DRAFT badges on AI paragraphs. |
| **SS-10** | **Citation Hover Popover**<br>[`/editor`](file:///editor) | Desktop (1440 × 900) | `div.citation-tooltip:has-text('CrossRef')` | Hover card showing title, authors, DOI link, and peer-review venue on citation hover. |
| **SS-11** | **Itemized Budget Table**<br>[`/budget`](file:///budget) | Desktop (1440 × 900) | `table[aria-label='Itemized Budget']`, `div.ceiling-gauge` | Equipment (₹28.5L), Manpower (₹13.32L JRF), Overheads (₹5.0L) with dynamic progress meters. |
| **SS-12** | **Compliance Evidence Drawer**<br>[`/budget`](file:///budget) | Desktop (1440 × 900) | `div[role='dialog']:has-text('Evidence Drawer')` | Quotation and DST compliance documentation drawer open with attachment hashes. |
| **SS-13** | **Side-by-Side Diff View**<br>[`/review`](file:///review) | Desktop (1440 × 900) | `div.diff-viewer`, `ins.diff-addition`, `del.diff-deletion` | Side-by-side diff highlighting additions in emerald green and deletions in rose red. |
| **SS-14** | **Hard Validation Report**<br>[`/review`](file:///review) | Desktop (1440 × 900) | `div.validation-report-card:has-text('100% Passed')` | Green status card showing 0 fatal errors, 0 line item violations, 100% statutory clearance. |
| **SS-15** | **Governed Review Actions**<br>[`/review`](file:///review) | Desktop (1440 × 900) | `textarea[placeholder*='required comment']`, `button:has-text('Approve & Sign')` | Mandatory Dean comment field, Approve / Edit / Override action buttons. |
| **SS-16** | **Version History & Rollback**<br>[`/review`](file:///review) | Desktop (1440 × 900) | `div[aria-label='Version History']`, `button:has-text('Rollback to V1.0')` | Drawer showing V1.0, V1.1, and V1.2 versions with rollback justification dialog. |
| **SS-17** | **Faculty Profile & Word Cloud**<br>[`/faculty`](file:///faculty) | Desktop (1440 × 900) | `div.word-cloud-container`, `div.stats-scopus` | Interactive research topic cloud, 42 publications, 74% historical grant success rate. |
| **SS-18** | **Audit Trail Hash Chain**<br>[`/audit`](file:///audit) | Desktop (1440 × 900) | `div.chain-status:has-text('2,589 Blocks Verified')`, `code.hash-val` | Green verified banner, SHA-256 parent-child link hashes, live search input. |
| **SS-19** | **Quarantine Inspector**<br>[`/admin`](file:///admin) | Desktop (1440 × 900) | `div.quarantine-table`, `span.badge-quarantined` | Two quarantined dirty ERP rows with error reasons and isolation badges. |
| **SS-20** | **Mobile Responsive View**<br>[`/calls`](file:///calls) & [`/review`](file:///review) | Mobile (390 × 844) | `button[aria-label='Open navigation menu']`, `div.mobile-nav-drawer` | Responsive navigation drawer, stacked cards, full touch-friendly button targets. |

---

## Part 3: Live Demo Preparation & Verification Commands

Before presenting or recording the walkthrough, verify all backend services and test suites:

```bash
# 1. Run Backend Unit & Integration Tests (100% Pass)
python -m pytest backend/app/tests -v

# 2. Verify SHA-256 Audit Trail Cryptographic Hash Chain
curl -s http://127.0.0.1:8000/api/coordinator/audit/verify | jq .

# 3. Check Production Frontend Build
pnpm --dir frontend build

# 4. Run Playwright E2E Verification
pnpm --dir frontend test:e2e
```
