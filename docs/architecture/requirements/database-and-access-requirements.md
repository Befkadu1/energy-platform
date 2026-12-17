# Database Architecture and Access Control Requirements

Status: **mandatory requirements, recorded 2026-12-16; conflicts resolved by ADR-0002.** Follow them when designing or modifying the database, backend, frontend, APIs and authorization logic.

Before implementation:
1. Inspect the existing repository, database schema, ORM, migrations, authentication and authorization implementation.
2. Identify existing models and reuse or migrate them carefully. Do not create duplicate tables or replace working functionality without justification.
3. Present the proposed changes and migration strategy before making destructive changes.
4. Keep the architecture industry-independent and multi-tenant.

## 1. Multi-tenant organisation structure

Use the following hierarchy:

`TENANT → COMPANY → FACILITY → FACTORY_PROCESS → EQUIPMENT`

Definitions:

- `TENANT`: customer account and primary data-isolation boundary.
- `COMPANY`: legal or business organisation belonging to a tenant.
- `FACILITY`: a physical or operational location belonging to a company.
- `FACTORY`: a facility type, not a separate mandatory database entity.
- A facility can be a FACTORY, SERVICE_CENTRE, WAREHOUSE, OFFICE or another type.
- `FACTORY_PROCESS`: an actual operational process at a facility.
- `EQUIPMENT`: a physical machine or asset belonging to a process.

One tenant may own multiple companies. A company may operate multiple facilities. Do not assume that every facility is a factory.

## 2. User access control — mandatory

The platform must support exactly three primary access levels:

### SUPER_ADMIN
- Platform-wide unrestricted access.
- Can access all tenants, companies, facilities and their data.
- Can create, update and deactivate tenants and companies.
- Can manage users, roles and permissions.
- Can manage industry templates and platform configuration.
- Can access all dashboards, reports, measurements and analytics.
- Can perform administrative and security-sensitive operations.
- Can manage platform-level settings.

### ADMIN
- Can manage almost everything within their authorised company and assigned facilities.
- Can create and update facilities, processes and equipment within their permitted scope. *(Overridden by ADR-0002: only SUPER_ADMIN creates facilities.)*
- Can enter, edit and manage energy measurements and production records.
- Can configure operational targets and permitted KPI settings.
- Can view dashboards, reports, alerts and analytics.
- Can manage ordinary users and their facility access, where permitted.
- Cannot access other tenants or companies.
- Cannot promote themselves or another user to SUPER_ADMIN.
- Cannot change platform-wide security settings.
- Cannot manage tenants or global platform configuration.
- Cannot perform restricted platform-level or security-sensitive actions.
- Cannot bypass tenant or facility boundaries.

### VIEWER
- Read-only access to assigned facilities.
- Can view energy consumption dashboards.
- Can view production analytics.
- Can view process monitoring.
- Can view permitted reports, KPIs and alerts.
- Cannot create, edit, delete, import or modify operational records.
- Cannot manage users, facilities, equipment, processes or settings.
- All write operations must be rejected by the backend.

## 3. USER_FACTORY_ACCESS table

This table is mandatory. It must store a user's access level and scope.

Suggested structure:

`USER_FACTORY_ACCESS`
- `id`: UUID primary key.
- `user_id`: foreign key to USER.
- `facility_id`: nullable foreign key to FACILITY.
- `access_level`: SUPER_ADMIN, ADMIN or VIEWER.
- `scope`: PLATFORM or FACILITY.
- `status`: ACTIVE or INACTIVE.
- `created_at`.
- `updated_at`.
- `created_by`: user who granted the access.

Rules:

1. A FACILITY-scoped access record must have a non-null `facility_id`.
2. A PLATFORM-scoped SUPER_ADMIN record must have `facility_id = NULL`.
3. SUPER_ADMIN is valid only with PLATFORM scope.
4. ADMIN and VIEWER must use FACILITY scope.
5. A user can have different roles at different facilities.
6. A user can be ADMIN at one facility and VIEWER at another.
7. Prevent duplicate active access assignments for the same user and facility.
8. Prevent users from granting permissions above their own authority.
9. Only SUPER_ADMIN can grant or revoke SUPER_ADMIN access.
10. Deactivating an access assignment must not delete its historical record.

Use appropriate database constraints, indexes and unique constraints. If using PostgreSQL, consider partial unique indexes for platform-level and facility-level assignments.

A platform super admin does not need an access record for every facility. Their PLATFORM-scoped access record grants global access.

The backend must resolve permissions from authenticated user identity and active access assignments. Never trust a role or tenant ID supplied by the frontend.

## 4. Tenant and facility isolation

Every tenant-owned resource must be associated with the correct tenant, directly or through a validated parent relationship.

Enforce tenant isolation for:
- Companies and facilities.
- Processes and equipment.
- Meters and measurements.
- Production records.
- Products.
- KPI definitions and results where customer-specific.
- Alerts and reports.
- User access assignments.

A user must never access another tenant's data by manipulating an ID in an API request.

Validate that a user's facility assignment belongs to the correct company and tenant.

Use backend authorization guards and service-level scope validation. Consider PostgreSQL Row-Level Security as an additional security layer.

## 5. Industry-independent database

Use one shared PostgreSQL database initially.

Do not create a separate database or schema for every industry.

Support industry-specific requirements through reusable templates and configuration:

- `INDUSTRY`
- `PROCESS_TEMPLATE`
- `EQUIPMENT_TEMPLATE`
- `ATTRIBUTE_DEFINITION`
- `EQUIPMENT_ATTRIBUTE_VALUE`
- `METRIC_DEFINITION`
- `KPI_DEFINITION`

Actual customer operations must use separate instances:

- `FACTORY_PROCESS`
- `EQUIPMENT`
- `METER`
- `ENERGY_MEASUREMENT`
- `MEASUREMENT`
- `PRODUCT`
- `PRODUCTION_RECORD`
- `KPI_RESULT`

Avoid one giant table with hundreds of industry-specific nullable columns. Avoid putting all structured operational data into JSON fields or generic EAV tables.

Use normal relational columns for important domain data, configurable attributes for varying equipment properties, and measurement tables for time-series readings.

## 6. Equipment replacement and history

Never overwrite an existing equipment record when a physical machine is replaced.

Each physical asset must have its own permanent ID.

The `EQUIPMENT` table should support:
- `id`
- `factory_process_id`
- `equipment_template_id`
- `name`
- `asset_number`
- `manufacturer`
- `model`
- `installed_at`
- `retired_at`
- `status`
- `replaced_by_equipment_id`

When equipment is replaced:
1. Retire the old equipment.
2. Preserve all historical measurements and production associations.
3. Create a new equipment record with a new ID.
4. Link the replacement using `replaced_by_equipment_id`, where applicable.
5. Assign new meters if required.

Meter replacement must also preserve meter history and measurement associations.

## 7. Monitoring and analytics

The three main dashboards are views of shared database data, not separate databases.

### Energy consumption
Use:
- `METER`
- `ENERGY_MEASUREMENT`
- `METRIC_DEFINITION`

Support electricity, fuels, gas, steam, water and other relevant resources.

Clearly distinguish cumulative meter readings from interval consumption. Store units and timestamps consistently.

### Production analytics
Use:
- `PRODUCT`
- `PRODUCTION_RECORD`
- `FACTORY_PROCESS`
- `FACILITY`

Support different production units and service outputs, including tonnes, kilograms, litres, units and jobs.

### Process monitoring
Use:
- `EQUIPMENT`
- `METRIC_DEFINITION`
- `MEASUREMENT`

Support operational measurements such as temperature, pressure, speed, runtime, flow and equipment status.

Do not assume all industries measure the same operational variables.

### KPI calculations
Use:
- `KPI_DEFINITION`
- `KPI_RESULT`

Calculations must be deterministic backend logic with validated formulas and units. Do not require paid external AI or LLM APIs for core calculations.

## 8. Scalability and implementation principles

- Use a modular monolith initially.
- Keep modules separated by business domain.
- Use PostgreSQL with proper foreign keys, constraints and indexes.
- Use tenant-aware queries and authorization.
- Preserve historical measurements and equipment records.
- Support industry template versioning.
- Support KPI definition versioning.
- Do not introduce microservices, Kafka, Kubernetes or unnecessary infrastructure for the MVP.
- Design for future integrations with industrial sensors and external systems.
- Do not make production functionality dependent on paid AI APIs.

## 9. Required implementation and review

Before declaring this work complete:

1. Show the proposed ERD and explain the relationships.
2. Show the final `USER_FACTORY_ACCESS` schema, including the PLATFORM and FACILITY scope rules.
3. Explain how SUPER_ADMIN, ADMIN and VIEWER permissions are enforced in the backend.
4. Demonstrate tenant and facility isolation.
5. Provide migration files and appropriate database indexes and constraints.
6. Add tests for all three access levels.
7. Test that VIEWER cannot perform write operations even when calling the API directly.
8. Test that ADMIN cannot access another tenant or perform SUPER_ADMIN operations.
9. Test that SUPER_ADMIN can access platform-wide resources.
10. Test users with different roles at different facilities.
11. Validate the industry-independent model using automotive services, leather manufacturing and food processing examples.

Do not silently weaken these requirements. If an existing implementation conflicts with them, explain the conflict and propose a migration path before changing it.

---

## Conflicts with the existing architecture docs (resolved by ADR-0002, approved 2026-12-16)

The approved decisions are recorded in [ADR-0002](../decisions/ADR-0002-access-levels-and-organisation-model.md). The architecture docs have been updated to match them. The table below is kept as the record of what was decided.

| Topic | Existing docs | These requirements | Resolution (ADR-0002) |
|---|---|---|---|
| Roles | `COMPANY_ADMIN`, `DISPLAY_VIEWER`, `ENERGY_AUDITOR`; "no `SUPER_ADMIN`" | `SUPER_ADMIN`, `ADMIN`, `VIEWER` | Adopt the new three levels as the primary access model. Keep `ENERGY_AUDITOR` and the display device as a documented extension (an auditor is a scoped VIEWER-level role with audit write rights, or a separate scoped role). Requirement 2 says exactly three levels, so a fourth role needs an explicit decision. |
| Hierarchy | `company → factory` (factory is a separate concept) | `TENANT → COMPANY → FACILITY → FACTORY_PROCESS → EQUIPMENT` | Rename `factory` to `facility` with a `facility_type` column (FACTORY, SERVICE_CENTRE, WAREHOUSE, OFFICE, OTHER). Add `factory_process` between facility and equipment. |
| Platform admin | "Platform team via operational tooling; not an application role" | SUPER_ADMIN can manage tenants, users and platform settings in the app | Either make SUPER_ADMIN an application role with PLATFORM scope, or keep platform tooling outside the app. Requirement 9 is explicit, so the app role is the default. |
| Access table | `iam.membership` (one row per user and company, with `all_factories` flag) | `USER_FACTORY_ACCESS` (one row per user and facility, or PLATFORM) | Replace the membership design with `USER_FACTORY_ACCESS` and the scope rules in §3. |
| Process and equipment | `plant` schema, `EQUIPMENT` with templates; no `replaced_by_equipment_id` yet | Replacement history, asset numbers and status | Extend the equipment table as listed in §6. |

Status of the prototype: it has no authentication and no database, so there is no data to migrate. The mapping from the old roles is in [access-control §9.1](../access-control.md#91-migration-status).
