# Energy Platform: issue breakdown

| | |
|---|---|
| **Status** | Proposed, awaiting approval. **No GitHub issues have been created.** |
| **Date** | 2026-12-17 |
| **Roadmap** | [roadmap-proposal.md](roadmap-proposal.md): milestones, board, agent workflow, open decisions |

## How to read this document

Each issue has:

- **Description:** the work to be done.
- **Acceptance criteria:** what must be true for the issue to be Done.
- **Depends on:** issues that must be Done first. The `Depends on` line is the dependency graph.
- **Labels:** from the label set in the roadmap (§4).
- **Milestone · Component · Priority · Agent:** the values for the GitHub Project fields.

Issues refer to the architecture documents. They do not restate them. If an issue conflicts with an accepted ADR, the ADR wins, and the issue must be changed before work starts.

**Totals:** 90 issues. M1 14 · M2 13 · M3 13 · M4 16 · M5 8 · M6 8 · M7 10 · M8 8.

---

## M1: Project foundation & infrastructure

### M1-01 Nx spike: initialise in place or generate a fresh workspace
- **Description:** Decide how the current Angular project moves into an Nx layout (`apps/web`). Compare running `nx init` on the existing project with generating a new workspace and moving `src/` into it. Record the choice in a short note.
- **Acceptance criteria:**
  - The note compares both options on build output path, test setup and effort.
  - The chosen option keeps Angular 22 and the existing `@angular/build` setup (AD-02).
  - The note is linked from the roadmap.
- **Depends on:** none
- **Labels:** `type:spike`
- **Milestone:** M1 · **Component:** Infrastructure · **Priority:** P0 · **Agent:** architect

### M1-02 Move the Angular app to apps/web and keep existing scripts working
- **Description:** Move the Angular application into `apps/web` using the approach from M1-01. Update `angular.json`, `tsconfig` paths and the GitHub Pages workflow output path (`dist/apps/web/browser`).
- **Acceptance criteria:**
  - `npm run test:ci`, `npm run build` and `npm run build:gh-pages` still work, with the same script names.
  - The production build output is the same apart from the path.
  - The GitHub Pages workflow uses the new output path.
  - The prototype pages look and behave the same (manual check).
- **Depends on:** M1-01
- **Labels:** `type:chore`
- **Milestone:** M1 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M1-03 ESLint and Nx module-boundary rules
- **Description:** Add ESLint with `angular-eslint` (flat config) and Nx module-boundary rules with tags for `app`, `lib` and `shared`. There is no linter today.
- **Acceptance criteria:**
  - `npm run lint` runs and passes on the existing code.
  - A deliberate import from `app` into a forbidden library fails lint. A test fixture proves it.
  - The rule set is documented in the README.
  - An architecture test fails if `libs/domain` or any `application/` folder imports `@prisma/client`, `@nestjs/*` or `libs/infrastructure` (architecture-overview §6.1, AD-17).
- **Depends on:** M1-02
- **Labels:** `type:chore`
- **Milestone:** M1 · **Component:** Testing · **Priority:** P0 · **Agent:** frontend

### M1-04 NestJS API skeleton with health endpoint
- **Description:** Create `apps/api` as a NestJS 12 application (AD-04) with a `GET /health` endpoint from `@nestjs/terminus`.
- **Acceptance criteria:**
  - The API starts with `npm run start:api` (or the Nx equivalent).
  - `GET /health` returns 200 when the process is up and 503 when the database check fails (the check is added in M1-12).
  - The skeleton has one unit test for the health controller.
- **Depends on:** M1-01
- **Labels:** `type:feature`
- **Milestone:** M1 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M1-05 Typed configuration and structured logging
- **Description:** Load configuration from environment variables and validate it at startup, so the process fails fast on missing values. Add structured JSON logging with a request ID. Logs must never include passwords, tokens, tenant data or personal data by default.
- **Acceptance criteria:**
  - Missing or invalid environment variables stop startup with a clear message.
  - `.env.example` lists every variable. No real values are committed.
  - Each request gets a request ID, returned in a response header and included in logs.
  - A test proves that a login body containing a password is redacted in logs.
- **Depends on:** M1-04
- **Labels:** `type:feature`, `security`
- **Milestone:** M1 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M1-06 OpenAPI, global validation and error envelope
- **Description:** Generate the OpenAPI document with `@nestjs/swagger` at `/api/docs` (AD-05). Apply a global `ValidationPipe` with `whitelist` and `forbidNonWhitelisted` (AD-13). Return one error format for all failures.
- **Acceptance criteria:**
  - `/api/docs` lists the health endpoint.
  - An unknown field in a request body returns 400 with a field-level error.
  - Every error response has the same shape: `code`, `message`, `details` and `requestId`.
  - Tests cover validation failure, not-found and an unhandled error (no stack trace in the response).
- **Depends on:** M1-04, M1-05
- **Labels:** `type:feature`
- **Milestone:** M1 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M1-07 PostgreSQL service in Docker Compose
- **Description:** Add a `postgres` service to Docker Compose (AD-06, AD-09). Use a named volume and a health check. No secrets in the file: values come from `.env`.
- **Acceptance criteria:**
  - `docker compose up postgres` starts a healthy database.
  - Data survives `docker compose down` (the volume is kept).
  - The database password comes from the environment and is not in version control.
- **Depends on:** none
- **Labels:** `type:chore`, `security`
- **Milestone:** M1 · **Component:** Infrastructure · **Priority:** P0 · **Agent:** backend

### M1-08 Domain event and task ports with in-process implementations
- **Description:** Add the `DomainEventPublisher` and `TaskDispatcher` ports, with in-process implementations that call handlers synchronously (ADR-0001). Add the `DomainEvent` shape with `tenantId`. Business code must depend only on the ports.
- **Acceptance criteria:**
  - Ports and in-process implementations exist in `libs/shared` and `libs/infrastructure/messaging`.
  - A unit test shows that a published event reaches a registered handler.
  - A lint rule (M1-03) fails if domain code imports `bullmq`, `amqplib` or `mqtt`.
- **Depends on:** M1-04
- **Labels:** `type:feature`
- **Milestone:** M1 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

### M1-09 CI pipeline: lint, unit tests and builds
- **Description:** Add a CI workflow that runs on every pull request: lint, unit tests for the web app and the API, and both production builds. Use Node 24 (AD-10).
- **Acceptance criteria:**
  - A pull request with a failing unit test is marked failed.
  - The workflow runs `npm ci`, lint, the tests and both builds.
  - The existing GitHub Pages deploy still runs only on the default branch.
- **Depends on:** M1-03, M1-04
- **Labels:** `type:chore`
- **Milestone:** M1 · **Component:** Testing · **Priority:** P0 · **Agent:** backend

### M1-10 Dockerfiles and the full Compose stack
- **Description:** Add Dockerfiles for `api` and `web` (nginx serving the built app). Extend Compose to run `postgres`, `api`, `web` and a one-off `migrate` service. No Redis or worker (ADR-0001).
- **Acceptance criteria:**
  - `docker compose up` gives a running web app, which calls the API through the proxy.
  - `docker compose config` shows no `redis` or `worker` service.
  - Images run as a non-root user.
- **Depends on:** M1-02, M1-06, M1-13
- **Labels:** `type:feature`, `security`
- **Milestone:** M1 · **Component:** Infrastructure · **Priority:** P1 · **Agent:** backend

### M1-11 Prisma spike: prove tenant isolation before building on it
- **Description:** Validate ADR-0003 with a throwaway spike against PostgreSQL. Use a non-owner runtime role, a Prisma interactive transaction, `set_config('app.tenant_id', …, true)` and a simple RLS policy. Pin the Prisma version.
- **Acceptance criteria:**
  - Check 1: a query without tenant context returns no rows under the runtime role.
  - Check 2: `set_config(..., true)` inside an interactive transaction isolates two tenants that share a connection pool.
  - Check 3: an RLS policy written in a SQL migration survives `prisma migrate` deploy and dev.
  - Check 4: concurrent tenant transactions do not leak context between requests.
  - All four checks run automatically in CI against a real PostgreSQL.
  - The result is written to a short report with the Prisma version and the exact commands run. Until all four checks pass, no schema beyond the spike is built (the gate in ADR-0003). If a significant failure is found, the report evaluates Drizzle (the ADR-0003 fallback) and records a superseding ADR.
- **Depends on:** M1-07, M1-04
- **Labels:** `type:spike`, `adr`, `tenant-isolation`, `security`
- **Milestone:** M1 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M1-12 Database module and tenant transaction helper
- **Description:** Add the Prisma service and the tenant-scoped transaction helper (ADR-0003 rule 1). The helper sets the tenant and user context for each transaction. The runtime connection uses the `app_runtime` role.
- **Acceptance criteria:**
  - Every tenant-scoped query goes through the helper. A lint rule or test blocks direct client use outside it.
  - `GET /health` checks the database connection.
  - Integration test: a helper call without a tenant fails before running any query.
  - The helper is exposed to use cases as a port. Prisma types do not leave `libs/infrastructure/persistence` (architecture-overview §6.1).
- **Depends on:** M1-11
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M1 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M1-13 Migration workflow and seed runner
- **Description:** Set up ordered SQL migrations (schema, RLS, grants) alongside `schema.prisma`, as in database-design §7. Add a seed runner for idempotent catalog and industry seeds. Add the one-off `migrate` service to Compose.
- **Acceptance criteria:**
  - `migrate` applies all migrations to an empty database, and a second run changes nothing.
  - Seeds run twice without duplicates (idempotent upserts by `code` and `version`).
  - CI can run the migrations against a fresh PostgreSQL.
- **Depends on:** M1-12, M1-07
- **Labels:** `type:feature`
- **Milestone:** M1 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M1-14 CI integration tests and OpenAPI drift check
- **Description:** Add a CI job with a PostgreSQL service container. It runs the API integration tests and the migrations, and checks that the committed OpenAPI document matches the code.
- **Acceptance criteria:**
  - The job fails when a migration fails or an endpoint is removed without updating the OpenAPI file.
  - The job runs on every pull request.
  - The job runs in under 10 minutes on the current code.
- **Depends on:** M1-09, M1-13, M1-06
- **Labels:** `type:test`
- **Milestone:** M1 · **Component:** Testing · **Priority:** P1 · **Agent:** backend

---

## M2: Industry-agnostic frontend & configuration

### M2-01 Anonymise demonstration data
- **Description:** Replace the source company's name, facility names and workbook-derived figures with fictional data (ADR-0006, D-02). Update the mock data, the prototype text, the extraction tool (`tools/extract_dpr.py`, replaced by `tools/generate_demo_data.py`), the README and the database design §7. Rename files that carry the company name. Remove the real figures from the current tree.
- **Acceptance criteria:**
  - Searching the current tree (code and docs) for the company name, `extract_dpr` and the workbook-derived data finds nothing.
  - The fictional data keeps the same shape, and `mock-data-consistency.spec.ts` passes.
  - Every demonstration value is labelled as simulated or fictional.
  - History is not rewritten by this issue. The history question is decision D-18 (ADR-0006).
- **Depends on:** none (D-02 decided, ADR-0006)
- **Labels:** `type:chore`, `security`
- **Milestone:** M2 · **Component:** Documentation · **Priority:** P0 · **Agent:** frontend

### M2-02 Shared contracts library
- **Description:** Create `libs/shared/contracts` with generic types: `FacilityStructure`, `ProcessNode`, `MetricDefinition`, `KpiDefinition`, `KpiValue`, `MeasurementSeries` and `Provenance`. These become the API contract in M4 and M5.
- **Acceptance criteria:**
  - The types compile in the web app and the API.
  - The types contain no industry names, company names or units hardcoded for one industry.
  - Unit tests cover the type guards, if any are added.
- **Depends on:** M1-02
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-03 Extract the generic UI library
- **Description:** Move the generic components into `libs/ui`: chart component, chart options, KPI card, chart card, status chip, target meter, segmented bar and page header.
- **Acceptance criteria:**
  - The prototype renders the same, with no visual change (manual check on each page).
  - `libs/ui` has no imports from `app` (checked by lint, M1-03).
  - Existing component behaviour is covered by tests.
- **Depends on:** M2-02, M1-03
- **Labels:** `type:chore`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-04 Mock adapter to the generic contracts
- **Description:** Map the mock plant data to the generic contracts through an adapter. The cement wording moves into the cement configuration. The mock data remains the data source for now.
- **Acceptance criteria:**
  - Every page receives the generic contracts from the adapter.
  - `mock-data-consistency.spec.ts` and the aggregate tests still pass.
  - Totals on the dashboard are the same before and after this adapter change, using the same fixed-seed demonstration data. Figures change only when the data is regenerated (M2-01).
- **Depends on:** M2-02, M2-01
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-05 Industry configuration model
- **Description:** Replace the static `IndustryProfile` with a data-driven industry configuration. It contains the process tree, production metrics, energy indicators, units and KPI definitions. The cement configuration is a data file, and the code reads it without knowing about cement (CLAUDE.md, domain principles).
- **Acceptance criteria:**
  - Components read processes and metrics from the configuration, not from constants.
  - The cement configuration contains Crusher, Raw Mill, Coal Mill, Kiln, Cement Mill and Packing.
  - Adding a second configuration requires no component changes (proved by M2-10).
- **Depends on:** M2-02
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-06 Dashboard KPI cards from definitions
- **Description:** Render the dashboard's KPI cards and charts from KPI definitions, so no card label is hardcoded (for example "Kiln heat consumption" or "kWh/t cement").
- **Acceptance criteria:**
  - The dashboard shows the same figures and labels for the cement configuration.
  - No cement term appears in `dashboard.component.*`.
  - The unit and label come from the definition.
- **Depends on:** M2-03, M2-05
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-07 Production and processes pages from configuration
- **Description:** Make the Production and Processes pages iterate over the configured processes and products. Remove the hard-coded process lists and labels.
- **Acceptance criteria:**
  - Production and Processes render from the configuration only.
  - Process charts and the process share use the configured process order.
  - No cement term remains in these two components.
- **Depends on:** M2-05
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-08 Energy consumption, TV display and audits from configuration
- **Description:** Make the Energy consumption, Factory TV and Energy audits pages read from the configuration. Remove the remaining hard-coded cement labels.
- **Acceptance criteria:**
  - All three pages render with the cement configuration, with no change in figures or wording apart from the configured labels.
  - No cement term remains in these components.
- **Depends on:** M2-05
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-09 Lint rule against industry terms in generic code
- **Description:** Add a lint or test rule that fails if industry terms (for example `cement`, `clinker`, `kiln`, `textile`) appear in `libs/ui` or in generic feature code. Configuration folders are excluded.
- **Acceptance criteria:**
  - The rule fails on a deliberate `kiln` in `libs/ui` and passes on the current code.
  - The list of terms is in one configuration file, reviewed by the architect.
- **Depends on:** M2-06, M2-07, M2-08
- **Labels:** `type:test`
- **Milestone:** M2 · **Component:** Testing · **Priority:** P0 · **Agent:** frontend

### M2-10 Textile demo configuration and second demo tenant
- **Description:** Add a textile configuration: Spinning, Weaving/Knitting, Dyeing, Printing, Finishing and Packaging. Energy carriers are electricity, natural gas and steam. Output is in kg and metres. Add a second, fictional demo tenant to the facility selector, with synthetic data labelled as simulated.
- **Acceptance criteria:**
  - Selecting the textile demo changes processes, KPIs, units and charts with no industry-specific code.
  - All textile values carry the `simulated` provenance label.
  - Both demo tenants use ETB and Africa/Addis_Ababa from configuration (M2-12).
- **Depends on:** M2-05, M2-01
- **Labels:** `type:feature`, `pilot`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-11 Catalog schema and seeds
- **Description:** Create the `catalog` schema: quantity kinds, units, energy carriers, metric definitions, and versioned industry templates with processes, equipment and product templates. Seed the universal KPIs, the cement template and the textile template. Seeds are idempotent upserts by `(code, version)` (database design §7).
- **Acceptance criteria:**
  - Migrations create the tables with the constraints from database design §3.
  - Seeds run twice with no duplicates.
  - Seeded process and product names are generic industry terms, not company names.
- **Depends on:** M1-13
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M2-12 Configurable currency, time zone, number format and localisation
- **Description:** Replace the `CURRENCY` constant with configuration per tenant and facility: currency code and symbol (ETB), IANA time zone (Africa/Addis_Ababa), number and date formats. Add the localisation infrastructure with English strings externalised and Amharic-ready, using runtime translation catalogues (ADR-0005). See the pilot requirements §2 and §3.
- **Acceptance criteria:**
  - No currency code, symbol or time zone is hardcoded in components or services.
  - A test with a second currency and a different time zone formats figures and times correctly.
  - English is the only UI language in the MVP, and the message catalogue can take a second language without code changes.
  - No per-language build is used. The implementation follows ADR-0005. Any new dependency is justified in the pull request.
- **Depends on:** M2-05
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M2-13 Read-only catalog API and frontend client
- **Description:** Add read-only endpoints `GET /catalog/industries` and `GET /catalog/industries/{code}/templates`, documented in OpenAPI. Add a frontend catalog client that reads from the API when `dataMode` is `api`, and from the mocks otherwise.
- **Acceptance criteria:**
  - Both endpoints return the seeded cement and textile templates.
  - The endpoints need no tenant context, because the catalog is shared.
  - The frontend client passes the same unit tests in `mock` and `api` modes.
- **Depends on:** M2-11, M1-06
- **Labels:** `type:feature`
- **Milestone:** M2 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

---

## M3: Authentication & access control

### M3-01 Identity and organisation schemas
- **Description:** Create the `iam` and `org` schemas: tenants, companies, facilities (with `facility_type`, time zone and currency), users, `user_facility_access` (ADR-0002), invitations and `user_identity` (ADR-0004). Use composite foreign keys with `tenant_id` and partial unique indexes from access-control §3.
- **Acceptance criteria:**
  - Migrations match access-control §3 and database design §3.
  - Constraints reject an access row for a facility in another tenant.
  - Only `provider = 'local'` is used for `user_identity`.
- **Depends on:** M1-13, M1-11 (no schema beyond the spike until the four isolation checks pass, ADR-0003)
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M3 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M3-02 Row-level security and runtime roles
- **Description:** Add RLS policies for tenant and facility scope, and the roles `app_migrator`, `app_runtime` (`NOBYPASSRLS`) and `app_platform` (database design §4.3). The runtime role must not own the tables.
- **Acceptance criteria:**
  - With `app_runtime`, a query without tenant context returns no rows for every tenant-scoped table.
  - A migration test confirms the runtime role has no `BYPASSRLS` and is not the table owner.
  - `app_platform` use is logged (access-control §5).
- **Depends on:** M3-01, M1-11
- **Labels:** `type:feature`, `tenant-isolation`, `security`
- **Milestone:** M3 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M3-03 Credentials, argon2id and first SUPER_ADMIN bootstrap
- **Description:** Store passwords with argon2id hashing. Add a password policy. Create the first SUPER_ADMIN with a logged CLI or seed command, as access-control §9.2 item 5 proposes.
- **Acceptance criteria:**
  - Passwords are never stored or logged in plain text. A test checks this.
  - The bootstrap command refuses to run if a SUPER_ADMIN already exists.
  - Bootstrap writes an entry to `ops.activity_log`.
- **Depends on:** M3-01
- **Labels:** `type:feature`, `security`
- **Milestone:** M3 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M3-04 Login, refresh rotation, logout and rate limiting
- **Description:** Implement login, logout and refresh per ADR-0004. Access tokens are short-lived JWTs with no roles inside. Refresh tokens are stored as hashes, rotated on every use, and sent in an httpOnly cookie. Add rate limiting and lockout (D-15, D-16).
- **Acceptance criteria:**
  - Reusing a rotated refresh token revokes the session and is logged.
  - Login errors do not reveal whether an email exists.
  - Repeated failed logins trigger the lockout values confirmed in D-15.
  - Sign-in and sign-out are written to `ops.activity_log`.
- **Depends on:** M3-03, M1-05
- **Labels:** `type:feature`, `security`
- **Milestone:** M3 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M3-05 Authorisation guard with default deny
- **Description:** Add the authorisation guard. Every endpoint is denied unless it has an explicit permission. Access levels are looked up for each request from `user_facility_access`. `SUPER_ADMIN` applies platform-wide.
- **Acceptance criteria:**
  - An endpoint without a permission declaration returns 403. A test checks every registered route.
  - A revoked access row takes effect on the next request, without waiting for the token to expire.
  - Access decisions are based on the database, not on token claims.
- **Depends on:** M3-04
- **Labels:** `type:feature`, `security`, `tenant-isolation`
- **Milestone:** M3 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M3-06 Permission matrix and VIEWER read-only enforcement
- **Description:** Define the permission matrix once, in code, as access-control §8 describes. Enforce read-only access for VIEWER on every write endpoint and in read-only database transactions for display accounts.
- **Acceptance criteria:**
  - The matrix matches access-control §4 for all three levels.
  - A VIEWER request to any write endpoint returns 403.
  - The matrix is the only place permissions are defined. A test fails if a permission is defined elsewhere.
- **Depends on:** M3-05
- **Labels:** `type:feature`, `security`
- **Milestone:** M3 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M3-07 Grant and revoke rules with last-ADMIN protection
- **Description:** Implement the grant rules in access-control §6: an ADMIN can grant ADMIN and VIEWER only at facilities where they are ADMIN. A facility always keeps at least one active ADMIN, enforced in the database transaction.
- **Acceptance criteria:**
  - Deactivating or revoking the last ADMIN of a facility is refused, including under concurrent requests.
  - An ADMIN cannot grant access at a facility where they are only VIEWER.
  - Every grant and revoke is written to `ops.activity_log`.
- **Depends on:** M3-06
- **Labels:** `type:feature`, `security`, `tenant-isolation`
- **Milestone:** M3 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M3-08 Access-control test matrix
- **Description:** Build the test matrix from access-control §11: each role, each facility scope and each endpoint group.
- **Acceptance criteria:**
  - Every cell of the matrix has a passing test.
  - The test suite runs in CI (M1-14).
  - A failing permission change breaks at least one test.
- **Depends on:** M3-07
- **Labels:** `type:test`, `security`
- **Milestone:** M3 · **Component:** Testing · **Priority:** P0 · **Agent:** qa

### M3-09 Tenant-isolation suite at API and SQL level
- **Description:** Seed two tenants. Prove at API level and at SQL level that one tenant cannot read or write another tenant's data, including through a direct database connection with the runtime role.
- **Acceptance criteria:**
  - Every tenant-scoped endpoint is tested with a token from the other tenant. All requests are refused or return no data.
  - The SQL tests run as `app_runtime` and show zero cross-tenant rows.
  - The suite is a required CI check.
- **Depends on:** M3-02, M1-14
- **Labels:** `type:test`, `tenant-isolation`, `security`
- **Milestone:** M3 · **Component:** Testing · **Priority:** P0 · **Agent:** qa

### M3-10 Organisation API: tenants, companies and facilities
- **Description:** Add CRUD for tenants, companies and facilities. Only SUPER_ADMIN creates companies and facilities (access-control §6.3). Facility type, IANA time zone and currency are required.
- **Acceptance criteria:**
  - An ADMIN cannot create a facility (returns 403).
  - Creating a facility without a time zone or currency returns 400.
  - Only FACTORY-type facilities are treated as factories in the response.
- **Depends on:** M3-06
- **Labels:** `type:feature`
- **Milestone:** M3 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M3-11 Frontend authentication, role-aware UI and API mode
- **Description:** Add the login page, an HTTP interceptor that attaches the in-memory access token, token refresh, route guards and the `dataMode` switch with `HttpTenantService`. Hide write actions for VIEWER and add the company switch.
- **Acceptance criteria:**
  - The access token is never stored in `localStorage` or `sessionStorage`.
  - A VIEWER sees no write controls. The API still refuses writes (M3-06).
  - In `api` mode the app signs in and loads the facilities for the user. In `mock` mode the prototype works without the API.
- **Depends on:** M3-04, M1-02
- **Labels:** `type:feature`, `security`
- **Milestone:** M3 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M3-12 Facility and user administration UI
- **Description:** Add screens for facilities (create, edit) for SUPER_ADMIN, and for users and access (grant, revoke, view) for ADMIN within their facilities.
- **Acceptance criteria:**
  - Every action calls the API, and the UI shows the API's refusal messages.
  - An ADMIN sees only their own facilities.
  - The last-ADMIN refusal is shown as a clear message.
- **Depends on:** M3-10, M3-07, M3-11
- **Labels:** `type:feature`
- **Milestone:** M3 · **Component:** Frontend · **Priority:** P1 · **Agent:** frontend

### M3-13 One-time invitation and password-reset links
- **Description:** Implement manually generated, one-time invitation and password-reset links, as ADR-0004 specifies (D-04). An ADMIN or SUPER_ADMIN generates the link and shares it. No email is sent. Tokens are random, stored as hashes, expire (7 days for invitations, 1 hour for resets) and are single use.
- **Acceptance criteria:**
  - A link works once. A second use is refused, including under concurrent requests.
  - An expired link is refused. Creating a new link invalidates earlier unused links for the same person.
  - A reset ends all of the user's existing sessions.
  - An invitation cannot grant access above the creator's own level.
  - Token values never appear in logs or the audit log. Redemption is rate limited.
- **Depends on:** M3-07, M3-04
- **Labels:** `type:feature`, `security`
- **Milestone:** M3 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

---

## M4: Energy data management

### M4-01 Facility structure schema
- **Description:** Create the tables for facility processes, equipment, measurement points and products. They are instances of the catalog templates (M2-11), tenant-scoped with RLS, and can be renamed, added to or archived.
- **Acceptance criteria:**
  - Each instance keeps a reference to the template it came from (domain model).
  - RLS and composite foreign keys apply (M3-02).
  - Archived items stay in the database but are excluded from new entries.
- **Depends on:** M3-01, M2-11
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M4 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M4-02 Facility setup from template API
- **Description:** Add the API that creates a facility's structure from a template, then lets the user rename, add custom items and archive them.
- **Acceptance criteria:**
  - Instantiating the cement template creates the processes Crusher, Raw Mill, Coal Mill, Kiln, Cement Mill and Packing.
  - Renaming and archiving do not change the template.
  - Only ADMIN of the facility can change the structure.
- **Depends on:** M4-01, M2-13
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-03 Facility setup wizard
- **Description:** Add a wizard: choose a template, review the proposed processes, then add equipment and measurement points.
- **Acceptance criteria:**
  - A user can set up the cement demo facility in the UI without calling the API by hand.
  - Cancelling the wizard creates nothing.
  - Each step shows the validation errors from the API.
- **Depends on:** M4-02
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Frontend · **Priority:** P1 · **Agent:** frontend

### M4-04 Measurement point assignments with history
- **Description:** Connect each measurement point to equipment with effective dates. Changing the assignment keeps the history, so past readings stay linked to the equipment they came from.
- **Acceptance criteria:**
  - Overlapping assignments for the same point are refused.
  - A reading on a date returns the assignment valid on that date.
  - Assignment changes are written to `ops.activity_log`.
- **Depends on:** M4-01
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-05 Energy and measurement schema
- **Description:** Create `measurement`, `measurement_revision` and `carrier_property` as in database design §3 and §5. Include `source_type`, `is_illustrative`, quality flags and UTC timestamps.
- **Acceptance criteria:**
  - `ts` is `timestamptz` and stored in UTC.
  - `source_type` and `is_illustrative` are required by constraints.
  - Migrations run on a fresh database and pass the isolation suite.
- **Depends on:** M4-01
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M4 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M4-06 Unit conversion library
- **Description:** Add a deterministic unit conversion module using the catalog units. Conversions are pure functions with no database access.
- **Acceptance criteria:**
  - Test vectors cover kWh↔MJ, kJ↔kWh, and the units used by the cement and textile templates.
  - Converting a value to a unit and back returns the original value within a stated tolerance.
  - Unknown unit pairs are refused with a clear error.
- **Depends on:** M2-11
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-07 MeasurementEntryService
- **Description:** Implement the synchronous entry path from ADR-0001: validate (active point, range, duplicates, future dates, facility time zone), convert units, insert, and publish `MeasurementRecorded`. All in one tenant transaction.
- **Acceptance criteria:**
  - An invalid reading is refused with a field-level error and nothing is written.
  - A reading entered in facility local time is stored in UTC.
  - The event is published only after commit.
- **Depends on:** M4-05, M4-06, M4-04, M1-12, M1-08
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-08 Interval derivation for cumulative meters
- **Description:** Derive interval consumption from cumulative meter readings, including rollover, reset and meter replacement rules. The derived value is stored with `source_type = calculated`.
- **Acceptance criteria:**
  - Unit tests cover normal increase, rollover at the meter maximum, reset to zero and meter replacement.
  - A rollover is never reported as a negative consumption.
  - The derived value updates when the previous reading is corrected (M4-09).
- **Depends on:** M4-07
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-09 Corrections and back-dated entries
- **Description:** Allow corrections and back-dated readings. Every change creates a `measurement_revision` row. The next interval is re-derived.
- **Acceptance criteria:**
  - The history of a reading shows every previous value and who changed it.
  - A back-dated reading re-derives the affected intervals, and only those.
  - Only ADMIN can correct readings.
- **Depends on:** M4-08
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-10 Production quantity entry
- **Description:** Record production quantities per process and product through the same entry path (domain model: production measurements). Units come from the catalog.
- **Acceptance criteria:**
  - Production values are stored with their process, product, unit and `source_type = manual`.
  - Production entry follows the same validation rules as energy entry.
  - The unit is never assumed. A missing unit is refused.
- **Depends on:** M4-07
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-11 Energy conversion and site boundary
- **Description:** Convert metered quantities to energy using the carrier properties (NCV). Internal carriers such as steam are excluded from site totals (roadmap, Stage 3).
- **Acceptance criteria:**
  - Site totals exclude internal carriers and include purchased carriers.
  - Each figure shows which carriers it includes.
  - Unit tests cover a purchased carrier, an internal carrier and a missing NCV.
- **Depends on:** M4-05, M4-06
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-12 Measurement and production API
- **Description:** Add `POST` and `GET` endpoints for measurements and production, with DTO validation, pagination and the error envelope from M1-06.
- **Acceptance criteria:**
  - Endpoints are documented in OpenAPI, and the drift check passes (M1-14).
  - A VIEWER can read but cannot post (M3-06).
  - Cross-tenant requests return 404, not the record.
- **Depends on:** M4-07, M4-10
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M4-13 Manual entry and correction UI
- **Description:** Build the entry screen: choose facility, then process or equipment, then measurement point, then enter a value and a local date and time. Show the last value and the expected range. Include the correction and revision history view.
- **Acceptance criteria:**
  - An ADMIN can record a day's readings for a demo facility in a few minutes (roadmap exit criterion).
  - The form shows the API's validation errors next to each field.
  - The revision history shows every change and its author.
- **Depends on:** M4-12, M4-09, M4-04
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M4-14 Carrier prices and illustrative flags
- **Description:** Add the API for carrier properties: NCV and prices in ETB. Every price is stored with `is_illustrative` until a real tariff is supplied (D-12).
- **Acceptance criteria:**
  - A price without an explicit `is_illustrative` value is refused.
  - Prices are per tenant and facility, and the currency is ETB from configuration.
  - Changing a price does not rewrite past costs.
- **Depends on:** M4-05, M2-12
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

### M4-15 Energy consumption page on API data
- **Description:** Render the Energy consumption page from the API: the catalogue of carriers, metered and not-metered status, and illustrative costs in ETB.
- **Acceptance criteria:**
  - Every cost figure is labelled illustrative when its price is.
  - Metered and not-metered status comes from the measurement points.
  - The page uses the configured currency and time zone.
- **Depends on:** M4-11, M4-14, M2-12
- **Labels:** `type:feature`
- **Milestone:** M4 · **Component:** Frontend · **Priority:** P1 · **Agent:** frontend

### M4-16 Reference calculation check
- **Description:** Compare totals, derived consumption and conversions with the reference spreadsheet, using the same input readings (D-13). Blocked until Abebe or the customer provides the reference spreadsheet. Until then, use clearly labelled synthetic test data and do not claim that KPI accuracy is validated.
- **Acceptance criteria:**
  - Every checked total matches the spreadsheet within the agreed tolerance.
  - The check is an automated test with the spreadsheet's inputs as fixtures. Fixtures are fictional or anonymised.
  - Mismatches are reported with the cell they differ from.
- **Depends on:** M4-11, M4-08, D-13 input
- **Labels:** `type:test`, `needs-input`
- **Milestone:** M4 · **Component:** Testing · **Priority:** P0 · **Agent:** qa

---

## M5: Dashboard & process monitoring

### M5-01 Series endpoint for measurements
- **Description:** Add a series endpoint with day, week and month grains. Periods are evaluated in the facility's time zone with `date_trunc` (database design §5).
- **Acceptance criteria:**
  - A month in Africa/Addis_Ababa starts at 21:00 UTC on the last day of the previous month.
  - Tests also cover a facility in a time zone with daylight saving time, and a non-whole-hour offset.
  - The endpoint returns the provenance of every bucket.
- **Depends on:** M4-12
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M5 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M5-02 Facility structure endpoint
- **Description:** Add `GET /facilities/{id}/structure`, which returns the process tree and the latest values. It replaces the static industry profile in the web app (roadmap, Stage 2).
- **Acceptance criteria:**
  - The response matches the `FacilityStructure` contract (M2-02).
  - Archived processes are excluded.
  - A user without access to the facility gets 404.
- **Depends on:** M4-02, M2-02
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M5 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M5-03 Overview dashboard on API data
- **Description:** Render the overview dashboard from the API: KPI cards from the definitions (M2-06), with the series from M5-01 and the structure from M5-02.
- **Acceptance criteria:**
  - The dashboard works for the cement demo and the textile demo without code changes.
  - Empty and error states are shown.
  - The figures match the series endpoint.
- **Depends on:** M5-01, M5-02, M2-06
- **Labels:** `type:feature`
- **Milestone:** M5 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M5-04 Process monitoring page on API data
- **Description:** Render the process monitoring page from the structure endpoint and the series endpoint.
- **Acceptance criteria:**
  - Each process shows its energy and production for the selected period.
  - The process order comes from the configuration.
  - Processes with no data show "no data", not zero.
- **Depends on:** M5-01, M5-02, M2-07
- **Labels:** `type:feature`
- **Milestone:** M5 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M5-05 Production analytics page on API data
- **Description:** Render the production page from the production series and the structure.
- **Acceptance criteria:**
  - Production figures use the unit stored with each value, never a default.
  - Charts show the configured products only.
- **Depends on:** M4-10, M5-01
- **Labels:** `type:feature`
- **Milestone:** M5 · **Component:** Frontend · **Priority:** P1 · **Agent:** frontend

### M5-06 Provenance labels on every value
- **Description:** Show the source of every value as a label: measured, manual, calculated, estimated, simulated or illustrative (architecture principle P6).
- **Acceptance criteria:**
  - A value with no provenance cannot be displayed. The component shows an error label instead.
  - Simulated and estimated values are labelled wherever they appear, including charts and tooltips.
  - A test covers each label.
- **Depends on:** M4-05, M5-03
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M5 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M5-07 Factory TV display with a display account
- **Description:** Add the factory TV display: a read-only page that auto-refreshes, opened with a dedicated VIEWER display account (ADMIN creates it, access-control §7.2). Create the display account type and its restrictions.
- **Acceptance criteria:**
  - A display account can read the display page and nothing else. Writes return 403.
  - The display page refreshes on a fixed interval, and shows the time of the last update in the facility's time zone.
  - The display account cannot sign in to the rest of the application.
- **Depends on:** M3-06, M5-03
- **Labels:** `type:feature`, `security`
- **Milestone:** M5 · **Component:** Frontend · **Priority:** P1 · **Agent:** frontend

### M5-08 Dashboard latency check on seeded data
- **Description:** Measure the overview endpoint on one year of seeded data, against the latency budget (D-11).
- **Acceptance criteria:**
  - The measurement is reported with the data volume, hardware and the exact command.
  - The result is compared against the agreed budget. A miss opens a follow-up issue for materialisation (architecture triggers), not a silent change.
- **Depends on:** M5-03. Uses the proposed latency budget until D-11 is confirmed
- **Labels:** `type:test`
- **Milestone:** M5 · **Component:** Testing · **Priority:** P1 · **Agent:** qa

---

## M6: Analytics & reporting

### M6-01 KPI formula validator
- **Description:** Implement the schema check, validator and interpreter for the KPI formula format in architecture-overview §6.2 (AD-18). The format is already decided, so no new formula language is designed. Only the closed node set from domain-model §6.1 is accepted.
- **Acceptance criteria:**
  - Unknown keys, unknown node types, unknown metric codes and unknown filter values are rejected at save time with field-level errors.
  - Units are checked against the declared unit, and a mismatch is rejected at save time.
  - Depth (6) and node (50) limits are enforced. Each change creates a new formula version.
  - Unit tests cover every node type and every rejection rule. No `eval`, `Function` or SQL is built from formula text.
- **Depends on:** M2-11
- **Labels:** `type:feature`, `security`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M6-02 KPI engine
- **Description:** Implement the KPI engine: formula evaluation, scope resolution (facility, process, product), and unit checks, following the ADR from M6-01.
- **Acceptance criteria:**
  - Unit tests cover every node type, including invalid formulas and unit mismatches.
  - A formula with an unknown node is refused when the definition is saved, not at query time.
  - Intensities are ratios of sums, not averages of daily ratios (architecture overview).
- **Depends on:** M6-01, M4-06, M4-11
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M6-03 KPI assignments, targets and benchmarks
- **Description:** Add KPI assignments per facility, effective-dated targets and benchmark ranges.
- **Acceptance criteria:**
  - Overlapping targets for the same KPI and facility are refused.
  - A target applies only from its effective date.
  - Changes are written to `ops.activity_log`.
- **Depends on:** M6-02
- **Labels:** `type:feature`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

### M6-04 KPI values API and reconciliation tests
- **Description:** Add the on-request KPI values endpoint. Include reconciliation tests against the reference spreadsheet values (M4-16). Reconciliation against real reference data waits for D-13. Until then, use labelled synthetic data only. KPIs are computed on request, not stored (ADR-0001).
- **Acceptance criteria:**
  - KPI values match the reference spreadsheet within the agreed tolerance.
  - Intensities are computed as ratios of sums.
  - Each value shows its provenance, including whether it contains illustrative prices.
- **Depends on:** M6-02, M5-01, M4-16
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M6-05 KPI series with comparisons
- **Description:** Add the KPI series endpoint, with comparisons to the previous period and to the target.
- **Acceptance criteria:**
  - The series compares with the previous period and with the effective target (M6-03).
  - A period with no target shows "no target", not zero.
  - Each point carries its provenance.
- **Depends on:** M6-04, M6-03
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M6-06 Dashboard layout definitions with tenant override
- **Description:** Define the dashboard layout per industry template as data, with a tenant-level override. The overview, production and process pages use the layout.
- **Acceptance criteria:**
  - Overriding a layout for one tenant does not change another tenant's layout (checked by the isolation suite).
  - The layout is validated against a schema when it is saved.
  - The cement and textile layouts are seeded.
- **Depends on:** M5-03, M2-05
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M6 · **Component:** Frontend · **Priority:** P1 · **Agent:** frontend

### M6-07 Monthly energy report (CSV)
- **Description:** Add an on-demand monthly energy report, downloaded as CSV. Use the Gregorian calendar and the facility's time zone (D-10). The report covers energy consumption, production, energy intensity, comparison with previous periods, a process-level breakdown and energy trends (proposed detail: the selected month against the preceding 12 months, one row per month). Estimated costs appear only when reliable tariff data exists (D-12). PDF is deferred (D-09). Excel is not in the MVP.
- **Acceptance criteria:**
  - The report for a month in Africa/Addis_Ababa includes exactly the readings in that local month.
  - Intensities are ratios of sums, matching the KPI values (M6-04).
  - Each row shows its provenance. Costs are omitted, with a stated reason, when no reliable tariff exists.
  - The download is refused for users without access to the facility (404).
- **Depends on:** M6-04, M6-05, M5-02 (process breakdown uses the facility structure)
- **Labels:** `type:feature`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

### M6-08 Energy audit module
- **Description:** Replace `MockAuditService` with a backend module for energy audits, findings (with KPI evidence), recommendations and actions, and render it in the audits page.
- **Acceptance criteria:**
  - A finding cannot be saved without its KPI evidence reference.
  - Audit data is tenant-scoped and passes the isolation suite.
  - The audits page renders from the API, with no change in the labels for the cement configuration.
- **Depends on:** M6-04, M3-06
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M6 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

---

## M7: Excel and CSV import

### M7-01 Configurable import limits
- **Description:** Implement the approved import limits as configuration values: 5 MB per file and 5,000 data rows (ADR-0001, D-05). The original file is not stored (D-06). There is no user-initiated rollback of a committed import, and a failed import rolls back atomically (D-07).
- **Acceptance criteria:**
  - The limits can be changed in configuration without a code change.
  - The same limits apply to `.xlsx` and `.csv` files.
  - A file exactly at each limit is accepted, and a file one row or one byte over is refused. Tests cover both.
  - The stored-data rules match the ADR-0001 amendment.
- **Depends on:** M1-05
- **Labels:** `type:chore`
- **Milestone:** M7 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M7-02 Spike: verify the tabular parsers and pin their versions
- **Status:** Done 2026-12-17. Results and selection are in [ADR-0007](decisions/ADR-0007-tabular-import-parsers.md). The selection awaits product-owner confirmation.
- **Description:** Measure the candidate parsers on representative fictional files at the limit (5 MB and 5,000 rows) and beyond it. Check licences, run `npm audit` on each candidate's pinned tree, check formula handling and network use, and pin the selected versions. The benchmark is in `tools/import-parser-benchmark`.
- **Acceptance criteria:**
  - Done: each parser was measured at the limit for its format, and at twice the limit. Time and peak memory are recorded in ADR-0007.
  - Done: formula cells return cached results only (test in `formulas.xlsx`). External links: a static source check found no network calls. A runtime test with a crafted external-link workbook is still open (M7-10).
  - Done: an `.xlsx` whose unpacked size exceeds a bound is refused before parsing. The guard itself is built in M7-04.
  - Done: CSV is UTF-8 only, with a byte-order mark allowed. The record and column bounds are built in M7-04.
  - Done: versions are pinned exactly (`read-excel-file` 9.3.29, `csv-parse` 7.0.3). Licences and `npm audit` are recorded in ADR-0007 (0 advisories on the selected tree).
  - Found: all parsers return date cells as wall-clock values in UTC, except SheetJS, which converts through the local time zone. The adapter must apply the facility time zone itself (M7-04, M7-10).
- **Depends on:** M7-01
- **Labels:** `type:spike`, `security`, `adr`
- **Milestone:** M7 · **Component:** Security · **Priority:** P0 · **Agent:** backend

### M7-03 Staging schema for import batches
- **Description:** Create `import_mapping_template`, `import_batch` and `import_row` tables, as database-design §3 specifies. Batch status is `uploaded`, `validated`, `committed`, `failed` or `discarded`. The batch stores the file format (`xlsx` or `csv`). A batch stores the SHA-256 checksum, file name, size, uploader, UTC timestamps, parser and mapping versions, row counts and the failure reason. Each parsed row stores its status and error reasons. The original file is not stored (D-06).
- **Acceptance criteria:**
  - A batch cannot move from `committed` back to any other status (constraint or trigger).
  - The checksum is unique per facility among committed batches, so the same file cannot be committed twice. A failed or discarded attempt does not block a retry.
  - Tenant isolation applies to both tables.
- **Depends on:** M4-05, M3-02
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M7 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M7-04 Upload endpoint
- **Description:** Add `POST /facilities/{id}/imports`. Accept one `.xlsx` or `.csv` file. Detect the format from the file content, not only the extension. Check the size and the structure, then parse in the request using the facility's mapping template (M7-05), as ADR-0001, ADR-0007 and architecture-overview §8.1 specify. Only ADMIN of the facility can upload.
- **Acceptance criteria:**
  - A file over the size limit is refused before parsing.
  - A file whose content does not match its extension (for example, an `.xlsx` renamed `.csv`), or whose structure is wrong, is refused with a clear message.
  - A `.csv` file that is not UTF-8 is refused with a clear message.
  - Formulas and external links are not evaluated (M7-02).
  - The row limit and the unpacked-size bound are checked before the full sheet is parsed, because parsers load the whole sheet into memory (ADR-0007).
- **Depends on:** M7-02, M7-03, M3-05
- **Labels:** `type:feature`, `security`
- **Milestone:** M7 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M7-05 Configurable import mapping templates
- **Description:** Implement import mapping templates per facility, as architecture-overview §8.1 specifies: file format (`.xlsx` or `.csv`), sheet (`.xlsx` only), delimiter (`.csv` only), header row and first data row, layout (wide: one row per timestamp; long: one row per reading), column-to-point and unit targets, date and time formats and decimal separator. Industry templates may provide a default. Templates are versioned and validated when saved. No fixed spreadsheet layout is assumed.
- **Acceptance criteria:**
  - A mapping that refers to an archived point is refused.
  - A mapping cannot target another facility's points.
  - Two columns cannot write the same point at the same timestamp. Each batch records the mapping template version it used.
  - The saved mapping is shown with its last use.
  - A `.xlsx` template names a sheet and refuses a delimiter. A `.csv` template names a delimiter and refuses a sheet.
  - The same mapping gives the same targets, layouts and formats for `.xlsx` and `.csv`.
- **Depends on:** M7-04, M4-04
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M7 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M7-06 Validation and preview
- **Description:** Validate every row with the same rules as manual entry (M4-07), then return counts, row errors and a preview. Parsed rows are stored as `validated` or `rejected`. Nothing is written to `measurement` yet.
- **Acceptance criteria:**
  - The row errors include the spreadsheet row number and the reason.
  - The preview returns at most the first 50 rows.
  - No `measurement` row is created by the preview.
  - Paired fixtures (the same data as `.xlsx` and as `.csv`) give identical validation results, errors and preview.
- **Depends on:** M7-05, M4-07
- **Labels:** `type:feature`, `type:test`
- **Milestone:** M7 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M7-07 Confirm endpoint
- **Description:** Add `POST /imports/{id}/confirm`. It writes the valid rows through `MeasurementEntryService` in one transaction and sets the batch to `committed`. A committed batch cannot be confirmed again.
- **Acceptance criteria:**
  - A failure at any point in confirm rolls back the whole batch atomically. No measurement is written, and the batch is marked `failed` with the reason (D-07).
  - A committed batch cannot be rolled back by a user. A wrong value is corrected through the correction path (M4-09).
  - Confirming twice returns a clear refusal and creates no duplicate rows.
  - The batch records who confirmed it and when (UTC).
  - Confirm behaves identically for `.xlsx` and `.csv` batches.
- **Depends on:** M7-06
- **Labels:** `type:feature`, `tenant-isolation`
- **Milestone:** M7 · **Component:** Backend · **Priority:** P0 · **Agent:** backend

### M7-08 Upload, preview and confirm UI
- **Description:** Add the import screen: choose a `.xlsx` or `.csv` file, see the preview and row errors, then confirm.
- **Acceptance criteria:**
  - Confirm is disabled while the batch has no valid rows.
  - Row errors are shown next to their spreadsheet row numbers.
  - A VIEWER does not see the import screen.
  - The file picker accepts `.xlsx` and `.csv` and shows the size limit before upload.
- **Depends on:** M7-06, M7-07
- **Labels:** `type:feature`
- **Milestone:** M7 · **Component:** Frontend · **Priority:** P0 · **Agent:** frontend

### M7-09 Error report download
- **Description:** Let the user download the rejected rows as a CSV with the reason for each row.
- **Acceptance criteria:**
  - The CSV contains every rejected row, its spreadsheet row number and the reason.
  - Values that start with `=`, `+`, `-` or `@` are escaped to prevent spreadsheet formula injection.
- **Depends on:** M7-06
- **Labels:** `type:feature`, `security`
- **Milestone:** M7 · **Component:** Backend · **Priority:** P1 · **Agent:** backend

### M7-10 Import fixtures and tests
- **Description:** Build fixtures for valid `.xlsx` and `.csv` files, invalid rows, duplicates, the size and row limits for each format, encoding errors, and Ethiopian local times. Use only fictional data.
- **Acceptance criteria:**
  - Every rule in M7-06 has a failing and a passing fixture.
  - Each valid fixture exists in both formats with identical content, and the tests check both.
  - Tests run with the machine time zone set to a non-UTC zone, and date cells keep their wall-clock value in the facility time zone.
  - A CSV with a trailing newline gives the same rows as one without, with no extra empty row.
  - A workbook with an external link is parsed without any network request.
  - The fixtures contain no real company or personal data.
  - The import tests run in CI.
- **Depends on:** M7-06
- **Labels:** `type:test`
- **Milestone:** M7 · **Component:** Testing · **Priority:** P0 · **Agent:** qa

---

## M8: Deployment & Ethiopian customer pilot

### M8-01 Hosting location and data residency
- **Description:** Investigate the hosting location and data-residency obligations under Ethiopian law and the requirements of the pilot customers (D-01, Q-01). Record the decision in an ADR or in the pilot requirements. This blocks production deployment only, not development or the demo environment. Start from [data-residency-investigation.md](requirements/data-residency-investigation.md): counsel's questions and the customer's questions are listed there.
- **Acceptance criteria:**
  - The decision names the country, provider type and backup location.
  - The data-residency obligations found are listed with their sources.
  - The decision is recorded before any customer data is stored in production.
- **Depends on:** human input (Q-01). Blocks production only
- **Labels:** `type:decision`, `needs-input`
- **Milestone:** M8 · **Component:** Infrastructure · **Priority:** P0 · **Agent:** human

### M8-02 Demo seed with fictional tenants
- **Description:** Write the demo seed for two fictional tenants, the cement demo and the textile demo, through `MeasurementEntryService`. Readings are labelled `estimated` or `simulated`, with illustrative prices (database design §7).
- **Acceptance criteria:**
  - The seed runs through the same validation as manual entry.
  - The seed is idempotent and refuses to run in production.
  - Every value carries its provenance label.
- **Depends on:** M4-07, M2-10, M2-01
- **Labels:** `type:feature`, `security`
- **Milestone:** M8 · **Component:** Database · **Priority:** P0 · **Agent:** backend

### M8-03 Single-VM deployment with TLS and backups
- **Description:** Deploy the Docker Compose stack to a non-production demo host, which can be chosen now. Set up TLS, nightly database backups and a restore test. Production hosting follows M8-01 before any customer data is stored.
- **Acceptance criteria:**
  - The application is reachable over HTTPS with a valid certificate.
  - A backup is restored to a separate database, and the restore is checked against the seeded totals.
  - No secrets are in the repository. Deployment is not run without approval.
- **Depends on:** M1-10, M3-04. M8-01 is required before production use only
- **Labels:** `type:feature`, `security`
- **Milestone:** M8 · **Component:** Infrastructure · **Priority:** P0 · **Agent:** backend

### M8-04 Security review and hardening
- **Description:** Review the pilot deployment: secrets handling, security headers, CORS, login rate limits, dependency audit, logging content and error responses.
- **Acceptance criteria:**
  - Each finding is fixed or accepted in writing by the product owner.
  - `npm audit` results are recorded, with any accepted risks explained.
  - Error responses contain no stack traces or internal details.
- **Depends on:** M8-03, M3-04, M1-05
- **Labels:** `type:test`, `security`
- **Milestone:** M8 · **Component:** Security · **Priority:** P0 · **Agent:** qa

### M8-05 Pilot configuration
- **Description:** Set the pilot values through configuration: English UI, ETB, Africa/Addis_Ababa and the cement and textile demo facilities.
- **Acceptance criteria:**
  - No pilot value is hardcoded in the code. The values live in configuration.
  - Changing the currency or time zone in configuration changes the displayed values, without a code change.
- **Depends on:** M2-12, M3-10
- **Labels:** `type:chore`
- **Milestone:** M8 · **Component:** Infrastructure · **Priority:** P0 · **Agent:** backend

### M8-06 Demo reset script and guided tour
- **Description:** Add a script to reset the demo tenants to their seeded state, and a short guided tour that walks through the cement demo.
- **Acceptance criteria:**
  - The reset returns the demo to the same totals as the seed (M8-02).
  - The reset refuses to run against a non-demo tenant.
  - The tour uses only demo data.
- **Depends on:** M8-02
- **Labels:** `type:feature`
- **Milestone:** M8 · **Component:** Documentation · **Priority:** P1 · **Agent:** frontend

### M8-07 Operator and administrator guide
- **Description:** Write the operator and administrator guide in English: sign in, set up a facility, enter readings, import an `.xlsx` or `.csv` file, read the dashboards and the report.
- **Acceptance criteria:**
  - Each step is tested by someone who did not write it.
  - The guide covers the limits from ADR-0001 and what to do when an import is refused.
  - The guide does not contain real company or personal data.
- **Depends on:** M7-08, M4-13, M5-03
- **Labels:** `type:docs`
- **Milestone:** M8 · **Component:** Documentation · **Priority:** P1 · **Agent:** human

### M8-08 End-to-end pilot acceptance run
- **Description:** Run the pilot acceptance scenario on the deployed stack: set up the demo, enter readings, import a file, check the dashboards, the TV display and the report against the expected figures.
- **Acceptance criteria:**
  - Every scenario step is recorded with its result and the test output.
  - Every figure matches the reference (M4-16, M6-04).
  - Every estimated or simulated value is labelled in the UI.
- **Depends on:** M8-03, M8-02, M7-08, M5-04, M6-07, M5-07
- **Labels:** `type:test`
- **Milestone:** M8 · **Component:** Testing · **Priority:** P0 · **Agent:** qa
