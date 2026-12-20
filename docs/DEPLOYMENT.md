# Deployment Guide: Vercel (Frontend) & Render (Backend)

**Project**: Dean R&D - Autonomous Multi-Agent Research Grant Management System  
**Institution**: KLE Technological University, Hubballi  
**Currency Standard**: INR Lakhs (₹)  

---

## Architecture Overview

```
                      ┌────────────────────────────────────────┐
                      │            Vercel (Edge)               │
                      │    Next.js 14 App Router Frontend       │
                      │    (16 Pre-rendered Static Pages)      │
                      └──────────────────┬─────────────────────┘
                                         │ HTTPS / REST / SSE
                                         ▼
                      ┌────────────────────────────────────────┐
                      │            Render (Web Service)        │
                      │    FastAPI Python 3.11 Backend         │
                      │    Uvicorn ASGI + Background Workers   │
                      └────────────┬──────────────┬────────────┘
                                   │              │
                                   ▼              ▼
                      ┌────────────────┐   ┌────────────────────────┐
                      │ SQLite / PG DB │   │ SHA-256 Audit Ledger   │
                      │ Persistent Disk│   │ (2,589 Append Blocks)  │
                      └────────────────┘   └────────────────────────┘
```

---

## Part 1: Deploying Backend to Render

### Option A: Using `render.yaml` Blueprint (Recommended)
1. Push this repository to GitHub or GitLab.
2. In the [Render Dashboard](https://dashboard.render.com), click **New** $\rightarrow$ **Blueprint**.
3. Connect your repository. Render automatically reads [`backend/render.yaml`](file:///backend/render.yaml).
4. Select or confirm the environment variables.
5. Click **Apply Blueprint**.

### Option B: Manual Web Service Setup
1. In Render Dashboard, click **New +** $\rightarrow$ **Web Service**.
2. Connect your Git repository.
3. Configure the following settings:
   - **Name**: `grant-management-backend`
   - **Root Directory**: `backend`
   - **Environment**: `Python`
   - **Region**: `Oregon (US West)` or closest to your users
   - **Branch**: `main`
   - **Build Command**: `pip install --upgrade pip && pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path**: `/health`
4. Add the Environment Variables (see table below).
5. Add a Persistent Disk under **Disks**:
   - **Name**: `grant-storage`
   - **Mount Path**: `/app/data`
   - **Size**: 1 GB

### Backend Environment Variables Reference

| Variable | Recommended Value | Description |
|---|---|---|
| `APP_ENV` | `production` | Application runtime mode |
| `DEBUG` | `false` | Disable debug logs & interactive tracebacks |
| `DATABASE_URL` | `sqlite:///./grant_system.db` | Database connection string |
| `DEFAULT_LLM_PROVIDER` | `mock` or `gemini` | Multi-agent reasoning provider |
| `GEMINI_API_KEY` | *(Optional Secret)* | Google Gemini API key if using live LLM |
| `GEMINI_MODEL` | `gemini-1.5-flash` | Target Gemini model identifier |
| `OPENALEX_EMAIL` | `dean_rd@kletech.ac.in` | Polite pool contact for scholarly literature queries |
| `DEFAULT_CURRENCY` | `INR_LAKHS` | Enforces currency in ₹ Lakhs |
| `PER_RUN_TOKEN_BUDGET` | `50000` | Max token budget per proposal run |
| `MAX_RETRIES` | `3` | Max automated retry loops on gate failure |
| `AUDIT_LOG_FILE` | `./audit_trail.jsonl` | Append-only cryptographic ledger path |

### Backend Verification
After deployment finishes, test the endpoint:
```bash
curl -s https://<your-render-subdomain>.onrender.com/health | jq .
curl -s https://<your-render-subdomain>.onrender.com/api/coordinator/audit/verify | jq .
```

---

## Part 2: Deploying Frontend to Vercel

### Step-by-Step Setup
1. In the [Vercel Dashboard](https://vercel.com), click **Add New** $\rightarrow$ **Project**.
2. Import your GitHub repository.
3. In **Project Configuration**:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: Click edit and select `frontend`.
   - **Build Command**: `pnpm build`
   - **Output Directory**: `.next` (default)
   - **Install Command**: `pnpm install`
4. In **Environment Variables**, add:
   - `NEXT_PUBLIC_API_URL`: `https://<your-render-subdomain>.onrender.com`
   - `NEXT_PUBLIC_APP_ENV`: `production`
   - `NEXT_PUBLIC_INSTITUTION_NAME`: `KLE Technological University`
   - `NEXT_PUBLIC_CURRENCY_SYMBOL`: `₹`
   - `NEXT_PUBLIC_CURRENCY_UNIT`: `Lakhs`
5. Click **Deploy**.

### Frontend Security Headers
The pre-configured [`frontend/vercel.json`](file:///frontend/vercel.json) automatically enforces:
* `X-Frame-Options: DENY` (Anti-clickjacking protection)
* `X-Content-Type-Options: nosniff` (MIME sniffing prevention)
* `Referrer-Policy: strict-origin-when-cross-origin`
* `Permissions-Policy: camera=(), microphone=(), geolocation=()`

---

## Part 3: Post-Deployment Smoke Test Checklist

- [ ] **Lighthouse Performance & Accessibility**: Audit score $\ge 90$ across Desktop and Mobile.
- [ ] **Health Endpoint**: `GET /health` returns status `200 OK` with DB and pipeline status.
- [ ] **CORS Verification**: Frontend makes API calls to Render backend without cross-origin blocking.
- [ ] **Funding Calls Explorer**: Loads 44 calls from database with match scores.
- [ ] **Proposal Wizard**: Completes step 1, 2, and 3 without console errors.
- [ ] **React Flow Graph**: Nodes animate and render on `/graph`.
- [ ] **Cryptographic Hash Chain**: `/api/coordinator/audit/verify` validates 2,589 blocks with 100% integrity.
- [ ] **CSV Export**: `downloadAuditCsv()` successfully triggers RFC-4180 `.csv` download.
