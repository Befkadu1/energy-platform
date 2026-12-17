# Architecture overview

| | |
|---|---|
| **Status** | Proposed: target architecture for the production platform |
| **Date** | 2026-12-16 |
| **Applies to** | `energy-platform` repository (currently the frontend prototype) |
| **Related** | [Access control](access-control.md) · [ADR-0002](decisions/ADR-0002-access-levels-and-organisation-model.md) · [Domain model](domain-model.md) · [Database design](database-design.md) · [Implementation roadmap](implementation-roadmap.md) · [ADR-0001: no broker in MVP](decisions/ADR-0001-mvp-background-processing.md) |

## 1. Purpose

The Industrial Energy Management Platform is a multi-tenant SaaS product for monitoring, analysing and auditing energy use in manufacturing plants. It must serve **any manufacturing industry**. Cement (NCSC) is the first demonstration industry and textile is the second. **The platform must never become a cement application with other industries bolted on.**

This document records:

1. what exists in the repository today,
2. the target architecture and the decisions behind it,
3. the gaps between the two, and how to migrate without breaking the working prototype.

## 2. Architectural principles

| # | Principle | What it means in practice |
|---|---|---|
| P1 | **Industry-agnostic core** | Shared code never names a process, product, unit or KPI. Cement, textile and steel are *configuration* (templates), not code. A new industry is added with seed data, not a pull request to components. |
| P2 | **Templates are separate from resources** | Industry, process, equipment and KPI *templates* are global catalogue entries. A company's *facilities, processes and equipment* are tenant-owned instances created from, and then customised beyond, those templates. |
| P3 | **Tenant isolation by default** | Every tenant-owned row carries `tenant_id`. Isolation is enforced in the application layer **and** in the database (row-level security). Cross-tenant access needs explicit membership. |
| P4 | **One generic measurement model** | Energy, production and process variables are all measurements on a *measurement point* with a *metric*, *unit* and *reading type*. There are no per-industry columns like `clinker_t`. |
| P5 | **Configurable, reusable KPIs** | Intensity and efficiency KPIs are declarative definitions (numerator, denominator, aggregation, unit), evaluated by one engine. `kWh/t cement` and `kWh/kg fabric` are two rows, not two functions. |
| P6 | **Data provenance is visible** | Every value knows where it came from (meter, import, manual, calculated, simulated) and its quality. The UI never presents estimated or simulated data as measured or live. This carries over the prototype's "demonstration data" and "simulated hourly profile" rules. |
| P7 | **Modular monolith, boring infrastructure** | One deployable backend, one database and Docker Compose. No microservices or Kubernetes at MVP. **No message broker or job queue in the MVP** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)). Add Redis/BullMQ, MQTT, RabbitMQ or TimescaleDB only when a measured requirement triggers it. |
| P8 | **Evolve, don't rewrite** | The prototype keeps working and stays deployable to GitHub Pages throughout the migration. |

## 3. Existing architecture (assessment)

The repository is a **frontend-only Angular prototype** built on mock data from the NCSC Daily Production Report (July 2017 – June 2018).

| Area | Current implementation |
|---|---|
| Workspace | Angular CLI single-project workspace (`angular.json`, `src/`). No Nx. |
| Frameworks | Angular 22.3 (standalone components, signals, zoneless), Angular Material 22.3 (M3 theme), ECharts 6 via ngx-echarts 22 (lazy-loaded), TypeScript 6, Vitest 5 |
| Routing / deploy | Hash routing, base href `/energy-platform/`, GitHub Actions → GitHub Pages |
| Data access | Abstract service classes (`TenantService`, `EnergyService`, `ProductionService`, `ProcessService`, `AuditService`) with `Mock*` implementations wired in [`providers.ts`](../../src/app/services/providers.ts). These are designed to be replaced by `Http*` implementations. |
| Tenancy | Simulated only: `Company` → `Facility`, and every service call takes a `PlantQuery { companyId, facilityId, range }`. |
| Industry configuration | An `IndustryProfile` model ([`industry-profile.model.ts`](../../src/app/models/industry-profile.model.ts)) with one registered profile, [`cement.profile.ts`](../../src/app/config/industry-profiles/cement.profile.ts). It covers processes, product variants, output units, colours and benchmark ranges. |
| Energy | Energy source catalogue (11 sources with units and kWh conversion factors), per-facility metering status ("Not metered at this site") and illustrative prices in ETB. |
| Data shape | Daily `PlantDay` records: per-process output, run hours and modelled kWh, plus cement-specific top-level fields. |
| Features | Overview dashboard, Energy consumption, Production analytics, Process monitoring, Energy audits and Factory TV display. |

### What is already aligned with the target

- **Swappable data services.** Components depend on abstract services, not on mock data, so this is the seam where HTTP clients plug in.
- **Tenant/facility scoping** is present in every query signature.
- **Process lists are configuration-driven.** The Processes page, process charts, process share and the TV processes view iterate over `IndustryProfile.processes`.
- **Units and energy conversion** are explicit, and metered/not-metered status is modelled.
- **KPI maths follows the right rule.** Intensities are computed as ratios of sums (Σ kWh ÷ Σ output), not averages of daily ratios.
- **Provenance labelling** (demonstration data, illustrative prices, simulated hourly profile) is already a UI convention.

### Gaps against the target

See §11 for the full gap table. In short: there is no backend, database, authentication or real tenancy. The data model still has **cement-shaped fields** (`intermediateOutputT` for clinker, `thermalIntensity` in kcal/kg, `dispatchT`). Several **KPI cards and labels are hard-coded** to cement (for example "Cement production", "Kiln heat consumption", "kWh/t cement"). KPIs are code, not definitions. Data is daily only, with no meter or measurement-point concept, and there is one industry profile.

## 4. Architecture decisions

| ID | Decision | Status | Rationale / notes |
|---|---|---|---|
| AD-01 | **Modular monolith** | Accepted | One deployable NestJS backend with strict internal module boundaries. This gives domain separation without the operational cost of distributed systems. Modules can be split out later if one has a genuinely different scaling profile (most likely ingestion). |
| AD-02 | **Nx monorepo** | Accepted: verified compatible | `@nx/angular` 24.1.1 (latest in December 2026) declares peer support for Angular `>= 20 < 23`, so it supports this project's Angular 22.3 **without upgrading Angular**. `@nx/nest` is available for the backend. The Nx module-boundary lint rule enforces the dependency rules in §6. |
| AD-03 | **Angular** frontend | Accepted (existing) | Keep Angular 22, Material 22 and ECharts. Components become configuration-driven (§7). |
| AD-04 | **NestJS** backend | Accepted | NestJS 12 (`@nestjs/core` 12.7.0; Node ≥ 20). Its modules, DI and decorators mirror the Angular conventions the team already uses. |
| AD-05 | **REST + OpenAPI** | Accepted | `@nestjs/swagger` generates the OpenAPI document from DTOs. The Angular client types are generated from it, and CI fails on drift. |
| AD-06 | **PostgreSQL** | Accepted | One shared database with shared tables and `tenant_id` columns, plus row-level security (see [database-design](database-design.md)). |
| AD-07 | **TimescaleDB** | **Not in MVP: deferred until interval meter data is planned** | The MVP volume (≈ 10 manually entered records per day) is trivial for plain PostgreSQL. The measurement table is designed to be hypertable-compatible, so TimescaleDB can be adopted when automatic interval data arrives, if the hosting target supports the extension. Criteria are in [database-design §6](database-design.md#6-time-series-storage-and-the-timescaledb-decision). |
| AD-08 | **No message broker or job queue in the MVP** | **Accepted: [ADR-0001](decisions/ADR-0001-mvp-background-processing.md)** | Manual entry of ≈ 10 records per day is validated and stored synchronously in the API. Dashboards are computed on request. No BullMQ, Redis, RabbitMQ or MQTT is installed. Business logic depends only on the `DomainEventPublisher` / `TaskDispatcher` ports (in-process implementations now), so a queue can be added later without redesigning domain logic. BullMQ + Redis (imports, scheduled reports), MQTT (sensors) and RabbitMQ (inter-system messaging) are *evaluated* when the ADR's triggers are met. |
| AD-09 | **Docker / Docker Compose** | Accepted | MVP containers: `web` (static nginx), `api` and `postgres`, plus a one-off `migrate` step. `worker` and `redis` are added only if ADR-0001's triggers are met. The same Compose file runs development and the first production VM. No Kubernetes. |
| AD-10 | **Node.js 24 LTS** runtime | Accepted | Meets Angular 22 (`^22.22 ‖ ^24.15 ‖ ≥26`) and NestJS 12 (`≥20`) requirements. The CI workflow already uses Node 24. |
| AD-11 | Data access library | **Open: decide in Stage 1** | Recommended: **Drizzle ORM** with SQL-first migrations. RLS policies, hypertables and continuous aggregates are raw SQL anyway, and Drizzle keeps queries typed without hiding SQL. Alternatives: Prisma (RLS needs per-request interactive transactions; hypertables via raw SQL) and TypeORM (Nest default, weaker typing). |
| AD-12 | Authentication | **Open: decide in Stage 1** | Recommended: built-in email/password with JWT access tokens, rotating refresh tokens in an httpOnly cookie, and argon2 hashing. Design the identity tables to accept an external **OIDC** provider later, since industrial customers often require SSO (Entra ID, Keycloak). |
| AD-13 | Request validation | Accepted | `class-validator` / `class-transformer` with a global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`). This is the NestJS default, and `@nestjs/swagger` reads the same DTOs. |

## 5. High-level system architecture

```mermaid
flowchart TB
    subgraph SRC["5 · Industrial data sources"]
        direction LR
        S1["Smart meters"]
        S2["PLC / SCADA"]
        S3["IoT sensors"]
        S4["MQTT / OPC UA"]
        S5["Excel / CSV imports"]
        S6["Manual data entry"]
    end

    subgraph PRES["1 · Presentation layer: Angular (apps/web)"]
        direction LR
        P1["Dashboards"]
        P2["Process monitoring"]
        P3["Analytics & reports"]
        P4["Energy audits"]
        P5["Factory TV display"]
        P6["Administration & configuration"]
    end

    subgraph API["2 · API / application layer: NestJS (apps/api)"]
        direction LR
        A1["REST controllers + OpenAPI"]
        A2["AuthN / AuthZ (RBAC)"]
        A3["Tenant context"]
        A4["DTO validation"]
    end

    subgraph DOM["3 · Business domain layer: libs/domain/*"]
        direction LR
        D1["Identity & access"]
        D2["Organization"]
        D3["Industry configuration"]
        D4["Processes"]
        D5["Equipment"]
        D6["Energy monitoring"]
        D7["Production"]
        D8["Analytics & KPIs"]
        D9["Reporting"]
        D10["Energy auditing"]
        D11["Integrations"]
    end

    subgraph INFRA["4 · Infrastructure layer: libs/infrastructure/*"]
        direction LR
        I1[("PostgreSQL + RLS")]
        I2[("Time-series storage: hypertable when adopted")]
        I3["Background jobs: not in MVP<br/>(future: apps/worker + BullMQ/Redis)"]
        I4["Integration adapters"]
    end

    PRES -- "HTTPS / JSON" --> API
    API --> DOM
    DOM --> INFRA
    S5 -- "file upload via API" --> API
    S6 -- "forms via web app" --> PRES
    S1 & S2 & S3 & S4 -. "Stage 6: gateway / adapters" .-> I4
    I4 --> DOM
```

| Layer | Responsibility | Must not |
|---|---|---|
| **1 Presentation** | Render configuration-driven dashboards, monitoring, analytics, audits, the TV display and admin screens. Hold UI state only. | Contain industry names, process lists or KPI formulas. Compute authoritative KPIs (it may format and chart them). |
| **2 API / application** | HTTP endpoints, authentication, resolving the **tenant context** from the token, authorisation, DTO validation, OpenAPI. Opens the tenant-scoped DB transaction for each request. | Contain business rules. Controllers call application services only. |
| **3 Business domain** | Domain modules (§6) holding entities, rules, application services and domain events. | Depend on HTTP, or on another module's internals. Talk to other modules through exported services or events only. |
| **4 Infrastructure** | Database access, migrations and in-process event/task dispatch. Later: time-series storage, job queues and external adapters (file parsers, MQTT/OPC UA). | Leak persistence or transport types into the domain. |
| **5 Data sources** | Produce raw readings. **MVP: manual entry only.** Later: Excel/CSV import, then field protocols. | Write to the database directly. Everything goes through the API's validation and normalisation. |

### 5.1 MVP runtime view (what is actually deployed first)

The layered view above is the *target*. The MVP deploys a deliberately small subset: **three containers and no messaging infrastructure** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)).

```mermaid
flowchart TB
    subgraph USERS["Users"]
        direction LR
        U0["SUPER_ADMIN<br/>tenants · companies · platform settings"]
        U1["ADMIN<br/>manual entry · configuration · users (assigned facilities)"]
        U2["VIEWER<br/>dashboards · reports · read-only (assigned facilities)"]
        U3["VIEWER (display account)<br/>factory TV · read-only"]
    end

    subgraph WEBC["Container: web"]
        NG["Angular app (static, nginx)<br/>configuration-driven UI"]
    end

    subgraph APIC["Container: api: NestJS modular monolith"]
        direction TB
        C["REST + OpenAPI<br/>auth · tenant context · validation"]
        S["Application services<br/>synchronous: validate → convert → store → derive"]
        D["Domain modules<br/>industry config · plant · energy · production · analytics · auditing"]
        P["Ports: DomainEventPublisher · TaskDispatcher<br/>in-process implementations"]
        C --> S --> D
        S --> P
    end

    subgraph DBC["Container: postgres"]
        PG[("PostgreSQL<br/>config · measurements · audits<br/>RLS tenant isolation")]
    end

    NOTMVP["Not in MVP (added only on a measured trigger)<br/>Redis/BullMQ · worker · RabbitMQ · MQTT · TimescaleDB · file imports"]

    USERS -- "HTTPS" --> NG
    NG -- "REST / JSON" --> C
    S -- "one transaction per request<br/>KPIs via SQL on request" --> PG
    P -.- NOTMVP

    style NOTMVP stroke-dasharray: 5 5
```

| Concern | MVP approach |
|---|---|
| Data input | Manual entry forms in Angular. About 10 records per day. |
| Processing | Synchronous in the API request: validation, unit conversion, insert, and cumulative → interval derivation in one transaction |
| Dashboards and KPIs | Computed on request (SQL aggregation + KPI engine). No materialised tables. |
| Cross-module reactions | In-process domain events after commit |
| Infrastructure | `web`, `api` and `postgres` (+ one-off `migrate`). No Redis, worker, broker or TimescaleDB. |

## 6. Backend modular architecture

```mermaid
flowchart LR
    subgraph apps["Deployables"]
        API["apps/api<br/>NestJS HTTP"]
        WRK["apps/worker: future<br/>only when ADR-0001 triggers"]
    end

    subgraph domain["libs/domain"]
        IAM["identity<br/>users · access rows · levels"]
        ORG["organization<br/>tenants · facilities"]
        IND["industry<br/>templates · metrics · units · KPI definitions"]
        PRC["processes<br/>process instances"]
        EQP["equipment<br/>equipment · measurement points"]
        ENE["energy<br/>carriers · measurements · imports"]
        PRD["production<br/>products · production records"]
        ANA["analytics<br/>KPI engine · aggregates · targets"]
        REP["reporting<br/>report definitions · exports"]
        AUD["auditing<br/>energy audits · findings · actions"]
        INT["integrations<br/>sources · mappings · adapters"]
    end

    subgraph infra["libs/infrastructure"]
        DB["database<br/>schema · tenant tx · migrations"]
        MSG["messaging<br/>event publisher · task dispatcher<br/>MVP: in-process"]
        ADP["integrations<br/>file parsers · MQTT · OPC UA"]
    end

    API --> IAM & ORG & IND & PRC & EQP & ENE & PRD & ANA & REP & AUD & INT
    WRK -.-> ENE & ANA & REP & INT

    PRC --> ORG & IND
    EQP --> PRC & IND
    ENE --> EQP & IND
    PRD --> PRC & IND
    ANA --> ENE & PRD & IND
    REP --> ANA
    AUD --> PRC & ANA
    INT --> ENE

    domain --> DB
    domain --> MSG
    INT --> ADP
```

### Module catalogue

| Module | Owns (tables / aggregates) | Key responsibilities |
|---|---|---|
| `identity` | users, user facility access (`user_facility_access`: level + scope per facility), invitations, refresh tokens, display devices (later) | Login, token issue, access resolved per request from the user's active access rows, RBAC with three levels defined centrally ([access-control](access-control.md), [ADR-0002](decisions/ADR-0002-access-levels-and-organisation-model.md)) |
| `organization` | tenants, companies, facilities, facility settings | Tenant lifecycle, facilities with time zone, currency and the selected industry template |
| `industry` | industry / process / equipment templates, metric definitions, units, energy carriers, KPI definitions, product templates | The global catalogue that keeps the platform industry-agnostic. Versioned templates. Tenant-level custom definitions. |
| `processes` | process instances (hierarchical) | Instantiate processes from templates ("Kiln 1" from "Kiln"), rename, add custom processes, order and archive them |
| `equipment` | equipment instances, measurement points | Equipment ("Rotary Kiln 01"), meters/points, multipliers (CT ratios), point-to-equipment assignment history |
| `energy` | measurements, import batches, carrier properties (NCV, price) | Ingestion, validation, unit normalisation, cumulative → interval derivation, energy conversion, provenance |
| `production` | products, production records (as measurements on production points), production plans | Output per process and product, plans and targets |
| `analytics` | KPI assignments, targets, materialised KPI values, aggregates | The KPI evaluation engine, roll-ups (hour / day / month in facility time zone), benchmarks, comparisons |
| `reporting` | report definitions, generated report files | On-demand exports in the request (MVP). Scheduled reports later, via a background task. |
| `auditing` | energy audits, findings, recommendations, actions | The energy audit workflow (already prototyped). Links findings to processes, equipment and KPI evidence. |
| `integrations` | data sources, point mappings, import templates | Mapping external tags or columns to measurement points. Stage 6: protocol adapters. |

### Module rules

1. **No cycles.** The arrows above are the only allowed directions. They are enforced with Nx tags (`scope:api`, `scope:web`, `scope:shared`, `type:domain`, `type:infrastructure`, `type:app`) and `@nx/enforce-module-boundaries`.
2. **Each domain lib has the same internal layout:** `api/` (controllers and DTOs, imported only by `apps/api`), `application/` (use-case services and the transaction boundary), `domain/` (entities, value objects and pure rules, with no Nest or database imports) and `persistence/` (repositories built on `libs/infrastructure/database`).
3. **Module public API.** A module exports its Nest module, application services and event types from `index.ts`. Its repositories and entities stay private.
4. **Cross-module side effects use domain events** through the `DomainEventPublisher` port. For example, `MeasurementRecorded` lets `analytics` invalidate cached figures, and `ProcessArchived` hides the process from dashboards. In the MVP, handlers run in-process after commit, with no library and no broker ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)).
5. **Work is requested through the `TaskDispatcher` port, never a queue library.** In the MVP, tasks run inline. When a trigger in ADR-0001 is met (large imports, scheduled reports, slow recalculation), the same handlers run in `apps/worker` behind BullMQ, with no change to domain code. Handlers take serialisable, tenant-scoped payloads and are idempotent.

## 7. Frontend architecture (industry-independent UI)

The same Process Monitoring page must render a cement plant and a textile mill. The UI therefore receives **structure and definitions** from the API and renders them generically.

| Concern | Prototype today | Target |
|---|---|---|
| Plant structure | `IndustryProfile.processes` from a TS file | `GET /facilities/{id}/structure` returns the process tree, equipment and measurement points with display metadata (icon, colour and order, inherited from templates and overridable) |
| KPI cards | Hand-written per page ("Cement production", "Kiln heat consumption") | `GET /facilities/{id}/kpis?scope=…` returns KPI definitions plus values. One `<app-kpi-card>` loop renders whatever the facility's industry configures. |
| Charts | Per-page builders over `PlantDay` | Generic series endpoints (`/measurements/series`, `/kpis/{code}/series`) feed existing chart builders (`timeSeriesChart`, `rankedBarChart`, …), with labels and units from metric definitions |
| Dashboard layout | Fixed templates per page | **Dashboard definitions:** a widget-layout JSON per industry template, overridable per tenant. Introduced in Stage 4. Until then, generic pages iterate over configured KPIs and processes. |
| Data services | `Mock*Service` | `Http*Service` implementing the same abstract classes, generated contract types and an environment flag `dataMode: 'mock' \| 'api'`. The GitHub Pages demo keeps `mock`. |
| Libraries | `src/app/shared` | `libs/ui` (charts, KPI card, status chip, target meter, segmented bar: already generic) and `libs/shared/contracts` (types shared with the API) |

Industry-specific *presentation* is limited to configuration values: names, icons, colours, units, benchmark ranges, and optional help text stored with templates. There are **no `if (industry === 'cement')` branches.**

## 8. Measurement data flow

Solid lines are the MVP path. Dashed lines are later extensions that reuse the same validation and normalisation services.

```mermaid
flowchart LR
    subgraph IN["Input"]
        M["Manual entry form<br/>(MVP)"]
        F["Excel / CSV upload<br/>(later)"]
        G["MQTT / OPC UA / SCADA gateway<br/>(later, Stage 6)"]
    end

    subgraph SYNC["API request: synchronous, one transaction"]
        VAL["Validate<br/>point exists · range · duplicates · time zone"]
        UNIT["Convert to point's canonical unit"]
        INS["Insert measurement<br/>source_type, quality"]
        DERV["Cumulative meter?<br/>derive interval consumption"]
        VAL --> UNIT --> INS --> DERV
    end

    subgraph STORE["PostgreSQL"]
        MEAS[("measurement<br/>raw + derived interval values")]
    end

    subgraph READ["Dashboard request: on demand"]
        AGG["SQL aggregation<br/>day · week · month in facility time zone"]
        KPI["KPI engine<br/>Σ numerator ÷ Σ denominator"]
        AGG --> KPI
    end

    WEB["Dashboards · TV · audits"]

    M --> VAL
    F -. "TaskDispatcher → worker (when a trigger is met)" .-> VAL
    G -. "HTTPS batches" .-> VAL
    INS --> MEAS
    DERV --> MEAS
    MEAS --> AGG
    KPI --> WEB
```

Key rules (detailed in [domain-model §5](domain-model.md#5-measurement-concepts)):

- **Cumulative readings** (energy-meter registers) are never summed. The system derives **interval consumption** from consecutive readings, handling meter rollover, replacement and resets. All analytics operate on interval consumption.
- Each measurement point has **one canonical unit**. Incoming values are converted at entry, and the original value and unit are kept with the entry (and, later, in import staging records) for traceability.
- **Fuel quantities become energy** through carrier properties (net calorific value) that are effective-dated per facility. This reproduces the prototype's coal conversion (6,000 kcal/kg ≈ 6,978 kWh/t) as data, not code.
- **Day boundaries use the facility's time zone.** Timestamps are stored in UTC.
- Every value carries **provenance** (`source_type`: meter / import / manual / calculated / estimated / simulated) and a **quality** flag. Simulated data, such as an hourly shape derived from daily totals, stays labelled all the way to the UI.

## 9. Multi-tenancy (summary)

Details are in [database-design §4](database-design.md#4-multi-tenancy-and-isolation).

- Shared PostgreSQL database with shared tables. Every tenant-owned table has `tenant_id NOT NULL`.
- **Defence in depth:** (1) the API resolves the user from the token and derives the tenant from the target facility, validated against the user's access rows, never from a tenant ID supplied by the client; (2) repositories always filter by `tenant_id`; (3) PostgreSQL **row-level security** policies on `current_setting('app.tenant_id')`, set per transaction with `SET LOCAL`; (4) **composite foreign keys** `(tenant_id, id)`, so a row can never reference another tenant's parent.
- Global catalogue rows (industry templates, units, system KPI definitions) have no tenant. Tenant-custom definitions use the same tables with a `tenant_id`.
- Users can reach several tenants or companies, for example an external auditor, **only through explicit access rows** (`iam.user_facility_access`), each with its own level at each facility.
- **Three access levels:** `SUPER_ADMIN` (platform-wide), `ADMIN` and `VIEWER` (assigned facilities only, read-only for VIEWER and enforced in the backend). Energy auditing and TV displays are extensions on these levels, not separate roles. The full matrix and enforcement design are in [access-control.md](access-control.md).
- Platform-operator access uses a separate database role and is written to the audit log.

## 10. Cross-cutting concerns

| Concern | Approach |
|---|---|
| Security | No secrets in the repository (public repo). Configuration comes from environment variables, with `.env.example` committed and `.env` ignored. HTTPS only. Rate-limit authentication endpoints. RBAC permissions are checked in guards. |
| Observability | Structured JSON logs (pino) carrying request ID, tenant ID and user ID. Health and readiness endpoints (`@nestjs/terminus`). Data-entry history (and, later, import batches and job runs) is visible in the admin UI. |
| Activity log | An append-only `activity_log` table (who changed what configuration, and when). It is distinct from the *energy audit* domain. |
| Time | UTC in storage. Each facility has an IANA time zone. Reporting periods ("day", "month") are evaluated in facility local time. Demo data keeps its source dates (July 2017 – June 2018). |
| Units & currency | Units come from the catalogue with conversion factors. Currency is set per tenant or facility. Prices are effective-dated and labelled *illustrative* when they are not actual purchase prices. |
| Internationalisation | English first. Template names are stored with translation keys, so localised names can be added later. |
| Testing | Unit tests for domain rules (KPI engine, cumulative derivation, unit conversion). Tenant-isolation integration tests against a real PostgreSQL in Docker. Contract tests check OpenAPI drift. |

## 11. Gap analysis and migration strategy

| # | Target capability | Current state | Gap | Migration step |
|---|---|---|---|---|
| G1 | Nx monorepo (`apps/web`, `apps/api`, `libs/*`; `apps/worker` only later) | Angular CLI single project | No Nx, no libs, no backend app | Adopt Nx (compatible with Angular 22, no upgrade). Move the app to `apps/web` in an isolated change. Update the GitHub Pages workflow output path. |
| G2 | Backend (NestJS, REST, OpenAPI) | None, only mock services in the browser | Entire backend | `apps/api` skeleton in Stage 1. `Http*Service` implementations behind the existing abstract services. |
| G3 | Database & multi-tenancy | Simulated `companyId` / `facilityId` | No persistence, isolation, or RLS | Stage 1 schema with `tenant_id`, composite FKs, RLS and isolation tests |
| G4 | Authentication & RBAC | None (everyone acts as an admin; TV route is public) | Entire capability | Stage 1: AD-12 + the three-role model in [access-control](access-control.md) |
| G5 | Industry configuration module | One TS `IndustryProfile` (cement) | No equipment templates, metric definitions, KPI definitions, template/instance separation, versioning or textile profile | Generalise the TS model into contract types first (frontend). Then persist as catalogue tables in Stage 2. |
| G6 | Template vs instance separation | Profile processes *are* the plant's processes. Equipment units are embedded in the template. | Can't rename, add or remove processes per company, or model "Kiln 1" vs template "Kiln" | `process` / `equipment` instance entities with `template_id` references |
| G7 | Generic measurement model | Daily `PlantDay` with fixed fields | No measurement points, reading types, interval data or provenance per value | Stage 3 `measurement_point` + `measurement`. Convert the NCSC DPR data into measurements as the cement demo seed. |
| G8 | Industry-agnostic production metrics | `primaryOutputT`, `intermediateOutputT` (clinker), `dispatchT`, `thermalIntensity` (kcal/kg) in [`plant.model.ts`](../../src/app/models/plant.model.ts); `FacilityTargets.thermalIntensity` | Cement-shaped fields in shared models | Replace with production metrics per process and product (any unit: t, kg, m, pieces) |
| G9 | Configurable KPIs | KPIs computed in component and service code | No KPI definitions or engine | `kpi_definition` (formula JSON) + KPI engine in `analytics`. In the frontend, render KPI cards from definitions. |
| G10 | Cement-free UI components | Hard-coded labels in `dashboard`, `production`, `factory-display` and `energy-consumption` (about 18 occurrences, e.g. "Cement production", "Kiln heat consumption", "kWh/t cement") | Pages are generic in structure but cement-specific in wording and KPI choice | Move wording into templates and KPI definitions. Pages iterate over configured KPIs. |
| G11 | Energy carriers incl. steam & thermal energy | 11 purchased sources (electricity, coals, fuels, solar, biomass) | No steam, hot water, compressed air or other internal utilities, and no double-counting rule | Carrier catalogue with `purchased` vs `internal` energy carriers (domain-model §5.3) |
| G12 | Background processing | None | **None needed for MVP** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)) | Build the `DomainEventPublisher` / `TaskDispatcher` ports with in-process implementations in Stage 1. Add a queue only when a trigger is met. |
| G13 | Deployment (Docker Compose) | Static GitHub Pages only | No containers | Stage 1 Compose (postgres, api, web). Keep GitHub Pages for the mock demo. |

### Migration approach

1. **Keep the demo live.** The mock data mode remains the default for the GitHub Pages build at every step.
2. **Restructure before adding.** Moving to Nx happens in its own change, with no behaviour changes. Verify with the existing 13 unit tests, the production build and the Pages deploy.
3. **Generalise the frontend against mocks first.** Introduce generic contract types (facility structure, metric, KPI definition, measurement series) in `libs/shared/contracts`. An adapter maps the existing NCSC `PlantDay` mock into that generic shape, and pages are refactored one at a time. Adding a **textile demo configuration** (clearly labelled synthetic data) proves the UI has no cement assumptions *before* any backend exists.
4. **Backend replaces mocks module by module.** For each abstract service, add an `Http*` implementation and switch it via `dataMode`. The mock implementations remain for the demo and for tests.
5. **Reuse the NCSC data as seed data.** The DPR extractor (`tools/extract_dpr.py`) output becomes seed data for the cement demo tenant, loaded by a script through the same `MeasurementEntryService` used for manual entry, so validation and derivation rules are exercised end to end.

## 12. Out of scope for the MVP

Message brokers and job queues (BullMQ/Redis, RabbitMQ, MQTT) until ADR-0001's triggers are met, microservices, Kubernetes, service mesh, event streaming platforms (Kafka), multi-region deployment, a per-tenant-database strategy, payments or billing, AI/ML forecasting, and real-time field integrations before Stage 6.
