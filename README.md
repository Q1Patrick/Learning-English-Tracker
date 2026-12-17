# Learning English Tracker

[![Django CI](https://github.com/Q1Patrick/Learning-English-Tracker/actions/workflows/django.yml/badge.svg?branch=main)](https://github.com/Q1Patrick/Learning-English-Tracker/actions/workflows/django.yml)

## Project Overview

Learning English Tracker is a web app for self-directed learners. Save vocabulary, log study sessions, set daily goals, and see how much time you spend learning English. Practice with flashcards and quizzes, then use your dashboard to plan the next session.

## Screenshots

| Home | Dashboard |
| --- | --- |
| ![Home with learning tools and sign-up links](docs/qa/ui-01/live-5231/01-trang-chu.png) | ![Dashboard showing today's study progress](docs/qa/ui-01/screenshots/dashboard-after-1440.png) |

[Screenshots of every screen, including mobile](docs/qa/ui-01/live-5231/README.md) · [UI design and motion](docs/design/UI-01.md)

## Key Features

| Feature | Available on the web |
| --- | --- |
| Account | Register, sign in, restore your session, view your profile, and sign out. |
| Vocabulary | Add, edit, and delete words. Search entries and filter by part of speech or mastery level. |
| [Flashcards](docs/qa/fe-05.6/REPORT.md) | Recall a word, flip the card and rate your answer. New words are due the next day in your profile time zone. |
| Study sessions | Log minutes across six activity types, with optional scores and notes. Search notes and filter by activity and date. |
| Daily goals | Set a target of 5–480 minutes for a date, filter past targets by date, and see today's progress. |
| Dashboard | See minutes studied, minutes remaining, session count, activity breakdown, and this week's total in your profile time zone. |
| Quiz | Take multiple-choice quizzes, see scores and explanations, and revisit saved attempts. |
| AI Writing Feedback | Submit English writing, review corrections and suggestions, and revisit feedback history. A configured server-side AI provider is required for new feedback. |
| Review reminders | Check due and overdue words in the bell menu. Get an in-app reminder at 21:00 in your profile time zone or when you return to the tab. |
| Statistics | Compare Quiz results over 7 or 30 days, track vocabulary mastery, and browse your review history. |

The interface adapts to desktop and mobile and respects the system's reduced-motion preference. **Profile is read-only on the web.**

[Configure AI Writing Feedback](docs/qa/fe-05.3/REPORT.md#chạy-web-với-provider-thật) on the server. The [FE-05 acceptance report](docs/qa/fe-05.10/REPORT.md) records that verification with a live OpenAI provider is still pending.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Web client | React, TypeScript, Vite, React Router, Lucide, CSS |
| API | Python, Django 5.2, Django REST Framework |
| Data | Django ORM, SQLite |
| Verification | Django tests, browser and API checks, GitHub Actions |

## System Architecture

React pages call the Django REST API through a shared [HTTP client](frontend/src/shared/api/client.ts). The client uses Django session cookies and sends a CSRF header for writes. The API also accepts JWTs from Bearer clients. Django models store learning records in SQLite.

- [`frontend/src/`](frontend/src/) contains the app layouts, feature pages, and shared UI.
- [`apps/`](apps/) contains the Django modules for accounts, learning data, statistics, quizzes, and AI feedback.
- [API reference](docs/API.md) covers routes under `/api/v1/`, authentication, filters, and responses.

## Getting Started

### Prerequisites

Use **Git, Python 3.10–3.12, and Node.js 24 or later with npm**. Run the following commands from the repository root. The examples use Windows PowerShell.

### Backend setup (terminal 1)

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements/development.txt
$env:DJANGO_CSRF_TRUSTED_ORIGINS = 'http://127.0.0.1:5173'
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

### Frontend setup (terminal 2)

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

### Access the application

Open [the web app](http://127.0.0.1:5173/) and register a local account. Vite forwards `/api/` to Django on port 8000. If you change either port, update `DEV_API_TARGET` in the frontend terminal or `DJANGO_CSRF_TRUSTED_ORIGINS` in the Django terminal to match.

On macOS or Linux, use `python3 -m venv .venv`, `.venv/bin/python`, `export DJANGO_CSRF_TRUSTED_ORIGINS=http://127.0.0.1:5173`, and `npm`. See the [frontend guide](frontend/README.md) for isolated QA setup and browser checks.

Check [the health endpoint](http://127.0.0.1:5173/api/v1/health/?format=json) while both servers are running.

## Testing

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe scripts/verify.py
npm.cmd --prefix frontend run check:api
```

Run `check:api` with both local servers running. The [UI-01 QA report](docs/qa/ui-01/REPORT.md) records local results for the browser, responsive, accessibility, and API checks. The [CI workflow](.github/workflows/django.yml) runs backend verification on pushes to `main` and pull requests targeting `main`.

See the [integration checks](docs/qa/fe-05.9/REPORT.md) and [QA evidence](docs/qa/) for the workflows covered.

## Documentation

[Architecture snapshot](docs/ARCHITECTURE.md) · [Database design](docs/DATABASE.md) · [Product requirements](docs/PRD.md) · [UI design](docs/design/UI-01.md)

[Documentation index](docs/README.md) · [Tasks](docs/internal/TASKS.md) · [Progress log](docs/internal/PROGRESS.md) · [Engineering rules](docs/internal/RULES.md)
