# Architecture overview

| | |
|---|---|
| **Status** | Target architecture for the production platform. Decisions AD-01 to AD-20 are recorded in §4 |
| **Date** | 2026-12-18 |
| **Applies to** | `energy-platform` repository (currently the frontend prototype) |
| **Related** | [Access control](access-control.md) · [ADR-0002](decisions/ADR-0002-access-levels-and-organisation-model.md) · [Domain model](domain-model.md) · [Database design](database-design.md) · [Implementation roadmap](implementation-roadmap.md) · [Roadmap proposal](roadmap-proposal.md) · [ADR-0001: no queue in MVP, synchronous `.xlsx` and `.csv` import](decisions/ADR-0001-mvp-background-processing.md) · [Ethiopia pilot requirements](requirements/ethiopia-pilot-requirements.md) |

## 1. Purpose

The Industrial Energy Management Platform is a multi-tenant SaaS product for monitoring, analysing and auditing energy use in manufacturing plants. It must serve **any manufacturing industry**. Cement is the first demonstration industry (and the primary pilot), and textile is the second. **The platform must never become a cement application with other industries bolted on.**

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
| P5 | **Configurable, reusable KPIs** | Intensity and efficiency KPIs are declarative, validated definitions (numerator, denominator, aggregation, unit), evaluated by one engine (AD-18). `kWh/t cement` and `kWh/kg fabric` are two rows, not two functions. |
| P6 | **Data provenance is visible** | Every value knows where it came from (meter, import, manual, calculated, simulated) and its quality. The UI never presents estimated or simulated data as measured or live. This carries over the prototype's "demonstration data" and "simulated hourly profile" rules. |
| P7 | **Modular monolith, boring infrastructure** | One deployable backend, one database and Docker Compose. No microservices or Kubernetes at MVP. **No message broker or job queue in the MVP** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)). `.xlsx` and `.csv` import runs synchronously in the MVP. Add Redis/BullMQ, MQTT, RabbitMQ or TimescaleDB only when a measured requirement triggers it. |
| P8 | **Evolve, don't rewrite** | The prototype keeps working and stays deployable to GitHub Pages throughout the migration. |
| P9 | **Domain independent of infrastructure** | Business rules and use cases depend on repository *interfaces* declared in the domain. Prisma, HTTP and other infrastructure live at the edges and implement those interfaces (AD-17). |

## 3. Existing architecture (assessment)

The repository is a **frontend-only Angular prototype** built on demonstration mock data. The data is fictional and generated for a demonstration plant (July 2017 – June 2018). The source company's data and name have been removed from the current tree (AD-19, [ADR-0006](decisions/ADR-0006-demonstration-data-and-repository-privacy.md)). Repository history is unchanged (D-18).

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
| AD-04 | **NestJS** backend | Accepted | NestJS 12 (`@nestjs/core` 12.7.0; Node ≥ 20). Its modules, DI and decorators mirror the Angular conventions the team already uses. NestJS is used at the API boundary and for dependency injection, not for business rules (AD-17). |
| AD-05 | **REST + OpenAPI** | Accepted | `@nestjs/swagger` generates the OpenAPI document from the DTOs in `apps/api`. The Angular client types are generated from it, and CI fails on drift. |
| AD-06 | **PostgreSQL** | Accepted | One shared database with shared tables and `tenant_id` columns, plus row-level security (see [database-design](database-design.md)). |
| AD-07 | **TimescaleDB** | **Not in MVP: deferred until interval meter data is planned** | The MVP volume (≈ 10 manually entered records per day, plus imports within the limits in AD-16) is trivial for plain PostgreSQL. The measurement table is designed to be hypertable-compatible, so TimescaleDB can be adopted when automatic interval data arrives, if the hosting target supports the extension. Criteria are in [database-design §6](database-design.md#6-time-series-storage-and-the-timescaledb-decision). |
| AD-08 | **No message broker or job queue in the MVP** | **Accepted: [ADR-0001](decisions/ADR-0001-mvp-background-processing.md)** (amended 2026-12-17) | Manual entry and file import are validated and stored synchronously in the API. Dashboards are computed on request. No BullMQ, Redis, RabbitMQ or MQTT is installed. Business logic depends only on the `DomainEventPublisher` / `TaskDispatcher` ports (in-process implementations now), so a queue can be added later without redesigning domain logic. BullMQ + Redis (imports above the MVP limits, scheduled reports), MQTT (sensors) and RabbitMQ (inter-system messaging) are *evaluated* when the ADR's triggers are met. |
| AD-09 | **Docker / Docker Compose** | Accepted | MVP containers: `web` (static nginx), `api` and `postgres`, plus a one-off `migrate` step. `worker` and `redis` are added only if ADR-0001's triggers are met. The same Compose file runs development and the first production VM. No Kubernetes. |
| AD-10 | **Node.js 24 LTS** runtime | Accepted | Meets Angular 22 (`^22.22 ‖ ^24.15 ‖ ≥26`) and NestJS 12 (`≥20`) requirements. The CI workflow already uses Node 24. |
| AD-11 | Data access library | **Accepted: [ADR-0003](decisions/ADR-0003-data-access-prisma.md), subject to the isolation spike** | PostgreSQL with **Prisma** for queries and migrations, with raw SQL migrations for RLS, roles, constraints and time-series objects. Product owner decision, 2026-12-17. No schema beyond the spike is built until the four isolation checks pass (M1-11). Drizzle is the fallback if the spike identifies a significant problem. Prisma stays inside the infrastructure layer (AD-17). |
| AD-12 | Authentication | **Accepted: [ADR-0004](decisions/ADR-0004-authentication-jwt-oidc-ready.md)** | Built-in email and password with argon2id hashing, short-lived JWT access tokens with no roles inside, and rotating refresh tokens in an httpOnly cookie. One-time invitation and reset links for the pilot. The identity model is OIDC-ready. SSO is not required for the MVP. |
| AD-13 | Request validation | Accepted | `class-validator` / `class-transformer` DTOs at the API boundary (`apps/api`), with a global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`). Domain rules are enforced again in the domain and application layers, so validation is never only in the transport layer. |
| AD-14 | Localisation, currency and time | Accepted (product owner, 2026-12-17) | Timestamps are stored in UTC and displayed in the facility time zone. Language, currency and time zone are configuration, not code. Runtime translation catalogues, one build for all languages ([ADR-0005](decisions/ADR-0005-runtime-translation-catalogues.md)). Pilot values: English, ETB and Africa/Addis_Ababa. See [Ethiopia pilot requirements](requirements/ethiopia-pilot-requirements.md). |
| AD-15 | Industry configuration as data | Accepted (product owner, 2026-12-17) | Processes, production metrics, energy indicators, units, KPI definitions and import mappings come from configuration (catalogue, industry templates and tenant settings), never from component code. Cement and textile are the first two configurations. |
| AD-16 | **`.xlsx` and `.csv` import in the MVP, synchronous, two-step** | **Accepted: [ADR-0001](decisions/ADR-0001-mvp-background-processing.md) amendment, 2026-12-17** | Upload and validate, then show the preview and errors, then confirm and save the valid records in **one database transaction**. Limits 5 MB and 5,000 rows, configurable. Both formats use the same validation, preview and confirm workflow. Column-to-point mappings are configurable per facility (§8.1). No worker, Redis, broker or queue. The original file is not stored; the checksum and imported records are. No user-initiated rollback of a committed import. |
| AD-17 | **Dependency direction and API boundary** | **Accepted, 2026-12-17** | Domain and application code depend on repository **interfaces** declared in the domain. Infrastructure implements them with Prisma. HTTP controllers, guards, DTOs and transport concerns belong to `apps/api`. Details in §6.1. |
| AD-18 | **Configurable KPI formulas: constrained and validated** | **Accepted, 2026-12-17** | KPI formulas are stored as data: a closed JSON expression tree, validated when saved and interpreted by one engine. Arbitrary JavaScript, SQL or template code is never stored or executed. Details in §6.2. |
| AD-19 | **Demonstration data is fictional or anonymised** | **Accepted: [ADR-0006](decisions/ADR-0006-demonstration-data-and-repository-privacy.md), 2026-12-17** | No reuse of the source company's name or data without explicit written permission. Git history cleanup needs approval (D-18). |
| AD-20 | **Tabular file parsers** | **Proposed: [ADR-0007](decisions/ADR-0007-tabular-import-parsers.md), selected on measured evidence 2026-12-17** | read-excel-file for `.xlsx` and csv-parse for `.csv`, behind one `TabularFileReader` port. Both versions are pinned (read-excel-file 9.3.29, csv-parse 7.0.3). Parsing is the only format-specific code. Validation, mapping, preview and confirm are shared. Awaiting product-owner confirmation. |

## 5. High-level system architecture

```mermaid
flowchart TB
    subgraph SRC["5 · Industrial data sources"]
        direction LR
        S1["Smart meters"]
        S2["PLC / SCADA"]
        S3["IoT sensors"]
        S4["MQTT / OPC UA"]
        S5[".xlsx and .csv imports (MVP, synchronous)"]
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

    subgraph API["2 · API boundary: NestJS (apps/api)"]
        direction LR
        A1["Controllers · REST + OpenAPI"]
        A2["Guards: AuthN / AuthZ"]
        A3["Tenant context"]
        A4["DTOs · validation pipes"]
    end

    subgraph DOM["3 · Application & domain: libs/domain/*"]
        direction LR
        D1["Identity & access"]
        D2["Organization"]
        D3["Industry configuration"]
        D4["Processes"]
        D5["Equipment"]
        D6["Energy monitoring & imports"]
        D7["Production"]
        D8["Analytics & KPIs"]
        D9["Reporting"]
        D10["Energy auditing"]
        D11["Integrations"]
    end

    subgraph INFRA["4 · Infrastructure layer: libs/infrastructure/*"]
        direction LR
        I0["Prisma repositories<br/>tenant transactions"]
        I1[("PostgreSQL + RLS")]
        I2[("Time-series storage: hypertable when adopted")]
        I3["Background jobs: not in MVP<br/>(future: apps/worker + BullMQ/Redis)"]
        I4["Integration adapters"]
    end

    PRES -- "HTTPS / JSON" --> API
    API -- "use cases" --> DOM
    INFRA -. "implements repository and port interfaces" .-> DOM
    I0 --> I1
    S5 -- "upload via API (two-step)" --> API
    S6 -- "forms via web app" --> PRES
    S1 & S2 & S3 & S4 -. "Stage 6: gateway / adapters" .-> I4
    I4 -. "implements integration ports" .-> DOM
```

| Layer | Responsibility | Must not |
|---|---|---|
| **1 Presentation** | Render configuration-driven dashboards, monitoring, analytics, audits, the TV display and admin screens. Hold UI state only. | Contain industry names, process lists or KPI formulas. Compute authoritative KPIs (it may format and chart them). |
| **2 API boundary** (`apps/api`) | HTTP controllers, route guards, DTOs and validation pipes, OpenAPI, authentication, resolving the **tenant context** from the token, and wiring of use cases to their infrastructure implementations. | Contain business rules or database code. Controllers map a DTO to a use-case command, call one use case, and map the result back. |
| **3 Application & domain** (`libs/domain/*`) | Use cases (application services), the transaction boundary, entities, value objects, pure rules, domain events and **repository interfaces**. | Depend on HTTP, on Prisma or on any `libs/infrastructure` code. Depend on another module's internals. Talk to other modules through exported services or events only. |
| **4 Infrastructure** (`libs/infrastructure/*`) | Prisma repositories and the tenant-scoped transaction runner, migrations, in-process event/task dispatch. Later: time-series storage, job queues and external adapters (file parsers, MQTT/OPC UA). | Leak persistence or transport types into the domain or application layers. |
| **5 Data sources** | Produce raw readings. **MVP: manual entry and `.xlsx` / `.csv` import.** Later: field protocols through a gateway. | Write to the database directly. Everything goes through the API's validation and normalisation. |

### 5.1 MVP runtime view (what is actually deployed first)

The layered view above is the *target*. The MVP deploys a deliberately small subset: **three containers and no messaging infrastructure** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)).

```mermaid
flowchart TB
    subgraph USERS["Users"]
        direction LR
        U0["SUPER_ADMIN<br/>tenants · companies · platform settings"]
        U1["ADMIN<br/>manual entry · imports · configuration · users (assigned facilities)"]
        U2["VIEWER<br/>dashboards · reports · read-only (assigned facilities)"]
        U3["VIEWER (display account)<br/>factory TV · read-only"]
    end

    subgraph WEBC["Container: web"]
        NG["Angular app (static, nginx)<br/>configuration-driven UI"]
    end

    subgraph APIC["Container: api: NestJS modular monolith"]
        direction TB
        C["Controllers · guards · DTOs<br/>auth · tenant context · validation"]
        S["Use cases (application services)<br/>synchronous: validate → convert → store → derive"]
        D["Domain modules<br/>industry config · plant · energy & imports · production · analytics · auditing"]
        R["Repository interfaces (domain)<br/>implemented by Prisma repositories"]
        P["Ports: DomainEventPublisher · TaskDispatcher<br/>in-process implementations"]
        C --> S --> D
        S --> R
        S --> P
    end

    subgraph DBC["Container: postgres"]
        PG[("PostgreSQL<br/>config · measurements · imports · audits<br/>RLS tenant isolation")]
    end

    NOTMVP["Not in MVP (added only on a measured trigger)<br/>Redis/BullMQ · worker · RabbitMQ · MQTT · TimescaleDB · imports above the MVP limits"]

    USERS -- "HTTPS" --> NG
    NG -- "REST / JSON" --> C
    R -- "Prisma, one tenant transaction per request<br/>KPIs via SQL on request" --> PG
    P -.- NOTMVP

    style NOTMVP stroke-dasharray: 5 5
```

| Concern | MVP approach |
|---|---|
| Data input | Manual entry forms in Angular (about 10 records per day), and `.xlsx` or `.csv` import within the limits in AD-16 |
| Processing | Synchronous in the API request: validation, unit conversion, insert, and cumulative → interval derivation. Each request, or each import confirmation, is one transaction. |
| Dashboards and KPIs | Computed on request (SQL aggregation + KPI engine). No materialised tables. |
| Cross-module reactions | In-process domain events after commit |
| Infrastructure | `web`, `api` and `postgres` (+ one-off `migrate`). No Redis, worker, broker or TimescaleDB. |

## 6. Backend modular architecture

```mermaid
flowchart LR
    subgraph apps["Deployables"]
        API["apps/api<br/>NestJS HTTP: controllers · DTOs · guards"]
        WRK["apps/worker: future<br/>only when ADR-0001 triggers"]
    end

    subgraph domain["libs/domain (application + domain)"]
        IAM["identity<br/>users · access rows · levels"]
        ORG["organization<br/>tenants · facilities"]
        IND["industry<br/>templates · metrics · units · KPI definitions"]
        PRC["processes<br/>process instances"]
        EQP["equipment<br/>equipment · measurement points"]
        ENE["energy<br/>carriers · measurements · import batches · import mappings"]
        PRD["production<br/>products · production records"]
        ANA["analytics<br/>KPI engine · aggregates · targets"]
        REP["reporting<br/>report definitions · exports"]
        AUD["auditing<br/>energy audits · findings · actions"]
        INT["integrations<br/>external data sources · protocol mappings"]
    end

    subgraph infra["libs/infrastructure"]
        DB["persistence<br/>Prisma repositories · tenant transactions · migrations"]
        MSG["messaging<br/>event publisher · task dispatcher<br/>MVP: in-process"]
        ADP["integrations<br/>protocol adapters · MQTT · OPC UA"]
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

    DB -. "implements repository interfaces" .-> domain
    MSG -. "implements ports" .-> domain
    INT --> ADP
```

### Module catalogue

| Module | Owns (tables / aggregates) | Key responsibilities |
|---|---|---|
| `identity` | users, user facility access (`user_facility_access`: level + scope per facility), user identities (`user_identity`), invitations and one-time reset links, refresh tokens, display devices (later) | Login, token issue, access resolved per request from the user's active access rows, RBAC with three levels defined centrally ([access-control](access-control.md), [ADR-0002](decisions/ADR-0002-access-levels-and-organisation-model.md), [ADR-0004](decisions/ADR-0004-authentication-jwt-oidc-ready.md)) |
| `organization` | tenants, companies, facilities, facility settings | Tenant lifecycle, facilities with time zone, currency and the selected industry template |
| `industry` | industry / process / equipment templates, metric definitions, units, energy carriers, KPI definitions, product templates | The global catalogue that keeps the platform industry-agnostic. Versioned templates. Tenant-level custom definitions, validated as in §6.2. |
| `processes` | process instances (hierarchical) | Instantiate processes from templates ("Kiln 1" from "Kiln"), rename, add custom processes, order and archive them |
| `equipment` | equipment instances, measurement points | Equipment ("Rotary Kiln 01"), meters/points, multipliers (CT ratios), point-to-equipment assignment history |
| `energy` | measurements, import batches and staging rows, **import mapping templates**, carrier properties (NCV, price) | Manual entry and imports: validation, unit normalisation, cumulative → interval derivation, energy conversion, provenance. Owns the column-to-point mappings for imports (§8.1). |
| `production` | products, production records (as measurements on production points), production plans | Output per process and product, plans and targets |
| `analytics` | KPI assignments, targets, materialised KPI values (later), aggregates | The KPI evaluation engine (§6.2), roll-ups (hour / day / month in facility time zone), benchmarks, comparisons |
| `reporting` | report definitions, generated report files | On-demand CSV exports in the request (MVP). PDF is deferred until its requirements are defined. Scheduled reports later, via a background task. |
| `auditing` | energy audits, findings, recommendations, actions | The energy audit workflow (already prototyped). Links findings to processes, equipment and KPI evidence. |
| `integrations` | external data sources, protocol point mappings | Stage 6: connecting protocol adapters (MQTT, OPC UA) to measurement points through the gateway. Import mappings are in `energy`, not here. |

### Module rules

1. **No cycles.** The arrows above are the only allowed directions. They are enforced with Nx tags (`scope:api`, `scope:web`, `scope:shared`, `type:domain`, `type:infrastructure`, `type:app`) and `@nx/enforce-module-boundaries`.
2. **Each domain lib has the same internal layout:** `application/` (use-case services and the transaction boundary, which depend only on domain code and repository interfaces) and `domain/` (entities, value objects, pure rules, domain events and repository interfaces, with no Nest, Prisma or database imports). HTTP controllers and DTOs are **not** in domain libs. They live in `apps/api` (§6.1). Persistence is in `libs/infrastructure/persistence`.
3. **Module public API.** A module exports its application services, event types and repository interfaces from `index.ts`. Its entities' internals and any persistence code stay private.
4. **Cross-module side effects use domain events** through the `DomainEventPublisher` port. For example, `MeasurementRecorded` lets `analytics` invalidate cached figures, and `ProcessArchived` hides the process from dashboards. In the MVP, handlers run in-process after commit, with no library and no broker ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)).
5. **Work is requested through the `TaskDispatcher` port, never a queue library.** In the MVP, tasks run inline. When a trigger in ADR-0001 is met (large imports above the limits, scheduled reports, slow recalculation), the same handlers run in `apps/worker` behind BullMQ, with no change to domain code. Handlers take serialisable, tenant-scoped payloads and are idempotent.

### 6.1 API boundary and dependency direction

The dependency direction is **inward**: infrastructure and the API depend on the application and domain code, and never the other way round. Domain and application code never import Prisma, Nest, HTTP types or infrastructure libraries.

```mermaid
flowchart LR
    API["apps/api<br/>controllers · guards · DTOs · wiring"] --> APP["application<br/>use cases · tenant transaction port"]
    APP --> DOM["domain<br/>entities · rules · repository interfaces"]
    INFRA["infrastructure/persistence<br/>Prisma repositories · tenant transaction runner"] -. "implements" .-> DOM
    INFRA -. "implements the port" .-> APP
    API -. "binds interfaces to implementations at startup" .-> INFRA
```

| Concern | Lives in | May import | Must not import |
|---|---|---|---|
| HTTP controllers, route guards, DTOs, validation pipes, Swagger decorators, request context | `apps/api` (feature folders) | Use-case services, the types they expose, the tenant context | Prisma client; domain rules implemented inline |
| Use cases (application services), transaction boundary | `libs/domain/<module>/application` | Domain entities and rules, repository interfaces, the tenant transaction port | Prisma, Nest, HTTP types, `libs/infrastructure/*` |
| Entities, value objects, pure rules, domain events, **repository interfaces** | `libs/domain/<module>/domain` | Standard library and `libs/shared` types | Nest, Prisma, HTTP, database or messaging code |
| Prisma repositories, tenant transaction runner (`SET LOCAL app.tenant_id`), mapping between Prisma rows and domain objects | `libs/infrastructure/persistence` | `@prisma/client`, the repository interfaces | Controllers, use-case logic, business rules |
| Event publisher, task dispatcher, external adapters | `libs/infrastructure/messaging`, `libs/infrastructure/integrations` | The port interfaces | Domain rules |

Rules that follow:

- **Prisma types never leave `libs/infrastructure/persistence`.** A repository maps Prisma results to domain objects before returning them. Prisma model types must not appear in a use-case signature.
- **The tenant transaction is a port.** A use case asks for work to run in "one tenant-scoped transaction". The infrastructure runs it with `SET LOCAL app.tenant_id`, and the use case never sees the Prisma client ([ADR-0003](decisions/ADR-0003-data-access-prisma.md)).
- **Controllers stay thin.** They validate the DTO, call one use case and map the result to a response. Business rules are never in controllers, and the backend stays authoritative for every rule.
- **Enforcement.** Nx tags and `@nx/enforce-module-boundaries` forbid the imports in the table. A lint rule bans `@prisma/client` and `@nestjs/*` in `libs/domain`. Architecture tests fail if a use case imports infrastructure.

### 6.2 Configurable KPI formulas: validated format

KPIs are configurable data. The formula is a **closed, validated JSON expression tree**, never a string that is evaluated. The node types are the ones defined in [domain-model §6.1](domain-model.md#61-formula-model): `metric`, `ratio`, `weighted_average`, `sum`, `difference`, `constant` and `convert`. Examples are in [domain-model §6.2](domain-model.md#62-examples).

**Validation when a definition is saved** (rejected with field-level errors if any rule fails):

1. **Schema.** The JSON is checked against a fixed schema. Unknown keys, unknown node types and wrong types are rejected.
2. **Closed node set.** Only the node types listed above are allowed. Adding a node type needs an ADR, tests and a concrete use case.
3. **References exist.** Every `metric` code and every filter value (product template, energy carrier) must exist in the catalogue, or in the same tenant's custom definitions. Codes match the pattern `^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$`.
4. **Scope and aggregation are enumerated.** `scope` is `self`, `self_and_descendants` or `facility`. `agg` is `sum`, `average`, `min`, `max` or `last`. Nothing else is accepted.
5. **Units are checked.** Every operand's unit must be convertible to the unit declared on the definition, using the catalogue's conversion factors. A mismatch is rejected at save time, not at query time.
6. **Limits.** Maximum depth 6 and maximum 50 nodes. Numbers are finite, and each constant is within a sane range set by configuration.
7. **Ratios are ratios of sums.** `ratio` always divides the aggregated numerator by the aggregated denominator for the same period and scope. An average of ratios is never produced.
8. **No cycles and no KPI-on-KPI references** in the MVP. A formula references measurements and metrics only.
9. **Versioned.** Saving a changed formula creates a new version. Existing values keep the version they were computed with.

**Evaluation.** One pure TypeScript interpreter in the `analytics` domain walks the validated tree. Data is loaded through repository interfaces. SQL is used only to aggregate measurement data, with parameters from the validated tree, and never takes its text from a formula. A zero denominator returns "no value" with a reason, not zero.

**Forbidden, always:** storing or executing JavaScript, SQL or template code in a formula; `eval` or `Function`; dynamic property access by user-provided names; and any node type outside the closed set.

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
| Text | Hard-coded English | Runtime translation catalogues, English first, Amharic later ([ADR-0005](decisions/ADR-0005-runtime-translation-catalogues.md)) |

Industry-specific *presentation* is limited to configuration values: names, icons, colours, units, benchmark ranges, and optional help text stored with templates. There are **no `if (industry === 'cement')` branches.**

## 8. Measurement data flow

Solid lines are the MVP path. Dashed lines are later extensions (Stage 6) that reuse the same validation and normalisation services.

```mermaid
flowchart LR
    subgraph IN["Input"]
        M["Manual entry form<br/>(MVP)"]
        F["File upload: .xlsx or .csv<br/>(MVP, two-step)"]
        G["MQTT / OPC UA / SCADA gateway<br/>(later, Stage 6)"]
    end

    subgraph IMPORT["Import (MVP): parse, map, preview, confirm"]
        PARSE["Parse .xlsx or .csv within limits<br/>no formulas or external links evaluated"]
        MAP["Apply the facility's mapping template<br/>columns → points · layout · date and time formats"]
        STAGE["Stage rows: status and error reasons<br/>no measurements written"]
        PREV["Preview and errors shown to the user"]
        PARSE --> MAP --> STAGE --> PREV
    end

    subgraph SYNC["Use case: one tenant transaction"]
        VAL["Validate<br/>point exists · range · duplicates · time zone"]
        UNIT["Convert to point's canonical unit"]
        INS["Insert measurement<br/>source_type, quality, batch link"]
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
    F --> PARSE
    PREV -- "user confirms: all valid rows, one transaction" --> VAL
    G -. "HTTPS batches (Stage 6)" .-> VAL
    INS --> MEAS
    DERV --> MEAS
    MEAS --> AGG
    KPI --> WEB
```

Key rules (detailed in [domain-model §5](domain-model.md#5-measurement-concepts)):

- **Cumulative readings** (energy-meter registers) are never summed. The system derives **interval consumption** from consecutive readings, handling meter rollover, replacement and resets. All analytics operate on interval consumption.
- Each measurement point has **one canonical unit**. Incoming values are converted at entry, and the original value and unit are kept with the entry (and in import staging rows) for traceability.
- **Fuel quantities become energy** through carrier properties (net calorific value) that are effective-dated per facility. This reproduces the prototype's coal conversion (6,000 kcal/kg ≈ 6,978 kWh/t) as data, not code.
- **Day boundaries use the facility's time zone.** Timestamps are stored in UTC.
- Every value carries **provenance** (`source_type`: meter / import / manual / calculated / estimated / simulated) and a **quality** flag. Simulated data, such as an hourly shape derived from daily totals, stays labelled all the way to the UI.

### 8.1 File import (.xlsx and .csv): two-step workflow and configurable mapping

File import (`.xlsx` and `.csv`) is part of the MVP (AD-16, [ADR-0001](decisions/ADR-0001-mvp-background-processing.md) amendment). It is synchronous, two-step and atomic. No worker, queue or broker is involved.

**The workflow**

1. **Upload and validate.** `POST /facilities/{id}/imports` receives one `.xlsx` or `.csv` file. The API detects the format from the file content, checks the size (5 MB) and the structure, parses it within the request, and validates every row with the same rules as manual entry. Limits are configuration values.
2. **Preview and errors.** The response shows row counts, errors with their spreadsheet row numbers, and a preview of the first 50 rows. The parsed rows are stored as staging rows (`import_batch`, `import_row`) with status `validated` or `rejected`. **No measurement is written in this step.**
3. **Confirm and save.** `POST /imports/{id}/confirm` writes all valid rows through the same use case as manual entry, in **one database transaction**, and marks the batch `committed`. If any write fails, the whole batch is rolled back, nothing is written, and the batch is marked `failed` with the reason. A committed batch cannot be confirmed again.
4. **Corrections** to a committed import use the normal correction path, which keeps the revision history. Users cannot roll back a committed import (D-07).

**What is stored.** The original file is not kept (D-06). A batch stores the SHA-256 checksum, file name, size, format (`xlsx` or `csv`), uploader, UTC timestamps, the mapping template and its version, the parser version, row counts, failure reasons, and every parsed row with its status and error reasons. Committed measurements link to their batch. This is enough to audit an import and to troubleshoot a row.

**Configurable mapping.** Spreadsheets differ between factories and industries, so no layout is assumed. Each facility has **import mapping templates** (stored in `energy`, versioned, tenant-owned) that define:

- **Format**: `.xlsx` or `.csv`. For `.xlsx`, the **sheet** to read. For `.csv`, the **delimiter** (comma or semicolon). CSV must be UTF-8, with an optional byte-order mark.
- **Header row** and **first data row**.
- **Layout.** The MVP supports two layouts. In **wide** layout, each row is one timestamp and each column is one measurement point. In **long** layout, each row is one reading with columns for timestamp, point code, value and unit.
- **Column to target.** Each source column maps to a measurement point (or to a metric and unit within a point). The source column is identified by its header name, with the column letter as a fallback.
- **Date and time** columns and their formats, and the **decimal separator**. The time zone always comes from the facility (AD-14).
- **Unit** per column, when the spreadsheet carries units, and the expected unit otherwise. The unit must be convertible to the point's canonical unit.

Mapping rules:

- A mapping is **validated when saved**: every target point exists and is active for the facility, every unit is convertible, and no two columns write the same point at the same time.
- A mapping cannot refer to another tenant's or another facility's points.
- Industry templates may ship a **default** mapping, but a facility can change it. The code never reads a fixed column position.
- Every batch records the mapping template version it used, so a past import can be explained even after the mapping changes.

```mermaid
flowchart LR
    U["ADMIN uploads .xlsx or .csv"] --> V["Parse and validate<br/>with the mapping template"]
    V --> P["Preview: counts · row errors · first 50 rows"]
    P -- "confirm" --> T["One transaction:<br/>write valid rows via the measurement use case"]
    T --> C["Batch committed"]
    T -. "any failure" .-> X["Rollback all<br/>batch failed with reason"]
    P -- "cancel" --> D["Batch discarded"]
```

## 9. Multi-tenancy (summary)

Details are in [database-design §4](database-design.md#4-multi-tenancy-and-isolation).

- Shared PostgreSQL database with shared tables. Every tenant-owned table has `tenant_id NOT NULL`.
- **Defence in depth:** (1) the API resolves the user from the token and derives the tenant from the target facility, validated against the user's access rows, never from a tenant ID supplied by the client; (2) repositories always filter by `tenant_id`; (3) PostgreSQL **row-level security** policies on `current_setting('app.tenant_id')`, set per transaction with `SET LOCAL`; (4) **composite foreign keys** `(tenant_id, id)`, so a row can never reference another tenant's parent.
- Global catalogue rows (industry templates, units, system KPI definitions) have no tenant. Tenant-custom definitions use the same tables with a `tenant_id`.
- Users can reach several tenants or companies, for example an external auditor, **only through explicit access rows** (`iam.user_facility_access`), each with its own level at each facility.
- **Three access levels:** `SUPER_ADMIN` (platform-wide), `ADMIN` and `VIEWER` (assigned facilities only, read-only for VIEWER and enforced in the backend). Energy auditing and TV displays are extensions on these levels, not separate roles. The full matrix and enforcement design are in [access-control.md](access-control.md).
- Platform-operator access uses a separate database role and is written to the audit log.

### 9.1 Database Scaling Strategy

This section records the planned direction for scaling the database. It is planning guidance. **The MVP does not implement any of it.**

**Initial architecture (MVP and first SaaS deployment)**

- One shared PostgreSQL database with a shared, tenant-aware schema (AD-06).
- Tenant isolation is enforced through `tenant_id` on every tenant-owned row, authorisation in the backend (above), and database-level safeguards: row-level security and composite foreign keys. See [database-design §4](database-design.md#4-multi-tenancy-and-isolation).

**Future scaling stages**

| Stage | Customers | Database architecture |
|---|---:|---|
| Pilot | 1–5 | One shared database |
| Early Growth | 5–30 | One shared database |
| Expansion | 30–100 | Multiple shared databases as needed |
| Mature SaaS | 100+ | Multiple database pools + dedicated databases |

These customer numbers are planning guidelines, not strict technical limits. **Reaching about 30 customers triggers an architectural review, not an automatic database split.** Each scaling decision must consider:

- database size and growth rate,
- measurement volume,
- query performance against the latency budget,
- concurrent users,
- operational requirements, such as backup and restore, upgrades, and support effort.

**Architectural principles**

1. **No permanent assumption of one database.** Application code must not assume that all tenants will always reside in one database. Every query stays keyed by `tenant_id`, so a tenant can later be moved without redesigning queries.
2. **Scaling does not change business logic or the frontend.** Use cases depend on repository interfaces (P9, §6.1). Changing where data lives is an infrastructure change, and the domain, API contracts and UI stay the same.
3. **Central tenant-to-database allocation.** When multi-database architecture is introduced, the mapping from tenant to database is managed in one place, not in individual modules.
4. **Migrations cover every active customer database.** When there is more than one database, a schema migration must be applied to, and tracked for, every active customer database. See [database-design §7](database-design.md#7-seeds-and-migrations).
5. **Dedicated deployments for enterprise customers.** A dedicated database deployment may be offered to an enterprise customer. It runs the same application code and the same `tenant_id` model.

**MVP scope: out of scope**

The following are explicitly out of scope for the MVP:

- Central database registry.
- Multi-database routing service.
- Multiple database connections or Prisma clients for tenant routing (the data-access layer is Prisma, [ADR-0003](decisions/ADR-0003-data-access-prisma.md)).
- Automatic tenant migration between databases.
- Database pool management.
- Automatic database allocation.

The broader per-tenant-database strategy is also listed in §12.

**Reassessment**

Reassess this architecture around 30 customers, or earlier if performance, database growth or operational requirements justify it. Possible triggers include:

- measured query latency over budget on realistic test data,
- database size or measurement volume approaching what one instance can serve well (the separate TimescaleDB decision is in [database-design §6](database-design.md#6-time-series-storage-and-the-timescaledb-decision)),
- a customer contract or regulation that requires a dedicated data location (see the [data residency investigation](requirements/data-residency-investigation.md), which is still open).

## 10. Cross-cutting concerns

| Concern | Approach |
|---|---|
| Security | No secrets in the repository (public repo). Configuration comes from environment variables, with `.env.example` committed and `.env` ignored. HTTPS only. Rate-limit authentication endpoints. RBAC permissions are checked in guards at the API boundary and again in use cases for business-critical rules. |
| Import safety | Size and row limits, `.xlsx` and `.csv` only with format detection from content, formulas and external links never evaluated, a size guard on unpacked `.xlsx` content, checksum and duplicate-file detection per facility, and escaping of values that start with `=`, `+`, `-` or `@` in every CSV export. |
| Observability | Structured JSON logs (pino) carrying request ID, tenant ID and user ID. Health and readiness endpoints (`@nestjs/terminus`). Data-entry history and import batches (status, counts, errors) are visible in the admin UI. |
| Activity log | An append-only `activity_log` table (who changed what configuration, and when). It is distinct from the *energy audit* domain. |
| Time | UTC in storage. Each facility has an IANA time zone. Reporting periods ("day", "month") are evaluated in facility local time, in the Gregorian calendar for the MVP. Demonstration data uses fictional or generic dates (AD-19). |
| Units & currency | Units come from the catalogue with conversion factors. Currency is set per tenant or facility (ETB for the pilot). Prices are effective-dated and labelled *illustrative* when they are not actual purchase prices. |
| Internationalisation | Runtime translation catalogues, one build, English first, Amharic later ([ADR-0005](decisions/ADR-0005-runtime-translation-catalogues.md)). Template names are stored with translation keys, so localised names can be added later. |
| Testing | Unit tests for domain rules (KPI engine and formula validation, cumulative derivation, unit conversion, import validation). Tenant-isolation integration tests against a real PostgreSQL in Docker. `.xlsx` and `.csv` import fixtures for valid files, invalid rows and mapping edge cases. Paired files with identical content must give identical results. Contract tests check OpenAPI drift. Architecture tests check the dependency rules in §6.1. |

## 11. Gap analysis and migration strategy

| # | Target capability | Current state | Gap | Migration step |
|---|---|---|---|---|
| G1 | Nx monorepo (`apps/web`, `apps/api`, `libs/*`; `apps/worker` only later) | Angular CLI single project | No Nx, no libs, no backend app | Adopt Nx (compatible with Angular 22, no upgrade). Move the app to `apps/web` in an isolated change. Update the GitHub Pages workflow output path. |
| G2 | Backend (NestJS, REST, OpenAPI) | None, only mock services in the browser | Entire backend | `apps/api` skeleton in Stage 1. `Http*Service` implementations behind the existing abstract services. |
| G3 | Database & multi-tenancy | Simulated `companyId` / `facilityId` | No persistence, isolation, or RLS | Stage 1 schema with `tenant_id`, composite FKs, RLS and isolation tests, after the Prisma isolation spike (M1-11) |
| G4 | Authentication & RBAC | None (everyone acts as an admin; TV route is public) | Entire capability | Stage 1: AD-12 + the three-role model in [access-control](access-control.md) |
| G5 | Industry configuration module | One TS `IndustryProfile` (cement) | No equipment templates, metric definitions, KPI definitions, template/instance separation, versioning or textile profile | Generalise the TS model into contract types first (frontend). Then persist as catalogue tables in Stage 2. |
| G6 | Template vs instance separation | Profile processes *are* the plant's processes. Equipment units are embedded in the template. | Can't rename, add or remove processes per company, or model "Kiln 1" vs template "Kiln" | `process` / `equipment` instance entities with `template_id` references |
| G7 | Generic measurement model | Daily `PlantDay` with fixed fields | No measurement points, reading types, interval data or provenance per value | Stage 3 `measurement_point` + `measurement`. Convert the demonstration mock data into fictional measurements as the cement demo seed (AD-19). |
| G8 | Industry-agnostic production metrics | `primaryOutputT`, `intermediateOutputT` (clinker), `dispatchT`, `thermalIntensity` (kcal/kg) in [`plant.model.ts`](../../src/app/models/plant.model.ts); `FacilityTargets.thermalIntensity` | Cement-shaped fields in shared models | Replace with production metrics per process and product (any unit: t, kg, m, pieces) |
| G9 | Configurable KPIs | KPIs computed in component and service code | No KPI definitions or engine | `kpi_definition` with a validated formula tree (§6.2) + KPI engine in `analytics`. In the frontend, render KPI cards from definitions. |
| G10 | Cement-free UI components | Hard-coded labels in `dashboard`, `production`, `factory-display` and `energy-consumption` (about 18 occurrences, e.g. "Cement production", "Kiln heat consumption", "kWh/t cement") | Pages are generic in structure but cement-specific in wording and KPI choice | Move wording into templates and KPI definitions. Pages iterate over configured KPIs. |
| G11 | Energy carriers incl. steam & thermal energy | 11 purchased sources (electricity, coals, fuels, solar, biomass) | No steam, hot water, compressed air or other internal utilities, and no double-counting rule | Carrier catalogue with `purchased` vs `internal` energy carriers (domain-model §5.3) |
| G12 | Background processing | None | **None needed for MVP** ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)) | Build the `DomainEventPublisher` / `TaskDispatcher` ports with in-process implementations in Stage 1. Add a queue only when a trigger is met. |
| G13 | Deployment (Docker Compose) | Static GitHub Pages only | No containers | Stage 1 Compose (postgres, api, web). Keep GitHub Pages for the mock demo. |
| G14 | `.xlsx` and `.csv` import with configurable mapping | None | No upload, validation, preview, mapping or confirm | MVP, synchronous two-step workflow and mapping templates (§8.1, AD-16) |
| G15 | Dependency direction | Abstract services, with mock implementations | No repository interfaces in the domain and no persistence boundary | Declare repository interfaces in each domain module, implement them with Prisma in `libs/infrastructure/persistence`, and enforce the rules in §6.1 with lint and architecture tests (AD-17) |

### Migration approach

1. **Keep the demo live.** The mock data mode remains the default for the GitHub Pages build at every step.
2. **Restructure before adding.** Moving to Nx happens in its own change, with no behaviour changes. Verify with the existing unit tests, the production build and the Pages deploy.
3. **Generalise the frontend against mocks first.** Introduce generic contract types (facility structure, metric, KPI definition, measurement series) in `libs/shared/contracts`. An adapter maps the existing demonstration `PlantDay` mock into that generic shape, and pages are refactored one at a time. Adding a **textile demo configuration** (clearly labelled synthetic data) proves the UI has no cement assumptions *before* any backend exists.
4. **Backend replaces mocks module by module.** For each abstract service, add an `Http*` implementation and switch it via `dataMode`. The mock implementations remain for the demo and for tests.
5. **Replace the demonstration data with fictional seed data.** The mock data is replaced by fictional values generated by `tools/generate_demo_data.py`, and the extraction tool is removed (AD-19, [ADR-0006](decisions/ADR-0006-demonstration-data-and-repository-privacy.md)). Seeds are loaded by a script through the same `MeasurementEntryService` used for manual entry and imports, so validation and derivation rules are exercised end to end.

## 12. Out of scope for the MVP

Message brokers and job queues (BullMQ/Redis, RabbitMQ, MQTT) until ADR-0001's triggers are met, background processing for imports above the MVP limits, microservices, Kubernetes, service mesh, event streaming platforms (Kafka), multi-region deployment, a per-tenant-database strategy (planning stages and MVP exclusions in §9.1), PDF report generation (deferred until its requirements are defined), Excel export, user-initiated rollback of committed imports, payments or billing, AI/ML forecasting, and real-time field integrations before Stage 6.
