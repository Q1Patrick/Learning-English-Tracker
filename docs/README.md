# Learning English Tracker documentation

[Run the app](../README.md#getting-started) · [Architecture snapshot](ARCHITECTURE.md) · [API reference](API.md) · [Database and ERD](DATABASE.md)

The [current web architecture](../README.md#system-architecture) covers the React client and Django API. The architecture snapshot and product requirements describe the earlier `f88ef78` revision.

## Explore the implementation

| Area | Guides |
| --- | --- |
| Product | [Requirements and user stories](PRD.md) |
| Web client | [Setup and browser checks](../frontend/README.md) · [Source structure](../frontend/src/README.md) |
| Interface | [UI-01](design/UI-01.md) · [Design proposal](design/DESIGN.md) · [Figma, frontend and API mapping](design/mapping.md) · [Auth assets](design/auth-assets/README.md) |
| Data | [Database diagrams](database/README.md) · [Index review](database/INDEX_REVIEW.md) |
| Operations | [Maintenance and troubleshooting](MAINTENANCE.md) |

## Testing and delivery

| Milestone | Evidence |
| --- | --- |
| FE-02.7 | [Frontend foundation checks](FE-02.7-QA.md) |
| FE-03.9 | [Authentication acceptance](qa/fe-03.9/ACCEPTANCE.md) |
| FE-04.9 | [Integration and security review](qa/fe-04.9/REPORT.md) · [Test results](qa/fe-04.9/RESULTS.md) |
| FE-04.10 | [Code review and handover](qa/fe-04.10/REPORT.md) · [Pull request description](qa/fe-04.10/PR-DESCRIPTION.md) |
| FE-05 | [Integration checks](qa/fe-05.9/REPORT.md) · [Acceptance report](qa/fe-05.10/REPORT.md) |
| UI-01 | [Browser and accessibility checks](qa/ui-01/REPORT.md) · [Desktop and mobile screenshots](qa/ui-01/live-5231/README.md) |

Browse [all QA evidence](qa/). The FE-05.10 report refers to the original root paths for [TASKS.md](internal/TASKS.md) and [PROGRESS.md](internal/PROGRESS.md). Both files now live in `docs/internal/`.

## Planning and handover

Dated plans and reports describe the project at the time of each review.

- [Implementation plan](project/IMPLEMENTATION_PLAN.md) · [Tasks](internal/TASKS.md) · [Progress log](internal/PROGRESS.md) · [Person 3 progress](project/PERSON3_PROGRESS.md)
- [Engineering rules](internal/RULES.md) · [Agent guide](../AGENTS.md)
- [Backend handover](handover/HANDOVER.md) · [Home and authentication handover](handover/TV4_HOME_AUTH_HANDOFF.md)
