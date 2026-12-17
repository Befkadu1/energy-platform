# Implementation roadmap

| | |
|---|---|
| **Status** | Proposed. Milestone numbering is superseded by [roadmap-proposal](roadmap-proposal.md) (M0–M8). The technical content of the stages still applies |
| **Date** | 2026-12-17 |
| **Related** | [Architecture overview](architecture-overview.md) · [Domain model](domain-model.md) · [Database design](database-design.md) · [ADR-0001](decisions/ADR-0001-mvp-background-processing.md) |

## Guiding approach

- **Incremental and always deployable.** The GitHub Pages demo (mock data) stays live at every stage.
- **Prove industry-agnosticism early and cheaply.** Generalise the frontend and add a textile configuration *against mocks* before building the backend, so the backend is built to a validated generic contract.
- **Infrastructure only on demand.** Each dependency below is introduced in the stage that first needs it, with the justification recorded. **The MVP runs without any message broker or job queue** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)).
- **Spend the effort where the value is:** industry configuration, correct energy calculations, the measurement model and dashboard UX.
- **Every stage ends with exit criteria**, not just a feature list.

```mermaid
flowchart LR
    M0["Milestone 0<br/>Nx + generic frontend<br/>+ textile demo (mocks)"] --> S1["Stage 1<br/>Foundation"]
    S1 --> S2["Stage 2<br/>Industry configuration"]
    S2 --> S3["Stage 3<br/>Energy monitoring"]
    S3 --> S4["Stage 4<br/>Analytics"]
    S4 --> S5["Stage 5<br/>Cement + textile demos<br/>on the real backend"]
    S5 --> S6["Stage 6<br/>Industrial integrations<br/>(when required)"]
```

## Milestone 0: monorepo and a generic frontend (recommended next milestone)

**Goal:** restructure the repository and remove cement assumptions from the UI, without a backend and without changing what the demonstration plant shows (fictional data, see ADR-0006).

| # | Task | Notes |
|---|---|---|
| 0.1 | Adopt **Nx** and move the Angular app to `apps/web` | `@nx/angular` 24.x supports Angular 20–22, so **no Angular upgrade**. Keep the `@angular/build` application and unit-test builders so the build output and Vitest setup stay the same. Either run `nx init` and then move the project, or generate a fresh Nx workspace and move `src/` in. Choose with a short spike. Update `deploy.yml` (output path `dist/apps/web/browser`). |
| 0.2 | Create `libs/shared/contracts` | Generic types: `FacilityStructure`, `ProcessNode`, `MetricDefinition`, `KpiDefinition`, `KpiValue`, `MeasurementSeries`, `Provenance`. These become the API contract in Stage 1. |
| 0.3 | Extract `libs/ui` | Move the already generic components (`app-chart`, chart options, KPI card, chart card, status chip, target meter, segmented bar). |
| 0.4 | Mock adapter | Map the demonstration `PlantDay` mock into the generic contracts (cement wording moves into the cement configuration) |
| 0.5 | Refactor pages to be configuration-driven | Dashboard, Production, TV and Energy pages render KPI cards from KPI definitions and production metrics per process/product. Remove the ≈ 18 hard-coded cement labels (gap G10). |
| 0.6 | **Textile demo configuration** | Spinning, Weaving/Knitting, Dyeing, Printing, Finishing, Packaging. Electricity, natural gas and steam (internal). Output in kg/m. Synthetic data labelled *simulated demonstration data*. Add a second demo tenant to the facility selector. |
| 0.7 | Architecture lint rules | Nx tags + `@nx/enforce-module-boundaries`. Add a check that fails on industry names (`cement`, `clinker`, `kiln`, `textile`, …) in `libs/ui` and generic page code. |

**Exit criteria:** demo pages are unchanged visually, and their figures match the fictional demonstration data in the repository. Switching to the textile demo facility changes processes, KPIs, units and charts with **no industry-specific code**. The existing tests pass, new tests cover the adapter, the production build passes and GitHub Pages deploys from the Nx layout.

**Dependencies introduced:** `nx`, `@nx/angular`, `@nx/js`, `@nx/eslint` (+ `eslint`, `@angular-eslint`). The project has no linter today, and one is needed for module-boundary rules.

## Stage 1: Foundation

**Goal:** a running backend with real tenants, users and isolation.

- `apps/api` (NestJS) with health, config, structured logging, OpenAPI at `/api/docs`, global validation and error format.
- **AD-11** (data access) is recorded in [ADR-0003](decisions/ADR-0003-data-access-prisma.md) and gated by the isolation spike (M1-11). **AD-12** (authentication) is recorded in [ADR-0004](decisions/ADR-0004-authentication-jwt-oidc-ready.md).
- `libs/infrastructure/database`: connection pool, the tenant-scoped transaction helper (`SET LOCAL app.tenant_id`) and the migration runner.
- `DomainEventPublisher` and `TaskDispatcher` ports with **in-process implementations** (a few lines each, no library), so business logic never depends on a broker ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)).
- Schemas `iam` and `org`: tenants, facilities, users, user facility access rows (level and scope per facility) and invitations. **RLS from the first migration** (tenant, plus facility scope).
- `identity` module: login, refresh, logout, company switch, and RBAC with the **three access levels** `SUPER_ADMIN`, `ADMIN` and `VIEWER` ([access-control](access-control.md)). Default-deny permission guards, per-request access lookup, read-only transactions for displays, and an access-control test suite covering the matrix.
- User management for `ADMIN` within assigned facilities (grant and revoke `ADMIN` and `VIEWER` access), SUPER_ADMIN tooling for tenants, companies and platform settings, and dedicated `VIEWER` display accounts for TVs. The auditor permission bundle and access expiry are future work (access-control §7, §9.2).
- `organization` module: tenant and facility CRUD (admin UI in `apps/web`).
- Angular: auth flow, HTTP interceptor, `dataMode: 'mock' | 'api'` switch, `HttpTenantService`.
- Docker Compose: `postgres`, `api`, `web` (nginx serving the built app), `migrate`. **No Redis or worker.** `.env.example` only, with no secrets in the repository.
- CI: lint, unit tests, API integration tests against PostgreSQL in a service container, the **tenant-isolation test suite**, and an OpenAPI drift check.

**Exit criteria:** two seeded tenants. Users only see their own tenant's facilities, and the isolation tests prove it at both API and SQL level. `docker compose up` gives a working login.

**Dependencies introduced:** `@nx/nest`, `@nx/node`, `@nestjs/core|common|platform-express|config|swagger|jwt|terminus`, `class-validator`, `class-transformer`, `argon2`, `nestjs-pino` / `pino`, the AD-11 choice (`prisma` and `@prisma/client`, ADR-0003; add `pg` only if the isolation spike needs it), and `openapi-typescript` (client types). Infrastructure: **PostgreSQL**, **Docker Compose**.

## Stage 2: Industry configuration

**Goal:** templates and plant structure are data.

- `catalog` schema and the `industry` module: quantity kinds, units, energy carriers (incl. steam, hot water, compressed air), metric definitions, industry / process / equipment / product templates, and KPI definitions, all versioned.
- Seeds: **cement** and **textile** industry templates, universal KPIs, and industry KPIs.
- `processes` and `equipment` modules: instantiate from a template, customise (rename, duplicate, add custom, archive), with a hierarchical process tree.
- Measurement point management (meters/tags) with assignment history.
- Admin UI: a facility setup wizard (choose industry template → review proposed processes → add equipment and points).
- `GET /facilities/{id}/structure` replaces the static `IndustryProfile` in the web app.

**Exit criteria:** a cement facility and a textile facility can be configured entirely through the UI. The Process Monitoring page renders both from API data.

**Dependencies introduced:** none beyond Stage 1 (JSON-schema validation for KPI formulas, e.g. `ajv`, if not covered by DTO validation).

## Stage 3: Energy monitoring

**Goal:** correct measurements in, with provenance. This uses **manual entry and synchronous processing only.**

- `energy` schema: `measurement`, `measurement_revision` and `carrier_property` (NCV, prices with `is_illustrative`).
- **Manual data entry** in Angular (`ADMIN`): pick a facility → process/equipment → measurement point, then enter a value and date/time in the point's unit (or a convertible unit). Show the last value and the expected range inline.
- `MeasurementEntryService` (synchronous, one transaction): validate (point active, range, duplicates, future dates, time zone) → convert units → insert → derive interval consumption for cumulative meters (rollover, reset and meter-replacement rules) → publish `MeasurementRecorded` in-process.
- Corrections and back-dated entries: edit with a revision history, and re-derive the next interval.
- Energy conversion via carrier properties, plus the site-boundary rule (internal carriers such as steam are excluded from site totals).
- Thorough unit tests for the calculation rules. **This is where correctness matters most.**
- Energy consumption page on API data: catalogue, metered and not-metered status, illustrative costs.
- TimescaleDB is **not** needed at this volume. Revisit when automatic interval data is planned.

**Exit criteria:** an `ADMIN` can record a day's readings for a cement and a textile demo facility in a few minutes. Totals, derived consumption and conversions match a reference spreadsheet. The fictional demonstration data, loaded by a seed script through `MeasurementEntryService`, reproduces the totals that `tools/generate_demo_data.py` gives for its fixed seed (365 days; about 922 kt clinker and 1,126 kt cement a year).

**Dependencies introduced:** none. No Redis, BullMQ, broker or file-parsing libraries.

**`.xlsx` and `.csv` import are in the MVP** (AD-16): synchronous, two-step, with `import_batch`, `import_row` and mapping templates for wide and long layouts ([overview §8.1](architecture-overview.md)). It is delivered in M7 ([roadmap proposal](roadmap-proposal.md)). CSV import is not in the MVP. Large files later are one of the triggers for BullMQ + Redis in ADR-0001.

## Stage 4: Analytics

**Goal:** configurable KPIs and dashboards for any industry.

- KPI engine (formula evaluation, scope resolution, unit checks) with extensive unit tests.
- KPI assignments, targets (effective-dated) and benchmark ranges. **KPIs are computed on request** through normal API calls and SQL queries. There's no materialisation until measured latency requires it.
- Series endpoints for measurements and KPIs (grain, time zone, comparisons with previous period and target).
- **Dashboard definitions:** a widget layout per industry template, overridable per tenant. The overview, production, process and TV pages render from them.
- Reporting: on-demand monthly energy report (CSV in the MVP; PDF deferred, D-09) generated within the request. *Scheduled* report delivery is deferred: it's an ADR-0001 trigger for a job queue.
- Energy auditing module on the backend (audits, findings with KPI evidence, recommendations and actions), replacing `MockAuditService`.

**Exit criteria:** the same dashboard components serve cement and textile facilities with different KPIs, units and layouts. KPI values match hand calculations in a reference spreadsheet.

**Dependencies introduced:** a PDF rendering approach (decide then: server-side HTML-to-PDF vs a PDF library). No new infrastructure.

## Stage 5: Demonstrations

**Goal:** polished, honest demos on the real backend.

- Demo tenants: a **fictional cement plant** generated by `tools/generate_demo_data.py` (illustrative parameters, modelled electricity marked *estimated*), and a **textile demo** (synthetic, marked *simulated*).
- The demo environment is deployed with Docker Compose on a single VM (or similar). The GitHub Pages mock build remains as a zero-cost showcase.
- Demo reset script (run manually or on deploy) and guided tour content.

**Exit criteria:** both demos run end to end on the backend. Every estimated or simulated value is labelled as such in the UI.

## Stage 6: Industrial integrations (when required by a customer)

**Goal:** automatic data collection from the field.

- `integrations` module: data sources, tag/point mappings and a buffering ingestion API.
- An edge or gateway approach for MQTT and OPC UA (subscribe at the edge, push batches over HTTPS to the ingestion API), so the backend is not opened to plant networks.
- Store-and-forward, clock-skew handling, and data-quality monitoring (stale meters, gaps).
- Optional: SCADA historian export imports, and Modbus via the gateway.

**Dependencies evaluated (only then):** an MQTT client (`mqtt`), an OPC UA client (`node-opcua`) in the gateway, and possibly an MQTT broker (Mosquitto / EMQX) if a customer needs a hosted one. Higher ingest volume is also likely to trigger BullMQ + Redis and TimescaleDB, and integrating with independent systems may justify RabbitMQ (all per ADR-0001).

## Dependency introduction summary

| Dependency | Stage | Justification |
|---|---|---|
| Nx (`nx`, `@nx/angular`, `@nx/js`, `@nx/eslint`) | M0 | Monorepo, module-boundary enforcement. Compatible with Angular 22. |
| ESLint + angular-eslint | M0 | Required for module-boundary rules (no linter today) |
| NestJS (+ config, swagger, jwt, terminus), class-validator/transformer | 1 | Backend framework, OpenAPI, validation, auth, health |
| PostgreSQL + Prisma (AD-11, ADR-0003) | 1 | System of record |
| argon2 | 1 | Password hashing (if built-in auth is chosen) |
| pino / nestjs-pino | 1 | Structured logs with tenant and request IDs |
| openapi-typescript | 1 | Generated client types for Angular |
| Docker / Docker Compose | 1 | Local and first production deployment |
| ajv | 2 | KPI formula JSON-schema validation (if needed) |
| Redis + BullMQ | **Not scheduled**: evaluate on an ADR-0001 trigger | Large file imports, scheduled reports, retried external calls, slow recalculation |
| read-excel-file 9.3.29 (`.xlsx`), csv-parse 7.0.3 (`.csv`) | M7 | Tabular file import in the MVP. Selected on measured evidence in [ADR-0007](decisions/ADR-0007-tabular-import-parsers.md) and pinned in `package.json`. |
| RabbitMQ | **Not scheduled**: consider on an ADR-0001 trigger | Reliable messaging with independent systems (ERP, CMMS, BI) |
| TimescaleDB | **Not scheduled**: when interval meter data is planned | Only if the database-design §6 criteria are met |
| PDF rendering | 4 | Reports |
| MQTT (client/broker), node-opcua | 6: evaluate | Only when a customer needs automatic sensor data |

Versions current at the time of writing (December 2026): `nx` / `@nx/angular` / `@nx/nest` 24.1.1, `@nestjs/core` 12.7.0, `@nestjs/swagger` 12.1.3. Re-check compatibility when each stage starts.

## Risks and open decisions

| Risk / decision | Mitigation |
|---|---|
| Synchronous processing becomes too slow as volume grows | Ports keep business logic broker-independent. ADR-0001 lists measurable triggers, and a queue is added as an adapter, not a redesign. |
| Hidden cement assumptions survive into the backend | Milestone 0 textile demo, a lint rule against industry terms in generic code, and KPI definitions as data |
| Tenant data leak | RLS + composite FKs + isolation test suite in CI from Stage 1 |
| KPI formula language grows into a programming language | Keep a closed, whitelisted node set. Add node types only with tests and a clear use case. |
| Time-zone and day-boundary errors in reports | Facility time zone is mandatory. Roll-ups are tested for DST and non-whole-hour offsets. |
| TimescaleDB unavailable on the chosen host | Not needed for the MVP. The decision is deferred until interval data is planned, and the schema works on plain PostgreSQL. |
| Demo data mistaken for real data | `source_type` and `is_illustrative` flags are mandatory, and the UI labels them consistently (carried over from the prototype) |
| Open: isolation spike result (M1-11, development gate), hosting and data residency (D-01, production blocker, [investigation](requirements/data-residency-investigation.md)), reference spreadsheet (D-13, external), PDF approach (D-09). AD-11 and AD-12 are decided (ADR-0003, ADR-0004). | Run the spike before any schema work. Decide the PDF approach at the start of the reporting work and record an ADR in `docs/architecture/decisions/`. |
