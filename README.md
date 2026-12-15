# CI/CD Pipeline for a Flask API: GitHub Actions, Docker, Trivy & Render

[![CI/CD Pipeline](https://github.com/mythreyan26/devops-cicd-project/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/mythreyan26/devops-cicd-project/actions/workflows/ci-cd.yml)
[![Docker Hub](https://img.shields.io/docker/v/mythreyan26/devops-cicd-service?label=Docker%20Hub&logo=docker&sort=semver)](https://hub.docker.com/r/mythreyan26/devops-cicd-service)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![Flask 3.1](https://img.shields.io/badge/Flask-3.1-000000?logo=flask&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?logo=docker&logoColor=white)

**Live Demo:** https://devops-cicd-service-latest.onrender.com/ ([Health Check](https://devops-cicd-service-latest.onrender.com/health))

This is a 2-week DevOps internship project based on **Project 4** of the Elevate Labs internship guidelines.

The goal of this project is to build an end-to-end CI/CD pipeline that lints and tests a Python Flask API, builds and security-scans a Docker image with Trivy, publishes the verified image to Docker Hub, and deploys that exact commit SHA image to Render using GitHub Actions.

---

## Architecture Overview

```mermaid
flowchart LR
    Dev([Developer]) -->|git push| GH[GitHub Repository]
    GH -->|Trigger| GHA[GitHub Actions Runner]

    subgraph CI["Stage 1: Continuous Integration (test)"]
        GHA --> Setup[Setup Python 3.12]
        Setup --> Install[Install requirements-dev.txt]
        Install --> Lint[Run ruff check .]
        Lint --> Tests[Run pytest -v]
    end

    subgraph CD["Stage 2: Security Scan & Publish (publish)"]
        Tests -->|Passed on push to main| Buildx[Build Image Once with GIT_SHA]
        Buildx --> Trivy[Trivy Scan HIGH/CRITICAL]
        Trivy -->|Exit 0| Login[Docker Hub Login via Secrets]
        Login --> Push[Push :sha and :latest]
        Push --> Hub[(Docker Hub Registry\nmythreyan26/devops-cicd-service)]
    end

    subgraph DeployStage["Stage 3: Continuous Deployment (deploy)"]
        Push -->|After publish succeeds| Deploy[Trigger Render Deploy Hook imgURL=:sha]
        Deploy --> Health[Poll /health until healthy + matching commit_sha]
    end
```

---

## Tools Used

- **Python 3.12 / Flask 3.1**: Simple, modular REST API.
- **Gunicorn 26.2**: Production WSGI HTTP server inside the container.
- **Pytest 9.1**: Automated unit tests, integration tests, and failure handling verification.
- **Ruff 0.17**: Fast Python linting (`ruff check .`) run in CI before tests.
- **Docker**: Containerization using `python:3.12-slim` with `apt-get upgrade -y` security updates and runtime-only dependencies.
- **Trivy**: Container image vulnerability scanning (blocking fixable `HIGH` and `CRITICAL` CVEs before push).
- **Docker Compose**: Local multi-container orchestration and port mapping.
- **GitHub Actions**: CI/CD pipeline automation for linting/testing on PRs and scanning, publishing, and Render deployment on `main` pushes.
- **Docker Hub**: Container registry for hosting built images (`mythreyan26/devops-cicd-service`).
- **Render**: Image-based Web Service hosting configured via deploy hook and `/health` commit SHA verification.

---

## Project Structure

```
DevOps-CICD-Project/
├── .github/
│   ├── dependabot.yml         # Weekly dependency updates (pip, docker, actions)
│   └── workflows/
│       └── ci-cd.yml          # GitHub Actions CI/CD workflow
├── app/
│   ├── static/
│   │   ├── css/
│   │   │   ├── dashboard.css  # Responsive dashboard styles (dark & light themes)
│   │   │   └── logo-loop.css  # Reusable LogoLoop marquee & responsive styles
│   │   ├── js/
│   │   │   ├── dashboard.js   # Health polling, calculator API & LogoLoop init
│   │   │   └── logo-loop.js   # Reusable Vanilla JS LogoLoop marquee component
│   │   └── svg/tech/          # Local SVG logos for the 12 project technologies
│   ├── templates/
│   │   └── dashboard.html     # Web dashboard template
│   ├── __init__.py            # Flask application factory (create_app)
│   ├── config.py              # Environment configuration classes
│   ├── routes.py              # API routes, web dashboard & JSON error handlers
│   └── utils.py               # Timezone-aware UTC timestamping and math functions
├── screenshots/
│   ├── 01-service-dashboard.png            # Web dashboard & real-time monitoring
│   ├── 02-api-endpoints-testing.png        # CLI execution & API endpoint validation
│   └── 03-github-actions-cicd-pipeline.png # Passing GitHub Actions CI/CD workflows
├── tests/
│   ├── conftest.py            # Pytest test client fixtures
│   ├── test_api.py            # Math tests and deliberate failure-handling tests
│   ├── test_dashboard.py      # Automated tests for dashboard rendering
│   └── test_health.py         # Tests for /health and /api/v1/info
├── .dockerignore              # Excludes .venv, cache, and secrets from Docker builds
├── .gitignore                 # Excludes local environments and test artifacts from git
├── Dockerfile                 # Container build instructions (non-root user, curl health check)
├── docker-compose.yml         # Local container orchestration file
├── PROJECT_STANDARDS.md       # Permanent engineering principles and guidelines
├── pytest.ini                 # Pytest root path and test discovery configuration
├── requirements.txt           # Production runtime Python dependencies
├── requirements-dev.txt       # Development & CI dependencies (pytest, ruff)
├── wsgi.py                    # Entrypoint for running the app
└── README.md                  # Project documentation and setup guide
```

---

## Local Setup & Testing

### 1. Prerequisites
- Python 3.12+ (compatible with Python 3.14)
- Git
- Docker Desktop (with Docker Compose)

### 2. Set Up Virtual Environment
```bash
# Clone the repository
git clone https://github.com/mythreyan26/devops-cicd-project.git
cd devops-cicd-project

# Create and activate virtual environment
python -m venv .venv

# On Windows (PowerShell):
.\.venv\Scripts\Activate.ps1

# On Linux/macOS:
source .venv/bin/activate
```

### 3. Install Dependencies
For local development, linting, and testing:
```bash
pip install -r requirements-dev.txt
```
*(Production containers install only `requirements.txt`.)*

### 4. Run Linter and Test Suite
```bash
ruff check .
pytest -v
```
All 33 automated tests pass. The test suite covers positive calculation cases, invalid inputs, numeric overflow (`1e308 * 10`, `10**400`), division by zero, booleans passed as numbers, unknown routes, dashboard rendering, Technology Stack LogoLoop assets, and `/health` / `/api/v1/info` commit SHA reporting.

### 5. Run the Flask App Locally
```bash
python wsgi.py
```
The application runs locally on `http://127.0.0.1:5000`.

---

## Running with Docker & Docker Compose

### 1. Build the Docker Image
```bash
docker compose build
```

### 2. Start the Container
```bash
docker compose up -d
```

### 3. Verify Container Health
```bash
docker compose ps
```
The container status will show `Up (healthy)` once the internal `/health` check succeeds.

### 4. View Container Logs
```bash
docker compose logs -f
```

### 5. Stop the Container
```bash
docker compose down
```

---

## Web Dashboard & API Endpoints

### 1. Interactive DevOps Dashboard (`GET /dashboard` or `GET /`)
Access the web dashboard in any browser at `http://localhost:5000/dashboard` or `http://localhost:5000`:
- **Real-time Health Monitoring:** Live status indicator, UTC timestamp, and measured round-trip latency polling every 30 seconds.
- **Runtime Environment Metadata:** Displays application name, version, Python runtime, and environment (`production` / `development`).
- **Interactive API Calculator:** Allows executing real calculations and testing error handling directly against `/api/v1/calculate` with formatted JSON inspection.
- **CI/CD Pipeline Tracker:** Visual representation of pipeline stages with links to GitHub repository, Actions workflows, and Docker Hub tags.
- **Technology Stack LogoLoop:** Reusable vanilla JS/CSS horizontal marquee displaying 12 local SVG logos (`Python`, `Flask`, `Docker`, `Docker Compose`, `GitHub Actions`, `Pytest`, `Gunicorn`, `Linux`, `Docker Hub`, `HTML5`, `CSS3`, `JavaScript`) with pause-on-hover, scale-on-hover, hover labels, theme adaptation, and `prefers-reduced-motion` fallback.
- **Theme Support:** Dark and light mode toggle with system preference detection and `localStorage` persistence.

---

### 2. Health Check (`GET /health`)
Used by Docker health checks, Render rollout verification, and monitoring probes. In local non-Docker runs `commit_sha` defaults to `"unknown"`; CI injects it during the Docker build via `--build-arg GIT_SHA=${{ github.sha }}`.
```bash
curl -i http://localhost:5000/health
```
**Example Response from Deployed Container (200 OK):**
```json
{
  "commit_sha": "416a7ea1ff7cb1d68de318a6e9312ab0e6749694",
  "status": "healthy",
  "timestamp": "2026-12-14T14:05:31.184971+00:00"
}
```

### 3. Application Info (`GET /api/v1/info`)
Returns application name, version, commit SHA (injected via `GIT_SHA` in Docker/CI), Python runtime version (`3.12` inside the container), and environment.
```bash
curl -i http://localhost:5000/api/v1/info
```
**Example Response from Deployed Container (200 OK):**
```json
{
  "app_name": "DevOps-CICD-Service",
  "commit_sha": "416a7ea1ff7cb1d68de318a6e9312ab0e6749694",
  "environment": "production",
  "python_version": "3.12.16",
  "timestamp": "2026-12-14T14:05:31.184971+00:00",
  "version": "1.0.0"
}
```

### 4. Arithmetic Calculator (`POST /api/v1/calculate`)
Supports `add`, `subtract`, `multiply`, and `divide`.
```bash
curl -i -X POST http://localhost:5000/api/v1/calculate \
  -H "Content-Type: application/json" \
  -d '{"operation": "multiply", "num1": 8, "num2": 9}'
```
**Response (200 OK):**
```json
{
  "operation": "multiply",
  "num1": 8.0,
  "num2": 9.0,
  "result": 72,
  "timestamp": "2026-11-01T13:26:15.784862+00:00"
}
```

### 5. Failure Handling Demo (Division by Zero)
```bash
curl -i -X POST http://localhost:5000/api/v1/calculate \
  -H "Content-Type: application/json" \
  -d '{"operation": "divide", "num1": 10, "num2": 0}'
```
**Response (400 Bad Request):**
```json
{
  "error": "Bad Request",
  "message": "Division by zero is not allowed.",
  "timestamp": "2026-11-01T13:26:22.645597+00:00"
}
```

---

## Screenshots / Project Output

The following screenshots capture genuine outputs and operational verification of the running application, API endpoints, and CI/CD pipeline:

### 1. Interactive DevOps Service Dashboard (`GET /dashboard`)
The responsive web interface running locally on `http://localhost:5000/dashboard`, demonstrating real-time health status polling, 19 ms round-trip latency, runtime environment metadata (`DevOps-CICD-Service v1.0.0`, `Python 3.14.7`), and the interactive API calculator.

![DevOps Service Dashboard](screenshots/01-service-dashboard.png)

---

### 2. REST API Endpoint Execution & Verification (CLI)
Automated and manual validation of API routes via PowerShell `Invoke-RestMethod` against `http://127.0.0.1:5000`, including arithmetic operations (`add`, `subtract`, `multiply`, `divide`), service health probe (`GET /health`), and runtime metadata inspection (`GET /api/v1/info`).

![REST API Endpoints Testing](screenshots/02-api-endpoints-testing.png)

---

### 3. GitHub Actions CI/CD Pipeline
Continuous Integration and Deployment workflow execution on GitHub Actions (`mythreyan26/devops-cicd-project`). Runs on `main` execute linting (`ruff`), the automated Pytest suite (31/31 tests), Docker build, Trivy image scan, Docker Hub publishing, and Render deployment verification.

![GitHub Actions CI/CD Pipeline](screenshots/03-github-actions-cicd-pipeline.png)

---

## CI/CD Pipeline & GitHub Secrets

### GitHub Repository Secrets Needed
To allow GitHub Actions to push the built Docker image to Docker Hub, add these secrets under **Repository Settings > Secrets and variables > Actions**:

| Secret Name | Purpose | Example |
| :--- | :--- | :--- |
| `DOCKERHUB_USERNAME` | Docker Hub username | `mythreyan26` |
| `DOCKERHUB_TOKEN` | Docker Hub Personal Access Token (Read/Write) | `dckr_pat_...` |
| `RENDER_DEPLOY_HOOK_URL` | Render image-based service deploy hook URL | `https://api.render.com/deploy/srv-...` |
| `RENDER_SERVICE_URL` | Public URL of the deployed Render service | `https://your-service.onrender.com` |

> [!NOTE]
> Generate the access token in Docker Hub via **Account Settings > Security > Personal access tokens**. Never use your account password.

### Workflow Logic
- **Pull Requests to `main`**: Runs the `test` job only (`ruff check .` and `python -m pytest -v` using `requirements-dev.txt`). Secrets are not exposed to PR runs.
- **Pushes to `main`**:
  1. `test`: Runs `ruff check .` and `python -m pytest -v`.
  2. `publish`: Builds the Docker image once (`load: true`, `GIT_SHA=${{ github.sha }}`), scans it with commit-SHA-pinned `aquasecurity/trivy-action` (failing on fixable `HIGH`/`CRITICAL` vulnerabilities), and pushes that exact scanned image (`:${{ github.sha }}` and `:latest`) to Docker Hub only if the scan passes.
  3. `deploy`: Runs after `publish` succeeds, triggers the Render deploy hook with `imgURL=docker.io/mythreyan26/devops-cicd-service:${{ github.sha }}`, and polls `/health` until it reports `status: "healthy"` and `commit_sha` matching `${{ github.sha }}`.

---

## Security & Container Practices

1. **Non-Root User**: Inside the container, the application runs as `appuser` (UID 1000) instead of root to minimize host security risks.
2. **Runtime-Only Container Dependencies & Patched Base Image**: Uses `python:3.12-slim` with `apt-get upgrade -y` OS security updates and installs only `requirements.txt` (keeping `pytest` and `ruff` out of the production image).
3. **Pre-Push Vulnerability Gate**: Built images are scanned with Trivy (`HIGH`/`CRITICAL`, `ignore-unfixed: true`) before pushing to Docker Hub, with `trivy-action` pinned to a verified full commit SHA.
4. **No Hardcoded Secrets**: Docker Hub and Render credentials are configured as GitHub Actions repository secrets (`DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `RENDER_DEPLOY_HOOK_URL`, `RENDER_SERVICE_URL`) and are never printed or committed.
5. **Sanitized Error Responses**: Application errors return clean JSON messages (including `400 Bad Request` on numeric overflows) without leaking internal tracebacks.

---

## What I Learned

- **Validating both inputs and computed outputs:** Checking `math.isnan` / `math.isinf` on inputs alone missed float overflow (`1e308 * 10` → `inf`) and `OverflowError` on huge integers (`10**400`); catching `OverflowError` and checking `math.isfinite()` on both sides keeps error responses cleanly at HTTP `400`.
- **Separating runtime and dev dependencies:** Moving `pytest` and `ruff` into `requirements-dev.txt` while verifying `requirements.txt` in a fresh venv with `pip check` shrinks the production image and reduces its vulnerability surface.
- **Scanning without rebuilding:** Using `docker/build-push-action` with `load: true, push: false`, scanning the local image with commit-SHA-pinned `trivy-action`, and pushing with `docker push` ensures the exact scanned image reaches Docker Hub.
- **Patching base OS CVEs cleanly:** Rebuilding with `apt-get upgrade -y` resolved fixable `HIGH` Debian OS vulnerabilities found by Trivy instead of ignoring or lowering severity thresholds.
- **Verifying commit identity on `/health`:** During Render's rollout in run #8, the previous container returned HTTP `200` on `/health` (`commit_sha=None`) for the first 3 attempts before the new container (`commit_sha=416a7ea...`) took over, proving why commit-SHA verification prevents false-positive deploy checks.

---

## Future Improvements

- **Terraform:** Manage cloud/Render resources and configuration declaratively as Infrastructure as Code.
- **Kubernetes Deployment:** Add Kubernetes manifests (`Deployment`, `Service`, `Ingress`, probes) or a Helm chart for portable cluster orchestration.
- **Prometheus & Grafana Monitoring:** Instrument Flask with `/metrics` (request rate, latency histograms, error counts) and add Prometheus/Grafana dashboards.
- **Dependabot:** Automated dependency PR triage and auto-merge rules (weekly `pip`, `docker`, and `github-actions` checks are configured in [.github/dependabot.yml](.github/dependabot.yml)).

---

## Current Verification Status

Verified from [ci-cd.yml](.github/workflows/ci-cd.yml) and GitHub Actions **Run #8** on `main` (PR #20 merge commit `416a7ea1ff7cb1d68de318a6e9312ab0e6749694`):

- **CI (`test` job):** Passed (`ruff check .` passed with `All checks passed!`; `python -m pytest -v` passed `31/31` tests on Run #8).
- **Security Scan & Publish (`publish` job):** Passed (`docker/build-push-action` built once with `GIT_SHA=416a7ea...`, `aquasecurity/trivy-action` `HIGH,CRITICAL` / `ignore-unfixed: true` gate passed, and the scanned image was pushed to `mythreyan26/devops-cicd-service:416a7ea1ff7cb1d68de318a6e9312ab0e6749694` and `:latest`).
- **Deploy & Health Check (`deploy` job):** Passed (triggered Render deploy hook with `imgURL=docker.io/mythreyan26/devops-cicd-service:416a7ea1ff7cb1d68de318a6e9312ab0e6749694` and verified `/health` returned HTTP `200`, `status=healthy`, and `commit_sha=416a7ea1ff7cb1d68de318a6e9312ab0e6749694` on attempt 4).
- **Local Verification:** `ruff check .` (`All checks passed!`), `pytest -v` (`33/33`), isolated `requirements.txt` `pip check`, and Docker Compose health check with `GIT_SHA` passed.
- **Project Outputs:** Verified (Live dashboard, API validation, and workflow screenshots embedded).
