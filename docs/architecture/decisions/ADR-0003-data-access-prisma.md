# ADR-0003: PostgreSQL with Prisma for data access and migrations

| | |
|---|---|
| **Status** | Accepted (decided by the product owner, 2026-12-17) |
| **Date** | 2026-12-17 |
| **Resolves** | AD-11 (data access library) |
| **Related** | [Architecture overview](../architecture-overview.md) · [Database design](../database-design.md) · [ADR-0001](ADR-0001-mvp-background-processing.md) · [ADR-0002](ADR-0002-access-levels-and-organisation-model.md) |

## Context

AD-11 was open. The architecture overview recommended **Drizzle ORM** and listed Prisma as an alternative, with two concerns:

- **Row-level security** needs every tenant-scoped query to run in a transaction that sets the tenant context (`SET LOCAL app.tenant_id`).
- **Time-series and raw SQL.** Hypertables, continuous aggregates and most dashboard queries are raw SQL in any option.

> **Correction for the record.** Neither this ADR nor the architecture documentation recommended Prisma. The documented recommendation was Drizzle. Sequelize has not been evaluated in the documentation. Prisma is the product owner's decision, taken on 2026-12-17. The trade-offs below are the ones we accept and must manage.

The MVP workload is small: about 10 manual measurement records per day, plus dashboard aggregation on request (see ADR-0001). That workload does not favour any option strongly. The deciding factors are typed application code, migration tooling and PostgreSQL compatibility.

## Decision

1. **PostgreSQL is the only database.** TimescaleDB is not required for the MVP (AD-07). The schema stays compatible with a later hypertable conversion.
2. **Prisma** (`prisma` CLI and `@prisma/client`) is the data access library for application queries and for schema migrations.
3. **Raw SQL migrations** are used for everything the Prisma schema cannot express:
   - roles and grants (`app_migrator`, `app_runtime` with `NOBYPASSRLS`, `app_platform`);
   - RLS policies and `ENABLE ROW LEVEL SECURITY`;
   - composite foreign keys that include `tenant_id`, partial unique indexes and check constraints;
   - extensions, and later hypertables and continuous aggregates.
4. **Dashboard aggregation** (`date_trunc` in the facility time zone, sums, ratios of sums) uses `$queryRaw` through a small query layer. It is not forced into the Prisma query builder.

## Rules that make this safe

1. **Every tenant-scoped request runs in a tenant transaction.** The only way to open one is the shared helper (for example `withTenantTransaction`). It runs `SELECT set_config('app.tenant_id', $1, true)` (same effect as `SET LOCAL`) and sets the user and facility context. Application code must not use the Prisma client directly outside this helper. This is enforced by code review, by a lint rule in the repository, and by the isolation tests.
2. **RLS is the backstop, not the only check.** The runtime role is `NOBYPASSRLS` and is not the table owner (database-design §4.3). A query that forgets the tenant context returns no rows. It does not leak rows across tenants.
3. **Interactive transactions hold a connection.** Keep them short. Do not make external calls (HTTP, file I/O beyond the request payload) inside them.
4. **`schema.prisma` does not describe RLS, roles or check constraints.** Migrations are the source of truth for those. CI runs the migrations against a real PostgreSQL. The spike must prove that Prisma's migration workflow does not drop or alter RLS policies that it does not model.
5. **Pin the Prisma version** in the spike. Only rely on features that the spike has verified for that version.

## Consequences

**Positive**

- Typed models and generated client types for CRUD (configuration, facilities, users, measurement points).
- One migration workflow, with raw SQL where the database needs it.

**Negative / accepted risks**

- Two kinds of schema truth (`schema.prisma` and SQL migrations). Mitigation: CI checks that the migrations apply cleanly and that the isolation suite passes.
- Some Prisma query patterns can silently skip the tenant transaction. Mitigation: rule 1, plus the isolation tests.
- More SQL than an ORM-first design would need. This is expected for RLS and time series.

## Validation required before the schema is built

The Prisma spike (issue M1-11) must prove all four points.

**Gate:** no schema beyond the spike is built until all four checks pass. Product owner decision (2026-12-17): Prisma is the preferred direction, and Drizzle is the fallback if the isolation spike identifies a significant problem. A significant failure switches the decision to Drizzle, recorded in a superseding ADR. Minor problems are fixed in the approach and do not change the decision.

1. A query without tenant context returns no rows under the runtime role.
2. `set_config(..., true)` inside an interactive transaction isolates two tenants that share a connection pool.
3. An RLS policy written in a SQL migration survives `prisma migrate` deploy and dev workflows.
4. Concurrent tenant transactions do not leak context between requests.

## Alternatives considered

| Option | Status |
|---|---|
| **Prisma** | **Accepted** (this ADR) |
| Drizzle ORM | Documented recommendation in the architecture overview. Fallback if the spike fails. |
| TypeORM | Nest default. Weaker typing. Not chosen. |
| Sequelize | Not evaluated in the documentation. Not chosen. |
| Raw `pg` with a hand-written query layer | Simplest dependency, most code to write and maintain. Not chosen. |
