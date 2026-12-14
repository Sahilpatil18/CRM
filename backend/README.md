# Lead CRM Backend (FastAPI + SQLite + SQLAlchemy 2.x + JWT)

A standalone, beginner-friendly REST API backend built for the **Lead CRM** project.

This backend implements the 5 assigned features:
1. **Lead Detail & Lead Editing** (`GET /api/v1/leads/{lead_id}`, `PUT /api/v1/leads/{lead_id}`, `PATCH /api/v1/leads/{lead_id}/stage`)
2. **Activity History** (`GET /api/v1/leads/{lead_id}/activities`, `POST /api/v1/leads/{lead_id}/activities`)
3. **Lead Board / Pipeline** (`GET /api/v1/leads/board`, `PATCH /api/v1/leads/{lead_id}/stage`)
4. **Dashboard Summary** (`GET /api/v1/dashboard/summary`)
5. **Export CSV** (`GET /api/v1/leads/export`)

It also provides shared database models (`User`, `Lead`, `Activity`), reusable JWT verification dependencies, and helper functions so the rest of the team's features (Login, Register, Leads List, Add Lead, Follow-ups, Notes) can plug right in.

---

## 1. What Each Folder Does

```text
backend/
├── app/
│   ├── core/          # App settings (.env loading) and JWT security helpers
│   ├── database/      # SQLite connection, session factory, and SQLAlchemy Base
│   ├── models/        # Database table definitions (User, Lead, Activity)
│   ├── schemas/       # Pydantic 2.x request validation & response shapes
│   ├── services/      # Business logic, ownership rules, transactions, CSV builder
│   ├── dependencies/  # FastAPI Depends() helpers for JWT auth and Admin checks
│   ├── api/v1/        # Versioned REST API routers and endpoint handlers
│   └── main.py        # FastAPI application startup, CORS, and Swagger setup
├── tests/             # Automated pytest tests using a separate temporary test DB
├── seed_data.py       # Optional helper script to insert sample users/leads into crm.db
├── requirements.txt   # Python packages needed by this backend
├── .env.example       # Template of environment variables (copy to .env)
├── .gitignore         # Prevents .env, crm.db, .venv/, and caches from entering Git
├── README.md          # This guide
└── FRONTEND_INTEGRATION.md  # Step-by-step guide to connect the React frontend
```

> **Note on architecture enhancements:** In addition to the suggested layout, we added `app/schemas/user.py` (public user schema), `app/services/export_service.py` (keeps CSV formatting cleanly separated from HTTP headers), `tests/conftest.py` (shared isolated test DB fixtures), `seed_data.py` (optional demo data), and `FRONTEND_INTEGRATION.md`.

---

## 2. What Each Python File Does

| File | Purpose |
|---|---|
| `app/main.py` | Creates the FastAPI app, enables CORS for React, initializes `crm.db` on startup, and registers `/api/v1` routes. |
| `app/core/config.py` | Reads `DATABASE_URL`, `SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, and `FRONTEND_ORIGINS` from `.env`. |
| `app/core/security.py` | Verifies JWT signatures & expiration (`decode_access_token`), creates test/integration tokens (`create_access_token`), and normalizes `Admin` / `Sales` / `Sales Rep` roles. |
| `app/database/base.py` | Defines SQLAlchemy 2.x `Base` class inherited by all models. |
| `app/database/connection.py` | Creates the SQLite engine (with `PRAGMA foreign_keys=ON`), `SessionLocal`, `init_db()`, and the `get_db()` dependency. |
| `app/models/user.py` | `users` table (`id`, `name`, `email`, `password_hash`, `role`, `created_at`) and relationships to leads & activities. |
| `app/models/lead.py` | `leads` table with all fields, valid 6-stage check constraint, non-negative value constraint, indexes, and relationships. |
| `app/models/activity.py` | `activities` table storing audit history (`activity_type`, `description`, `old_value`, `new_value`, `created_by`, `created_at`). |
| `app/schemas/user.py` | Safe `UserSummary` response schema (never exposes `password_hash`). |
| `app/schemas/lead.py` | Pydantic validation for `LeadUpdate`, `LeadStageUpdate` (enforces `lost_reason` when `stage == "Lost"`), `LeadResponse`, and `LeadBoardResponse`. |
| `app/schemas/activity.py` | Pydantic schemas for creating and returning lead activities. |
| `app/schemas/dashboard.py` | Pydantic response schema for `/api/v1/dashboard/summary`. |
| `app/dependencies/auth.py` | `get_current_user` (verifies Bearer JWT & loads User from DB) and `require_admin`. |
| `app/services/lead_service.py` | Lead retrieval with ownership check (`404 Lead Not Found` for other reps), editing, stage changes, and 6-column Pipeline Board grouping. |
| `app/services/activity_service.py` | Records `Lead Created`, `Lead Updated`, `Stage Changed`, `Lead Marked Won`, and `Lead Marked Lost` inside the same DB transaction, plus listing & manual creation. |
| `app/services/dashboard_service.py` | Efficient SQLAlchemy aggregate queries for counts, pipeline value, won deal value, conversion rate, and overdue follow-ups. |
| `app/services/export_service.py` | Uses Python's `csv` module to generate an Excel-compatible UTF-8 BOM CSV matching the frontend's exact 13 column headers. |
| `app/api/v1/endpoints/leads.py` | `GET /leads/board`, `GET /leads/{lead_id}`, `PUT /leads/{lead_id}`, `PATCH /leads/{lead_id}/stage`. |
| `app/api/v1/endpoints/activities.py` | `GET /leads/{lead_id}/activities`, `POST /leads/{lead_id}/activities`. |
| `app/api/v1/endpoints/dashboard.py` | `GET /dashboard/summary`. |
| `app/api/v1/endpoints/export.py` | `GET /leads/export`. |
| `app/api/v1/router.py` | Combines all endpoint routers in safe order (`/leads/export` and `/leads/board` before `/leads/{lead_id}`). |
| `seed_data.py` | Optional script to populate `crm.db` with sample records and print test JWT tokens. |

---

## 3. How the Backend Works (Request Flow)

1. React (or Swagger UI) sends an HTTP request with `Authorization: Bearer <JWT_TOKEN>`.
2. `app/dependencies/auth.py` (`get_current_user`) verifies the JWT signature and expiration using `SECRET_KEY`, reads `sub` (User ID), and fetches that `User` from SQLite.
3. The endpoint (`app/api/v1/endpoints/*.py`) validates the request body/query params with **Pydantic**.
4. The endpoint calls a **Service** (`app/services/*.py`), which enforces role & ownership rules (`Admin` sees all leads; `Sales` / `Sales Rep` only sees leads where `assigned_to == current_user.id`).
5. **SQLAlchemy** reads or updates `crm.db`. Stage changes and `Activity` creation happen in the **same transaction** (`db.commit()`).
6. FastAPI serializes the response back to JSON (or downloadable CSV).

---

## 4. How the Database Works

- Database engine: **SQLite**, stored at `backend/crm.db`.
- Tables created automatically on startup (`init_db()` in `app/main.py`):
  - `users`: stores Admins and Sales Reps.
  - `leads`: stores lead details with foreign keys `assigned_to -> users.id` and `created_by -> users.id`.
  - `activities`: stores chronological events with foreign key `lead_id -> leads.id` (`ON DELETE CASCADE`) and `created_by -> users.id`.
- Foreign key enforcement (`PRAGMA foreign_keys=ON`) is enabled on every SQLite connection.
- SQLite connections wait up to 30 seconds for a concurrent database lock to clear before failing a request.
- Valid stages enforced by both Pydantic and SQLite `CHECK` constraint:
  `New`, `Contacted`, `Qualified`, `Proposal`, `Won`, `Lost`.

---

## 5. Setup & Running on Windows (PowerShell)

Open **PowerShell** inside the `backend` folder:

```powershell
cd "C:\Users\ok\Desktop\Lead CRM Backend Generated\backend"
```

### Step 1: Create a Virtual Environment (`.venv`)

```powershell
python -m venv .venv
```

### Step 2: Activate the Virtual Environment

```powershell
.\.venv\Scripts\Activate.ps1
```

> If PowerShell blocks script execution, run this once in the current terminal and retry activation:
> ```powershell
> Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
> ```

### Step 3: Install Dependencies (Inside `.venv`, NOT Globally)

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### Step 4: Configure `.env`

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace `SECRET_KEY` with a strong random secret (you can generate one in PowerShell):

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Make sure `FRONTEND_ORIGINS` includes your Vite frontend URL (`http://localhost:5173`).

### Step 5: (Optional) Seed Sample Data for Testing

If the other developer's Register/Add Lead APIs are not connected yet, you can load sample data and print ready-to-use JWT tokens:

```powershell
python seed_data.py
```

### Step 6: Start the FastAPI Server

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

You should see: `Uvicorn running on http://127.0.0.1:8000`.

---

## 6. Accessing Swagger & ReDoc

Once `uvicorn` is running:
- **Swagger UI (Interactive Docs):** http://127.0.0.1:8000/docs
- **ReDoc:** http://127.0.0.1:8000/redoc
- **Health Check:** http://127.0.0.1:8000/health

---

## 7. All API Endpoints

All business routes are prefixed with `/api/v1` and require a `Bearer` JWT token:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/leads/board` | Get all 6 pipeline columns (`New`..`Lost`) with counts & values; supports `search`, `source`, `assigned_to`. |
| `GET` | `/api/v1/leads/export` | Download authorized leads as UTF-8 BOM CSV; supports `search`, `stage`, `source`, `assigned_to`. |
| `GET` | `/api/v1/leads/{lead_id}` | Retrieve full lead detail (`404 Lead Not Found` for other reps' leads). |
| `PUT` | `/api/v1/leads/{lead_id}` | Edit lead fields (omitted fields preserved, `updated_at` refreshed, activity recorded). |
| `PATCH` | `/api/v1/leads/{lead_id}/stage` | Update lead stage immediately (`lost_reason` required for `Lost`, cleared for others, activity logged). |
| `GET` | `/api/v1/leads/{lead_id}/activities` | Get chronological activity timeline (newest first). |
| `POST` | `/api/v1/leads/{lead_id}/activities` | Manually create an activity entry on an authorized lead. |
| `GET` | `/api/v1/dashboard/summary` | Get role-scoped KPIs, pipeline value, won value, conversion rate, overdue follow-ups, and chart breakdowns. |

---

## 8. How to Test Each API (Swagger & PowerShell)

### Testing in Swagger UI (`/docs`)
1. Run `python seed_data.py` to create sample users/leads and copy the printed **Admin** or **Sales Rep** JWT token.
2. Open http://127.0.0.1:8000/docs.
3. Click the green **Authorize** button at the top right.
4. Paste the token (do **not** type `Bearer `, Swagger adds it automatically) and click **Authorize**.
5. Expand any endpoint, click **Try it out**, and click **Execute**.

### Testing with PowerShell (`Invoke-RestMethod`)

Save a token into a variable (replace `<TOKEN>` with the token printed by `seed_data.py`):

```powershell
$token = "<TOKEN>"
$headers = @{ Authorization = "Bearer $token" }

# 1. Get Lead Detail
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/leads/LD-1001" -Headers $headers

# 2. Update Lead
$editBody = @{ company = "FinBridge Global"; expected_value = 520000 } | ConvertTo-Json
Invoke-RestMethod -Method Put -Uri "http://127.0.0.1:8000/api/v1/leads/LD-1001" -Headers $headers -ContentType "application/json" -Body $editBody

# 3. Update Stage to Lost (requires lost_reason)
$stageBody = @{ stage = "Lost"; lost_reason = "Budget constraints" } | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "http://127.0.0.1:8000/api/v1/leads/LD-1002/stage" -Headers $headers -ContentType "application/json" -Body $stageBody

# 4. Get Activities & Post Activity
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/leads/LD-1001/activities" -Headers $headers
$actBody = @{ activity_type = "Call Logged"; description = "Called client to review proposal." } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/leads/LD-1001/activities" -Headers $headers -ContentType "application/json" -Body $actBody

# 5. Get Pipeline Board
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/leads/board" -Headers $headers

# 6. Get Dashboard Summary
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/dashboard/summary" -Headers $headers

# 7. Download CSV Export
Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/leads/export" -Headers $headers -OutFile "exported_leads.csv"
```

### Running Automated Tests (`pytest`)

```powershell
pytest -v
```

Tests always use a temporary SQLite database in pytest's temp folder, so your `crm.db` is never modified or deleted.

---

## 9. How JWT Authentication Works (Integration Contract)

This backend **does not** implement `/auth/login` or `/auth/register` (handled by Sharayu). Instead, it validates JWTs signed with the shared `SECRET_KEY` and `JWT_ALGORITHM` (`HS256`).

### Expected JWT Claims Format
The authentication service's access token MUST include:
```json
{
  "sub": "usr-sales-1",
  "role": "Sales",
  "email": "sharayu@gmail.com",
  "exp": 1765480000
}
```
- `sub` (**required**): String ID matching `users.id` in `crm.db`.
- `role` (**required**): `"Admin"`, `"Sales"`, or `"Sales Rep"`.
- `exp` (**required**): Standard JWT expiration Unix timestamp.
- Never pass `user_id` in query strings or request bodies for authorization—the backend reads identity exclusively from the verified JWT.

---

## 10. How to Connect React Axios to FastAPI

See [FRONTEND_INTEGRATION.md](./FRONTEND_INTEGRATION.md) for exact examples covering `src/services/api.js`, `LeadsContext.jsx`, `ActivityContext.jsx`, and `csvExport.js`.

---

## 11. How to Copy `backend` into Your Existing CRM Project

When you are ready to move this backend into your CRM project folder on the `riddhi` branch:

```powershell
Copy-Item -Path "C:\Users\ok\Desktop\Lead CRM Backend Generated\backend" -Destination "C:\Users\ok\Desktop\Lead CRM\CRM\backend" -Recurse
```

> Do **not** copy `.venv/` or `crm.db` if you only want source files in Git (`.gitignore` already excludes `.venv/`, `.env`, `crm.db`, and `__pycache__/`). After copying into `CRM\backend`, create `.venv` and `.env` inside `CRM\backend` following Section 5 above.

---

## 12. Features Requiring Shared Integration with the Other Developer

Because this backend covers only your 5 assigned features, the following shared endpoints are expected to be added by Sharayu (or integrated together on the team repo):
- `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET /api/v1/auth/me` (issuing JWTs using the shared `SECRET_KEY` and `users` table).
- `GET /api/v1/leads`, `POST /api/v1/leads`, `DELETE /api/v1/leads/{lead_id}` (note: when creating a lead, call `app.services.activity_service.record_lead_created_activity(db, lead=new_lead, actor=current_user)` in the same transaction!).
- `GET /api/v1/leads/{lead_id}/notes`, `POST /api/v1/leads/{lead_id}/notes` (Notes table and endpoints).
- Follow-up reschedule / mark-done endpoints (`FollowUps` UI).

---

## 13. Troubleshooting Common Errors

| Error | Cause | Fix |
|---|---|---|
| `ValidationError: SECRET_KEY` on startup | `.env` file has not been created yet. | Run `Copy-Item .env.example .env` inside `backend/`. |
| `401 Unauthorized: Invalid or expired authentication token` | Missing `Bearer` token, expired token, or mismatched `SECRET_KEY`. | Re-generate/copy a fresh token from `seed_data.py` or your login API, and confirm both services share the same `SECRET_KEY`. |
| `404 Lead Not Found` for a lead that exists in DB | You are logged in as a Sales Rep and that lead is assigned to another rep. | This is intentional ownership protection. Log in as Admin or the assigned rep. |
| `422 Unprocessable Entity` when setting stage to `Lost` | `lost_reason` was omitted or blank. | Include a non-empty `"lost_reason"` string when setting `"stage": "Lost"`. |
| CORS error in React browser console | React dev server origin is not in `FRONTEND_ORIGINS`. | Add `http://localhost:5173` (or your Vite port) to `FRONTEND_ORIGINS` in `.env` and restart `uvicorn`. |
| `Activate.ps1 cannot be loaded because running scripts is disabled` | Windows PowerShell execution policy. | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` then `.\.venv\Scripts\Activate.ps1`. |
