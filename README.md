# SecureStart

> **AI-Assisted Website Security Assessment Platform for Small Businesses**

SecureStart is a web application designed to help small and medium-sized businesses (SMBs) identify, understand, and remediate website security vulnerabilities. The platform bridges the gap between complex enterprise security scanners and resource-constrained business owners by combining automated scanning, deterministic risk scoring, prioritized deduplication, and actionable remediation guidance.

---

**Repository:** https://github.com/nandana-rm/SecureStart

---

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. Key Features](#2-key-features)
- [3. Technology Stack](#3-technology-stack)
- [4. System Architecture](#4-system-architecture)
- [5. Project Structure](#5-project-structure)
- [6. Installation and Setup](#6-installation-and-setup)
- [7. Running the Application](#7-running-the-application)
- [8. Testing](#8-testing)
- [9. Project Modules and Team Contributions](#9-project-modules-and-team-contributions)
- [10. Academic Project Information](#10-academic-project-information)
- [11. Future Enhancements](#11-future-enhancements)
- [12. License](#12-license)

---

## 1. Project Overview

### Problem Statement
Small and medium-sized businesses increasingly rely on web applications to drive sales, customer interactions, and transactions. However, commercial dynamic application security testing (DAST) suites and penetration testing services are often prohibitively expensive, difficult to configure, and produce overwhelming technical reports that lack clear, step-by-step remediation advice tailored for non-security specialists.

### Purpose and Objectives
SecureStart provides an automated, accessible, and structured security platform that:
- Verifies domain ownership to ensure scanning is conducted only against authorized assets.
- Ingests vulnerability findings from automated security tools and custom checks.
- Normalizes disparate scanner finding schemas into a uniform, validated data model.
- Eliminates duplicate alerts using a prioritized identity hierarchy.
- Computes deterministic, auditable 0–100 security risk scores and posture ratings.
- Delivers an intuitive dashboard and downloadable PDF security reports.

### Intended Users
- **Small Business Owners & Non-Technical Administrators:** Seeking straightforward visibility into website security health without confusing security jargon.
- **Web Developers & IT Staff:** In need of specific vulnerability findings, affected endpoints, and remediation priorities.
- **Security Evaluators & Administrators:** Requiring audit logs, asset verification governance, and customizable platform controls.

---

## 2. Key Features

### Currently Implemented Features

- **User Authentication & Role Governance (Module 1):**
  - User registration and login using encrypted passwords (`bcrypt`).
  - Stateless JSON Web Token (`JWT`) session handling with role differentiation (`admin` and `user`).
  - Comprehensive platform audit logging for authentication and administrative events.

- **Asset Onboarding & Domain Verification (Module 1):**
  - Website target registration with Server-Side Request Forgery (`SSRF`) protections against internal IP ranges.
  - Domain ownership verification via DNS TXT records (`securestart-verify=<token>`).
  - HTTP-based verification via `/.well-known/securestart-verify.txt`.

- **Vulnerability Finding Normalization (Module 2):**
  - Multi-scanner payload normalization for OWASP ZAP API alerts, custom Python checks, dictionary payloads, and ORM objects.
  - Standardized severity mapping (`Critical`, `High`, `Medium`, `Low`, `Informational`) with support for ZAP numeric risk codes.
  - Transparent handling of unsupported or missing severities (`Unknown`, receiving zero score penalty while remaining visible on dashboards).
  - Deterministic 16-character SHA-256 fingerprint hash generation with URL path slash normalization.

- **Prioritized Vulnerability Deduplication (Module 2):**
  - 3-tier identity hierarchy:
    1. `fingerprint_hash` (highest priority).
    2. `vuln_id` (fallback for unique IDs, CVEs, or scanner plugin IDs; excludes generic CWE class IDs).
    3. Composite key fallback based on `name`, normalized `affected_url`, and `category/severity`.
  - First-occurrence retention (`FIFO`) preserving earliest observed findings while safely skipping duplicate scanner alerts.
  - Strict preservation of distinct vulnerabilities targeting different URLs, different parameters, or different vulnerability IDs.

- **Deterministic Risk Scoring & Posture Rating Engine (Module 2):**
  - Mathematical 0–100 baseline scoring model:
    - Critical: `-20` points
    - High: `-10` points
    - Medium: `-5` points
    - Low: `-2` points
    - Informational: `0` points
  - Score clamping at `0` (cannot drop below zero).
  - Defined posture categories:
    - **80–100:** Good
    - **50–79:** Needs Attention
    - **0–49:** At Risk

- **Scan Management & Status Tracking (Module 2):**
  - Scan triggering and lifecycle tracking across states: `QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`.
  - Asynchronous execution via FastAPI background tasks.

- **Interactive Single Page Application (Frontend):**
  - Single-page interface built with React 18, Vite, and Tailwind CSS.
  - Visual security dashboards with Recharts visualizations, radial score gauges, and segmented risk bars.
  - Website inventory management, verification wizards, scan history, and scan detail drill-downs.

- **Database Architecture & Migration Management (Module 3):**
  - Relational schema for users, websites, scans, vulnerabilities, recommendations, and audit logs.
  - Authoritative database schema versioning managed via Alembic.

---

### Planned Enhancements
- Active OWASP ZAP spidering and automated deep DAST scan orchestration.
- Live Google Gemini LLM API integration for dynamic custom remediation code snippets and business impact narratives.
- Scheduled recurring scans with automated regression detection and email alerting.
- Multi-format report export options (HTML, CSV) in addition to PDF.

---

## 3. Technology Stack

### Frontend
- **Framework:** React 18 (`18.3.1`)
- **Build Tool:** Vite (`5.2.11`)
- **Routing:** React Router DOM (`6.23.1`)
- **Styling:** Tailwind CSS (`3.4.3`), PostCSS, Autoprefixer
- **UI Components & Icons:** Lucide React (`1.16.0`)
- **Data Visualization:** Recharts (`2.12.7`)

### Backend
- **Framework:** FastAPI (`>=0.110.0`)
- **ASGI Server:** Uvicorn (`>=0.28.0`)
- **Language:** Python 3.13 / 3.11+
- **Data Validation & Settings:** Pydantic v2 (`>=2.6.4`), Pydantic Settings (`>=2.2.1`)
- **Database ORM:** SQLAlchemy (`>=2.0.28`)
- **Database Migrations:** Alembic (`>=1.13.1`)
- **Database Drivers:** Psycopg 3 (`psycopg[binary]>=3.1.18`), `psycopg2-binary>=2.9.9`
- **Authentication & Security:** Python-Jose (`python-jose[cryptography]>=3.3.0`), Passlib with Bcrypt (`>=4.1.2`)
- **Reconnaissance & Networking:** DNSPython (`>=2.6.1`), Requests (`>=2.31.0`), BeautifulSoup4 (`>=4.12.3`)
- **Reporting:** ReportLab (`>=4.1.0`)
- **Testing:** Pytest (`>=8.1.0`), HTTPX (`>=0.27.0`)

### Database & Supporting Services
- **Database:** PostgreSQL 16 (local via Docker Compose or cloud Supabase transaction pooler)
- **Security Scanner Testbed:** OWASP ZAP (daemon on port `8080`) & OWASP Juice Shop (`port 3000`) defined in `docker-compose.yml`

---

## 4. System Architecture

SecureStart uses a decoupled client-server architecture:

```
┌─────────────────────────────────────────────────────────┐
│                    Web Browser                          │
│         React 18 SPA (Vite Dev Server: Port 5173)       │
└────────────────────────────┬────────────────────────────┘
                             │  HTTP / REST (JWT Bearer)
                             │  (Proxied /api -> :8000)
                             ▼
┌─────────────────────────────────────────────────────────┐
│                 FastAPI Backend (:8000)                 │
│                                                         │
│  ┌───────────────────┐  ┌────────────────────────────┐  │
│  │     Module 1      │  │          Module 2          │  │
│  │  Platform Core,   │  │  Normalization Engine,     │  │
│  │  Auth & Domain    │  │  Deduplication Engine,     │  │
│  │   Verification    │  │  Risk Scoring & Scans      │  │
│  └───────────────────┘  └────────────────────────────┘  │
│  ┌───────────────────┐  ┌────────────────────────────┐  │
│  │     Module 3      │  │     Shared Core & API      │  │
│  │  Remediation &    │  │  SQLAlchemy ORM, Security, │  │
│  │   PDF Reports     │  │  Alembic & Audit Logs      │  │
│  └───────────────────┘  └────────────────────────────┘  │
└──────────────┬────────────────────────────┬─────────────┘
               │ SQLAlchemy                 │ HTTP API
               ▼                            ▼
┌──────────────────────────────┐  ┌───────────────────────┐
│        PostgreSQL 16         │  │     OWASP ZAP DAST    │
│  (Users, Websites, Scans,    │  │  (Daemon on Port 8080 │
│   Findings, Reports)         │  │   via Docker Compose) │
└──────────────────────────────┘  └───────────────────────┘
```

1. **Client Layer:** The React single-page application runs on port `5173`. In development, Vite proxies all `/api` calls directly to the FastAPI server on port `8000`.
2. **API & Service Layer:** FastAPI handles CORS, authenticates incoming requests using JWT tokens, validates input payloads with Pydantic schemas, and routes tasks to the appropriate module handlers.
3. **Module Processing:**
   - Module 1 verifies domain ownership via DNS or HTTP before scanning is permitted.
   - Module 2 normalizes findings, eliminates duplicates using prioritized fingerprinting, and calculates weighted scores.
   - Module 3 manages reporting models and database connectivity monitoring.
4. **Data Persistence:** Data is stored in PostgreSQL via SQLAlchemy 2.0 ORM models, with schema updates managed by Alembic migrations.

---

## 5. Project Structure

```
SecureStart/
├── docker-compose.yml              # Local container definitions (Postgres 16, ZAP, Juice Shop)
├── README.md                       # Comprehensive platform documentation
├── backend/
│   ├── alembic/                    # Database migration scripts and environment
│   │   ├── versions/               # Individual schema migration versions
│   │   └── env.py                  # Alembic runtime migration environment
│   ├── alembic.ini                 # Alembic configuration
│   ├── pytest.ini                  # Pytest test discovery configuration
│   ├── requirements.txt            # Python dependencies
│   ├── .env.example                # Example environment variable template
│   ├── scripts/                    # Database management and utility scripts
│   │   ├── seed_db.py              # Seeds default administrator and demo user accounts
│   │   ├── inspect_db.py           # Diagnostic script inspecting database records
│   │   └── test_db_connection.py   # Validates PostgreSQL / Supabase connection
│   ├── tests/                      # Pytest unit and integration test suites
│   │   ├── test_scoring.py         # Unit tests for scoring deductions and rating thresholds
│   │   ├── test_normalization.py   # Unit tests for finding normalization and aliases
│   │   ├── test_deduplication.py   # Unit tests for prioritized finding deduplication
│   │   ├── test_foundation.py      # End-to-end foundation and API tests
│   │   └── test_database_connection.py # Database ping and health check tests
│   └── app/
│       ├── main.py                 # FastAPI application factory and route registration
│       ├── api/v1/                 # REST API endpoints
│       │   ├── auth.py             # User registration and login
│       │   ├── websites.py         # Website registration and ownership verification
│       │   ├── scans.py            # Scan triggering, status, and detail retrieval
│       │   ├── reports.py          # PDF report download endpoints
│       │   ├── admin.py            # Platform metrics and user administration
│       │   └── router.py           # Central router combining API v1 endpoints
│       ├── core/                   # Shared platform utilities
│       │   ├── config.py           # Pydantic BaseSettings application configuration
│       │   ├── database.py         # SQLAlchemy engine, session factory, Base model
│       │   ├── security.py         # Password hashing and JWT token operations
│       │   └── dependencies.py     # Auth dependencies and audit logging
│       ├── models/                 # SQLAlchemy database models
│       │   ├── user.py             # User and AuditLog models
│       │   ├── website.py          # Website asset model
│       │   ├── scan.py             # Scan and Vulnerability models
│       │   └── report.py           # Report, Recommendation, and Remediation models
│       ├── schemas/                # Pydantic v2 schemas for request/response serialization
│       ├── module1/                # Module 1 package (Core & Reconnaissance router)
│       ├── module2/                # Module 2 package
│       │   ├── scoring.py          # Deterministic risk scoring engine
│       │   ├── normalization.py    # Multi-scanner finding normalization engine
│       │   ├── deduplication.py    # Prioritized vulnerability deduplication engine
│       │   ├── pipeline.py         # Scan execution pipeline hooks
│       │   └── router.py           # Module 2 status router
│       ├── module3/                # Module 3 package (AI Remediation & Reporting router)
│       └── modules/                # Core modular utility libraries
│           └── core_auth/          # Domain verification DNS and HTTP helpers
└── frontend/
    ├── package.json                # Frontend dependencies and npm scripts
    ├── vite.config.js              # Vite server configuration and backend proxying
    ├── tailwind.config.js          # Tailwind CSS styling configuration
    ├── postcss.config.js           # PostCSS configuration
    ├── index.html                  # HTML entrypoint
    └── src/
        ├── App.jsx                 # Client-side route declarations
        ├── main.jsx                # React application entrypoint
        ├── components/             # Reusable UI components (Sidebar, Gauges, Modals)
        ├── context/                # SecurityContext for auth and demo modes
        ├── pages/                  # Page views (Dashboard, Websites, SecurityScan, etc.)
        ├── services/               # HTTP client (`api.js`) and token management
        └── utils/                  # Helper utilities (URL validation)
```

---

## 6. Installation and Setup

### Prerequisites
- **Python:** Version `3.11+` (Python `3.13` verified).
- **Node.js:** Version `18.0+` (Node `20.x` recommended) and `npm`.
- **Database:** PostgreSQL 16 (local installation or Docker).
- **Docker & Docker Compose:** *(Optional)* For running containerized PostgreSQL, OWASP ZAP, and Juice Shop.

---

### Step 1: Database Setup

#### Option A: Using Docker Compose (Recommended)
Start the local PostgreSQL 16 service:
```bash
docker compose up -d postgres
```

*(Optional: To run OWASP ZAP and the OWASP Juice Shop test target alongside Postgres:)*
```bash
docker compose up -d
```

#### Option B: Using an Existing Local or Cloud PostgreSQL Database
Ensure a PostgreSQL database exists and note your connection string.

---

### Step 2: Backend Setup

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Create and activate a Python virtual environment:**
   - **On Windows (PowerShell):**
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\activate
     ```
   - **On Linux / macOS:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables:**
   Copy the example environment template:
   - **On Windows:**
     ```powershell
     copy .env.example .env
     ```
   - **On Linux / macOS:**
     ```bash
     cp .env.example .env
     ```

   Open `.env` and verify key settings:
   - `DATABASE_URL`: Connection string for PostgreSQL (default: `postgresql+psycopg://postgres:postgres@localhost:5432/securestart_db`).
   - `SECRET_KEY`: Minimum 32-character secret key for JWT signing.
   - `ALLOW_LOCAL_TARGETS`: Set to `True` for testing local targets (such as `localhost` or Docker containers).
   - `FIRST_SUPERUSER_EMAIL`: Default administrator email (default: `admin@securestart.com`).
   - `FIRST_SUPERUSER_PASSWORD`: Default administrator password (default: `AdminPassword123!`).

5. **Apply database migrations:**
   ```bash
   alembic upgrade head
   ```

6. **Seed default users and initial records:**
   ```bash
   python scripts/seed_db.py
   ```
   *(This creates the platform administrator and initial database tables).*

---

### Step 3: Frontend Setup

1. **Navigate to the frontend directory:**
   ```bash
   cd ../frontend
   ```

2. **Install Node dependencies:**
   ```bash
   npm install
   ```

---

## 7. Running the Application

### Start the Backend Server
From the `backend` directory (with your virtual environment activated):
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- **Backend API URL:** `http://localhost:8000`
- **Interactive Swagger Documentation:** `http://localhost:8000/docs`
- **ReDoc Documentation:** `http://localhost:8000/redoc`
- **Health Check Endpoint:** `http://localhost:8000/health`

### Start the Frontend Development Server
From the `frontend` directory in a separate terminal:
```bash
npm run dev
```
- **Frontend Web Application:** `http://localhost:5173`

*(Vite dev server will automatically proxy `/api` calls to the backend on `http://localhost:8000`).*

---

## 8. Testing

Testing is implemented with **pytest** using an isolated test runner.

### Running Backend Tests
From the `backend` directory with the virtual environment activated:

```powershell
# Run Module 2 unit tests (Deduplication, Normalization, Scoring)
.\.venv\Scripts\python.exe -m pytest tests/test_deduplication.py tests/test_normalization.py tests/test_scoring.py -v

# Run the full test suite
.\.venv\Scripts\python.exe -m pytest -v
```

*(On Linux / macOS, replace `.\.venv\Scripts\python.exe` with `pytest` or `python -m pytest`).*

### Test Coverage Highlights
- **Module 2 Risk Scoring (`tests/test_scoring.py`):** 22 unit tests validating deductions (-20 Critical, -10 High, -5 Medium, -2 Low, 0 Informational), rating thresholds (Good, Needs Attention, At Risk), score floor at 0, and non-empty breakdown dictionaries.
- **Module 2 Finding Normalization (`tests/test_normalization.py`):** 23 unit tests verifying canonical severity mapping, case insensitivity, ZAP numeric risk codes (0–3), unknown severity preservation, trailing slash URL handling, and malformed batch input rejection.
- **Module 2 Deduplication (`tests/test_deduplication.py`):** 22 unit tests validating priority hierarchy (`fingerprint_hash` $\rightarrow$ `vuln_id` $\rightarrow$ composite fallback), FIFO duplicate drop, preservation of distinct endpoints/parameters, CWE non-uniqueness protection, and pipeline scoring integration.

---

## 9. Project Modules and Team Contributions

The SecureStart platform is developed collaboratively across three core modules:

### Module 1: Platform Core, Authentication, Asset Verification & Reconnaissance
**Owner:** Anirudhh Kansara
- User authentication, JWT issuance, password hashing, and user role governance.
- Website asset registration, verification token generation, and SSRF prevention.
- Domain ownership verification via DNS TXT records and HTTP `.well-known` endpoints.
- Platform administration panel and system audit logging.

### Module 2: Automated Security Scanning, Risk Scoring & Scan Results Dashboard
**Owner:** Viya Pinto
- Multi-scanner finding normalization engine standardizing disparate scanner outputs.
- Prioritized vulnerability deduplication engine (`fingerprint_hash` $\rightarrow$ `vuln_id` $\rightarrow$ composite key).
- Deterministic 0–100 risk scoring algorithm with defined PRD deduction weights and posture ratings.
- Scan lifecycle execution hooks (`QUEUED` $\rightarrow$ `RUNNING` $\rightarrow$ `COMPLETED`).
- Scan result dashboard UI, radial posture gauges, and vulnerability breakdown tables.

### Module 3: AI Remediation, Remediation Tracking, Trends & Reporting
**Owner:** Nandana Rajesh Menon
- AI remediation architecture and recommendation models (`Recommendation`, `RemediationRecord`).
- Vulnerability explanation, business impact framing, and step-by-step remediation generation.
- Downloadable PDF security report generation via ReportLab.
- Shared database integration, health checks (`/api/v1/module3/db-health`), and cloud Supabase coordination.

---

## 10. Academic Project Information

- **Project Title:** SecureStart – An AI-Assisted Website Security Assessment Platform for Small Businesses
- **Context:** University Semester Software Engineering Project
- **Methodology:** Systematic software development workflow utilizing Jira for backlog tracking and sprint planning, Git for version control and branch-based development, and GitHub for team collaboration, code reviews, and pull request integration.

---

## 11. Future Enhancements

The following features represent planned future work:
- **Active Scanning Automation:** Deep integration with OWASP ZAP spidering and automated active vulnerability injection runs against verified targets.
- **Dynamic AI Patch Assistance:** Production integration with Google Gemini LLM to synthesize copy-paste server configuration snippets (Nginx, Apache, `.htaccess`, CSP headers).
- **Continuous Monitoring:** Cron-scheduled background scans providing automated weekly or monthly re-evaluations.
- **Team Webhooks:** Integrations with Slack, Microsoft Teams, and email alerting for newly discovered critical vulnerabilities.

---

## 12. License

No license has been specified for this project repository. All rights are reserved by the original project contributors.
