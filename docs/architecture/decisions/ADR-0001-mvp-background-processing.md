# ADR-0001: No message broker or job queue in the MVP

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-16 |
| **Supersedes** | The earlier proposal to introduce BullMQ + Redis in Stage 3 |
| **Related** | [Architecture overview](../architecture-overview.md) · [Database design](../database-design.md) · [Implementation roadmap](../implementation-roadmap.md) |

## Context

The first iteration has a small, simple workload:

- Energy and production measurements are **entered manually** in the Angular application.
- Expected volume is **about 10 measurement records per day** (≈ 3,700 per year).
- Every submission can be validated and stored within a normal HTTP request, in well under a second.
- Dashboard figures over a few thousand rows can be computed with ordinary SQL aggregation during an API request.

A message broker or job queue (BullMQ + Redis, RabbitMQ) or an MQTT broker would add containers to run, monitor, secure and back up, plus failure modes such as retries, poison messages and lost jobs. None of that is needed to deliver value. Development time is better spent on **industry configuration, correct energy calculations, the measurement model and dashboard UX**.

## Decision

1. **Do not install or configure BullMQ, Redis, RabbitMQ or an MQTT broker in the MVP.** There is also no `apps/worker` until a background requirement exists.
2. **NestJS processes submissions synchronously:** validate → normalise units → persist → derive interval consumption, all in **one database transaction** per request.
3. **PostgreSQL stores everything**: configuration, transactional data and measurements. TimescaleDB is not needed at this volume either.
4. **Dashboards compute KPIs on request** with SQL aggregation and the KPI engine. Nothing is pre-materialised until query latency requires it.
5. **Business logic stays broker-independent** behind two small ports (below), so background processing can be added later **without redesigning domain logic**.

## MVP runtime: block diagram

```mermaid
flowchart LR
    subgraph CLIENT["Browser"]
        WEB["Angular app<br/>• manual entry forms<br/>• dashboards · TV display<br/>• configuration screens"]
    end

    subgraph SERVER["NestJS API: single process"]
        direction TB
        CTRL["REST controllers<br/>auth · tenant context · DTO validation"]
        APP["Application services<br/>MeasurementEntryService<br/>KpiQueryService · …"]
        DOMAIN["Domain logic<br/>unit conversion · cumulative → interval<br/>KPI formula engine"]
        PORTS["Ports<br/>DomainEventPublisher · TaskDispatcher<br/>MVP: in-process implementations"]
        CTRL --> APP --> DOMAIN
        APP --> PORTS
    end

    DB[("PostgreSQL<br/>configuration · measurements<br/>row-level security")]

    WEB -- "HTTPS / JSON<br/>submit measurement" --> CTRL
    CTRL -- "201 Created + validation result" --> WEB
    WEB -- "GET dashboard / KPIs" --> CTRL
    APP -- "writes: one transaction per request<br/>reads: SQL aggregation on request" --> DB
```

Deployed containers (Docker Compose): `web` (nginx serving the Angular build), `api` (NestJS), `postgres`, plus a one-off `migrate` step. **No `redis`, `worker` or broker containers.**

### Request flow: submitting a measurement

```mermaid
sequenceDiagram
    actor Op as Operator
    participant Web as Angular app
    participant Api as NestJS controller
    participant Svc as MeasurementEntryService
    participant Db as PostgreSQL

    Op->>Web: Enter meter reading / production quantity
    Web->>Api: POST /facilities/{id}/measurements
    Api->>Api: Authenticate, resolve tenant, validate DTO
    Api->>Svc: submit(command)
    Svc->>Db: BEGIN + SET LOCAL app.tenant_id
    Svc->>Db: Load measurement point (unit, reading type)
    Svc->>Svc: Domain rules: range check, unit conversion
    Svc->>Db: INSERT measurement (source_type = manual)
    opt cumulative meter
        Svc->>Db: Read previous reading
        Svc->>Svc: Derive interval consumption (rollover / reset rules)
        Svc->>Db: UPSERT derived interval value (source_type = calculated)
    end
    Svc->>Db: COMMIT
    Svc->>Svc: Publish MeasurementRecorded (in-process handlers)
    Api-->>Web: 201 Created
    Web-->>Op: Saved: dashboard reflects it on next load
```

## Keeping background processing pluggable

Domain and application code depend only on **interfaces** declared in `libs/shared`. The MVP binds them to in-process implementations. Later, the same interfaces are bound to queue-backed implementations in the Nest module configuration. **Application services and domain logic do not change.**

```ts
// libs/shared/utilities/src/ports.ts (sketch)
export interface DomainEvent {
  readonly type: string;            // 'MeasurementRecorded'
  readonly tenantId: string;        // every event and task is tenant-scoped
  readonly occurredAt: string;      // ISO timestamp
  readonly payload: unknown;        // plain, serialisable data: no entities, no DB handles
}

/** Notify other modules that something happened. */
export abstract class DomainEventPublisher {
  abstract publish(event: DomainEvent): Promise<void>;
}

/** Ask for a unit of work to be executed: now (MVP) or by a worker (later). */
export abstract class TaskDispatcher {
  abstract dispatch<T>(task: { name: string; tenantId: string; payload: T; idempotencyKey: string }): Promise<void>;
}
```

| Port | MVP implementation | Later implementation |
|---|---|---|
| `DomainEventPublisher` | `InProcessEventPublisher`: calls registered handlers synchronously after the transaction commits (a few lines of code, no library) | Transactional **outbox** table, relayed to BullMQ, or to RabbitMQ if other systems consume the events |
| `TaskDispatcher` | `InlineTaskDispatcher`: invokes the task handler immediately in the same process | `BullMqTaskDispatcher`: enqueues the task, and `apps/worker` runs the **same handler** |

Rules that make the later switch a configuration change:

1. **Handlers are application services**, not queue consumers. A queue consumer is a thin adapter that calls the handler.
2. **Payloads are serialisable** and carry `tenantId`. Handlers open their own tenant-scoped transaction, exactly as an HTTP request does.
3. **Handlers are idempotent** (using `idempotencyKey` and upserts), so retries are safe when a queue is introduced.
4. **No domain code imports** `bullmq`, `amqplib`, `mqtt` or any transport library. Transport code lives only in `libs/infrastructure/messaging` and `libs/infrastructure/integrations`.
5. **Long-running logic is written as a function over a bounded range** (e.g. "recalculate KPIs for facility X, period Y"). It can then run inline today and be chunked into jobs later.

## Future extension: block diagram

This shows where each technology *would* fit. None of it is installed until a trigger in the next section is met.

```mermaid
flowchart LR
    subgraph EDGE["Plant network: later"]
        SENS["Meters / PLC / SCADA"]
        GW["Edge gateway<br/>OPC UA / Modbus client"]
        MQTT["MQTT broker<br/>(evaluate)"]
        SENS --> GW
        SENS -.-> MQTT
        MQTT -.-> GW
    end

    WEB["Angular app"]
    API["NestJS API"]
    DB[("PostgreSQL<br/>(+ TimescaleDB if volume requires)")]
    Q[("Redis + BullMQ<br/>(evaluate)")]
    WRK["apps/worker<br/>same application services"]
    RMQ[("RabbitMQ<br/>(consider)")]
    EXT["Independent systems<br/>ERP · CMMS · BI"]

    WEB --> API
    API --> DB
    GW -- "HTTPS batches" --> API
    API -. "TaskDispatcher<br/>imports · reports · recalculation" .-> Q
    Q -.-> WRK
    WRK --> DB
    API -. "outbox relay<br/>domain events" .-> RMQ
    RMQ -.-> EXT
```

## Triggers for introducing infrastructure

| Technology | Introduce when at least one is true | Typical first use |
|---|---|---|
| **BullMQ + Redis** (job queue) | A request regularly takes more than ~2–3 s (e.g. Excel/CSV imports with thousands of rows); **scheduled** work is needed (monthly reports, reminders); work must be retried independently of a user request (emails, external APIs); KPI recalculation after bulk corrections becomes noticeably slow | Data imports, scheduled reports, KPI materialisation |
| **MQTT** (broker or client) | A customer needs **automatic sensor/meter data** and their devices or gateway publish over MQTT | Sensor ingestion via an edge gateway, pushed to the API in batches |
| **RabbitMQ** (message broker) | **Independent systems** (ERP, CMMS, BI, a separately deployed ingestion service) need reliable, decoupled, message-based communication with guaranteed delivery and multiple consumers. BullMQ is a *job queue* for our own workers, not an integration bus. | Publishing domain events to other systems via the outbox |
| **TimescaleDB** | Interval data at ≤ 15 min is planned, or volume heads towards tens of millions of rows | Hypertable and continuous aggregates for measurements |
| **Materialised KPI values** | Dashboard API latency exceeds its budget with on-request aggregation | `kpi_value` table refreshed by a task |

Before introducing any of them, write a follow-up ADR with the measured trigger, the chosen technology and its operational plan (monitoring, backup, failure handling).

## Consequences

**Positive**

- The MVP deploys as three long-running containers (`web`, `api`, `postgres`). It is simple to run, back up and reason about.
- Errors surface immediately to the user who submitted the data. There are no silent failed jobs.
- Strong consistency: once a reading is saved, its derived consumption is too, and the next dashboard load reflects it.

**Negative / accepted risks**

- Large file imports and scheduled reports are **not** part of the MVP. They wait for the BullMQ trigger.
- Dashboard queries aggregate on request. This is fine at MVP volume and is monitored as data grows.
- In-process event handlers run within the request's lifetime. A crash after commit but before a handler finishes can skip that handler. This is acceptable now because handlers only maintain derived data that can be recomputed. The outbox pattern closes this gap when a broker is introduced.

## Alternatives considered

| Alternative | Why not now |
|---|---|
| BullMQ + Redis from day one | Extra infrastructure and failure modes for ~10 records per day. There is no workload that needs it. |
| RabbitMQ | Solves inter-system messaging, which the MVP doesn't have |
| PostgreSQL-backed queue (e.g. pg-boss) | Avoids Redis but is still a queue we don't need. Worth comparing with BullMQ *when* the trigger is met. |
| `@nestjs/schedule` cron inside the API | No scheduled work in the MVP. Note that in-process cron runs once per API replica, so it needs care if the API is ever scaled out. |
