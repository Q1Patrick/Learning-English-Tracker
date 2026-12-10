# Learning English Tracker

> **Track your learning. Build consistency. Make your English progress visible.**

[![Django CI](https://github.com/Q1Patrick/Learning-English-Tracker/actions/workflows/django.yml/badge.svg?branch=main)](https://github.com/Q1Patrick/Learning-English-Tracker/actions/workflows/django.yml)
![Status](https://img.shields.io/badge/status-in%20development-orange)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.2%20LTS-092E20?logo=django&logoColor=white)
![Django REST Framework](https://img.shields.io/badge/DRF-3.16-red)

**Learning English Tracker** is an in-development web application for independent English learners. It provides a backend for managing vocabulary, recording study sessions, setting daily goals, and monitoring progress. The project is designed to grow into a complete learning experience with a polished web interface and AI-assisted writing feedback.

**Current development state:** The React app integrates Django registration and uses server-side sessions for login, protected routes, profile viewing, and logout. Learners can manage and filter vocabulary, record study sessions, set daily goals, and view daily progress and weekly totals from Django. FE-04 has passed local acceptance testing. [Frontend guide](frontend/README.md) · [FE-04 handover](docs/qa/fe-04.10/REPORT.md) · [API contract](docs/API.md)

---

## Contents

- [Why this project?](#why-this-project)
- [Features and project status](#features-and-project-status)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Example API workflow](#example-api-workflow)
- [Testing and continuous integration](#testing-and-continuous-integration)
- [Security and deployment readiness](#security-and-deployment-readiness)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Project documentation](#project-documentation)
- [License](#license)

## Why this project?

Learning a language takes consistency, but learners often struggle to measure what they have studied and what needs more attention. Learning English Tracker aims to make that process easier by helping users:

- Organize vocabulary and track familiarity with each word.
- Log speaking, listening, reading, writing, vocabulary, and grammar practice.
- Set a study-time target for a specific day.
- See daily and weekly activity summaries.
- Eventually receive explanations and corrections for English writing.

The primary audience is students and self-directed English learners. The application uses CEFR levels **A1–C2** in its user-profile model.

## Features and project status

Status labels distinguish **code present in the repository** from **functionality verified in a running application**.

| Feature | Development status | Relevant implementation |
| --- | --- | --- |
| Registration and login | React forms use the Django API and web sessions | `frontend/src/features/auth/`, `apps/accounts/` |
| JWT login, refresh and verification | Available to Bearer clients | `apps/accounts/urls.py` |
| Current user profile | API read/update and web view | `apps/accounts/`, `frontend/src/features/profile/` |
| Vocabulary and mastery tracking | The web app searches, filters, lists, adds, edits and deletes personal vocabulary with pagination. | `apps/vocabulary/`, `frontend/src/features/vocabulary/` |
| Study-session tracking | The web app records, edits, deletes and filters personal study sessions by activity and profile-local date. | `apps/learning/`, `frontend/src/features/study-sessions/` |
| Daily study goals | The web app lists, adds, edits and deletes personal goals. Today's goal is reflected on Dashboard. | `apps/goals/`, `frontend/src/features/goals/` |
| Daily and weekly statistics | API available and connected to the web dashboard | `apps/statistic/`, `frontend/src/features/dashboard/` |
| API health check | Available | `apps/learning/` |
| AI writing feedback | API and history available, provider calls mocked in automated tests | `apps/ai_feedback/` |
| Quiz | API supports submission, scoring and attempt history | `apps/quizzes/` |

> **Verification note:** "Implemented in code" does not mean that all integration tests pass or that a feature has been deployed. Check your local branch, run the tests, and validate the API before marking a feature complete.

### Current domain behavior

- **Vocabulary:** A learner owns vocabulary entries with a word, meaning, optional translation and example, part of speech, notes, and a mastery state (`new`, `learning`, `familiar`, `mastered`). The model declares a uniqueness constraint on `(user, word)`.
- **Study sessions:** Each session records an activity type, duration (1–720 minutes), an optional score (0–100), notes, and study timestamp.
- **Daily goals:** A target of 5–480 minutes can be assigned to a date. The model declares one goal per user per date.
- **Dashboard:** Calculates today's target, minutes studied, minutes remaining, progress percentage (capped at 100%), session count, activity breakdown, and this week's minutes. The calculation respects the user's configured timezone and prioritizes a daily goal over the profile's default target.

## Technology stack

| Layer | Technology |
| --- | --- |
| Language | Python 3.10+ |
| Backend | Django 5.2.19 LTS |
| REST API | Django REST Framework 3.16 |
| Frontend | React, TypeScript and Vite |
| Authentication | Django sessions for the web app and SimpleJWT for Bearer clients |
| Data access | Django ORM and migrations |
| Current database | SQLite |
| Automated checks | Django test runner and GitHub Actions |
| Development environment | Python virtual environment (`venv`) |

Dependency versions are maintained in [`requirements/base.txt`](requirements/base.txt).

## System architecture

The current backend uses a modular Django application structure.

```mermaid
flowchart LR
    Client["API client<br/>curl / Postman / future web UI"]
    Routes["Django URL routing"]
    Auth["Accounts, web sessions and JWT"]
    Features["Vocabulary / Learning / Goals"]
    Stats["Dashboard statistics service"]
    ORM["Django ORM"]
    DB[("SQLite")]

    Client --> Routes
    Routes --> Auth
    Routes --> Features
    Routes --> Stats
    Auth --> ORM
    Features --> ORM
    Stats --> ORM
    ORM --> DB
```

The primary request lifecycle is:

1. An API client makes an HTTP request.
2. Django routes the request to an app-specific endpoint.
3. A DRF view authenticates the user and validates request data with a serializer.
4. Models or a service execute the relevant business logic using the Django ORM.
5. The API returns a JSON response.

Private resource endpoints use `IsAuthenticated` and filter querysets by the authenticated user. Keep this ownership rule when implementing new features.

## Project structure

```text
Learning-English-Tracker/
├── .github/
│   └── workflows/
│       └── django.yml           # Django CI workflow
├── apps/
│   ├── accounts/                # Custom user, profile, auth/JWT
│   ├── vocabulary/              # Vocabulary model and CRUD API
│   ├── learning/                # Study sessions and health check
│   ├── goals/                   # Daily-goal model and CRUD API
│   ├── statistic/               # Dashboard calculations and API
│   ├── quizzes/                 # Quiz, scoring and attempt history
│   └── ai_feedback/             # Writing feedback and history API
├── common/                      # Shared backend modules
├── frontend/                    # React app and frontend QA scripts
├── config/
│   ├── settings/
│   │   ├── base.py
│   │   ├── development.py
│   │   └── production.py
│   ├── urls.py                  # Root URL routing
│   ├── asgi.py
│   └── wsgi.py
├── requirements/
│   ├── base.txt
│   ├── development.txt
│   └── production.txt
├── tests/                       # Backend test suite
├── manage.py
└── README.md
```

> The module is named **`statistic`** (singular) in this repository. Do not rename it to `statistics` without an approved refactor and migration plan.

## Getting started

These steps describe **local development**, not a production deployment.

### Prerequisites

- Git
- Python 3.10 or newer (CI covers Python 3.10–3.12; Python 3.12 is a reasonable local choice)
- `pip` and Python `venv`

### 1. Clone the repository

```bash
git clone https://github.com/Q1Patrick/Learning-English-Tracker.git
cd Learning-English-Tracker
```

The commands below use the repository's default `main` branch. If you are working on another branch, inspect its code and configuration before following the instructions.

### 2. Create and activate a virtual environment

**macOS / Linux:**

```bash
python3 -m venv venv
source venv/bin/activate
```

**Windows (PowerShell):**

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
```

### 3. Install dependencies

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements/development.txt
```

The development requirements include the packages from `requirements/base.txt`.

### 4. Apply database migrations

```bash
python manage.py migrate
```

The current base settings configure **SQLite**. With the repository's current `BASE_DIR` definition, the database is located under `config/db.sqlite3`.

Set Django environment variables in the process that runs the app. The app reads process environment variables and leaves `.env` loading to the caller.

### 5. Start the development server

```bash
python manage.py runserver
```

The local API is available at:

```text
http://127.0.0.1:8000/
```

The project exposes **API routes**, not a completed website home page. A `404` at `/` does not necessarily mean the server failed. Use the health endpoint instead:

```bash
curl http://127.0.0.1:8000/api/v1/health/
```

Expected response shape:

```json
{
  "success": true,
  "status": "healthy",
  "message": "English Learning Tracker API is running."
}
```

### 6. Run checks and tests

```bash
python manage.py check
python manage.py test
```

The [FE-03 acceptance record](docs/qa/fe-03.9/ACCEPTANCE.md) records local test results and browser coverage.

## API reference

**Base URL:** `http://127.0.0.1:8000/api/v1/`

For the Bearer examples below, send the following header. The React app uses same-origin session cookies and sends CSRF on writes.

```http
Authorization: Bearer <ACCESS_TOKEN>
```

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health/` | Public | API health response |
| `POST` | `/auth/register/` | Public | Register a user |
| `POST` | `/auth/login/` | Public | Obtain JWT access and refresh tokens |
| `POST` | `/auth/token/refresh/` | Public, with refresh token in body | Refresh the access token |
| `POST` | `/auth/token/verify/` | Public, with token in body | Verify a JWT |
| `GET`, `PATCH`, `PUT` | `/auth/me/` | JWT | Read or update the current user/profile |
| `GET`, `POST` | `/vocabulary/` | JWT | List or create vocabulary entries |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/vocabulary/<uuid>/` | JWT | Read/update/delete one vocabulary entry |
| `GET`, `POST` | `/study-sessions/` | JWT | List or create study sessions |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/study-sessions/<uuid>/` | JWT | Read/update/delete one study session |
| `GET`, `POST` | `/goals/` | JWT | List or create daily goals |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/goals/<uuid>/` | JWT | Read/update/delete one daily goal |
| `GET` | `/statistic/dashboard/` | JWT | Get daily/weekly learning statistics |

These are **route-level contracts read from source code**. Actual request/response behavior must still be verified with automated tests and local API checks.

See the [full API reference](docs/API.md) for web sessions, AI feedback, quizzes, and the learning data contracts.

## Example API workflow

The following examples use `curl`. Run the local server first.

### Register a learner

```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/register/ \
  -H "Content-Type: application/json" \
  -d '{
    "email": "learner@example.com",
    "password": "ExamplePassword123!",
    "password_confirm": "ExamplePassword123!",
    "first_name": "English",
    "last_name": "Learner"
  }'
```

### Log in

```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{
    "email": "learner@example.com",
    "password": "ExamplePassword123!"
  }'
```

The JWT login endpoint is implemented using SimpleJWT and is expected to return `access` and `refresh` tokens. Copy the `access` token to use in authenticated requests. **Never commit real tokens or credentials.**

### Add a vocabulary item

Replace `<ACCESS_TOKEN>` with a token from login.

```bash
curl -X POST http://127.0.0.1:8000/api/v1/vocabulary/ \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -d '{
    "word": "consistency",
    "meaning": "the quality of doing something regularly",
    "translation": "tính nhất quán",
    "part_of_speech": "noun",
    "example_sentence": "Consistency is important when learning English.",
    "mastery_level": "new"
  }'
```

### Record a study session

```bash
curl -X POST http://127.0.0.1:8000/api/v1/study-sessions/ \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -d '{
    "activity_type": "speaking",
    "duration_minutes": 30,
    "notes": "Practised introducing myself in English."
  }'
```

### View dashboard statistics

```bash
curl http://127.0.0.1:8000/api/v1/statistic/dashboard/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

The dashboard serializer exposes fields including `date`, `timezone`, `target_minutes`, `studied_minutes`, `remaining_minutes`, `progress_percent`, `sessions_count`, `week_minutes`, and `activity_breakdown`.

## Testing and continuous integration

Automated tests live in the root `tests/` directory and app-specific test modules.

Run the complete suite:

```bash
python manage.py test
```

Run Django's configuration checks:

```bash
python manage.py check
```

The repository's [GitHub Actions workflow](.github/workflows/django.yml) is configured to run the Django test suite on pushes to `main` and pull requests targeting `main`, using Python **3.10, 3.11, and 3.12**.

The backend suite covers account and session behavior, data ownership, statistics, quizzes and mocked AI responses. Frontend lint, build, and browser checks are run from the [frontend guide](frontend/README.md).

## Security and deployment readiness

The project is in development. Production settings read the Django secret and hosts from the environment. Production acceptance includes checking HTTPS, proxy behavior, private response caching, authentication rate limits and backups on the deployment environment.

Avoid adding production URLs, live credentials, API keys, or real user data to documentation and commits.

## Roadmap

| Priority | Milestone | Key deliverables |
| --- | --- | --- |
| P1 | FE-04 | Vocabulary, Goals, Dashboard and Study Sessions passed local acceptance testing. [Handover](docs/qa/fe-04.10/REPORT.md) |
| P1 | Integration and release QA | Cross-browser regression, hosting configuration and release verification |
| P2 | Quiz and AI feedback | Connect the web experience to the existing APIs and verify the configured AI provider |

## Contributing

Contributions and improvements should be small, reviewable, and supported by tests.

1. Check the project's current tasks and confirm the appropriate integration branch.
2. Create a branch using a descriptive prefix such as `feature/`, `fix/`, `test/`, or `docs/`.
3. Make focused changes that preserve existing APIs unless a change is explicitly approved.
4. Add or update relevant tests and run `python manage.py test` where feasible.
5. Review your own diff and open a pull request with a summary, test evidence, and any risks.

Example branch and commit message:

```bash
git switch -c docs/improve-readme
git add README.md
git commit -m "docs: improve project README"
```

Do not push directly to `main` or merge without the project owner's review. Inspect the current `develop` branch before using it as an integration target; it may not match `main`.

Suggested pull-request description:

```markdown
## Summary
- What changed and why

## Verification
- [ ] `python manage.py check`
- [ ] `python manage.py test`
- [ ] Manual verification (if applicable)

## Risks / Notes
- Known limitations and follow-up tasks
```

## Project documentation

The repository documents project status in `TASKS.md` and `PROGRESS.md`. The `docs/qa/` directory records test scope and results.

- `PRD.md` — Product requirements and scope.
- `ARCHITECTURE.md` — Existing system structure and design decisions.
- `DESIGN.md` — Proposed UI/UX guidelines.
- `RULES.md` — Engineering and AI-agent working rules.
- `TASKS.md` — Milestones, task owners, and acceptance criteria.
- `PROGRESS.md` — Verified progress and issues.
- `AGENTS.md` — Repository-specific AI-agent instructions.

## License

A license file was not found in the audited `main` branch. **Public visibility does not grant an open-source license.** The project owner should add an appropriate `LICENSE` file if redistribution or third-party reuse is intended.

---

**Maintained by:** [Q1Patrick](https://github.com/Q1Patrick)<br>
**Repository:** https://github.com/Q1Patrick/Learning-English-Tracker
