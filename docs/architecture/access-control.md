# Access control and organisation model

| | |
|---|---|
| **Status** | Accepted for MVP ([ADR-0002](decisions/ADR-0002-access-levels-and-organisation-model.md)) |
| **Date** | 2026-12-16 |
| **Related** | [Architecture overview](architecture-overview.md) · [Domain model](domain-model.md) · [Database design](database-design.md) · [Implementation roadmap](implementation-roadmap.md) · [Requirements](requirements/database-and-access-requirements.md) |

## 1. Summary

The platform has **exactly three primary access levels**. They are the only roles in the system.

| Level | Scope | In one sentence |
|---|---|---|
| `SUPER_ADMIN` | Platform (all tenants, companies and facilities) | Runs the platform: tenants, companies, facilities, users, industry templates and platform settings. |
| `ADMIN` | Assigned facilities only | Runs the operational data of the facilities they are assigned to: updates and deactivates facilities, processes, equipment, measurements, production, targets and users at those facilities. |
| `VIEWER` | Assigned facilities only | Reads dashboards, analytics, process monitoring, reports, KPIs and alerts. Can never change anything. |

Specialised responsibilities such as **energy auditing** or **factory TV displays** are **not** levels. They are extensions built on `VIEWER` (see §7). Only one primary role system exists.

## 2. Organisation hierarchy

```text
TENANT → COMPANY → FACILITY → FACTORY_PROCESS → EQUIPMENT
```

| Entity | Meaning |
|---|---|
| `TENANT` | Customer account and the primary data-isolation boundary. |
| `COMPANY` | Legal or business organisation of a tenant. A tenant may own several companies. |
| `FACILITY` | Any physical or operational location of a company. A company may have many facilities. |
| `FACTORY_PROCESS` | An operational process at a facility. |
| `EQUIPMENT` | A physical asset belonging to a process. Its identity is permanent (see [database-design](database-design.md)). |

`facility.facility_type` is one of `FACTORY`, `SERVICE_CENTRE`, `WAREHOUSE`, `OFFICE`, `OTHER`.

**Only facilities of type `FACTORY` are treated as factories** in factory-specific UI and business logic (for example the production analytics for a cement kiln). Other types use the generic facility views. Do not assume that every facility is a factory.

Access is granted **per facility**, so the hierarchy determines the tenant and company of every access check: `facility → company → tenant`.

## 3. Access assignment: `iam.user_facility_access`

Every grant of access is a row in this table. A user has **no rights without a row**. The table replaces the earlier `membership` design. It is named `USER_FACILITY_ACCESS` because the access unit is the facility.

### 3.1 Schema

```sql
CREATE TABLE iam.user_facility_access (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES iam.app_user (id),
  facility_id     uuid REFERENCES org.facility (id),            -- NULL only for PLATFORM scope
  access_level    text NOT NULL CHECK (access_level IN ('SUPER_ADMIN','ADMIN','VIEWER')),
  scope           text NOT NULL CHECK (scope IN ('PLATFORM','FACILITY')),
  status          text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid NOT NULL REFERENCES iam.app_user (id),
  deactivated_at  timestamptz,                                  -- added: history of revocations
  deactivated_by  uuid REFERENCES iam.app_user (id),           -- added: history of revocations

  -- Rules 1–4: scope and level must match
  CONSTRAINT scope_matches_level CHECK (
       (scope = 'PLATFORM' AND access_level = 'SUPER_ADMIN' AND facility_id IS NULL)
    OR (scope = 'FACILITY' AND access_level IN ('ADMIN','VIEWER') AND facility_id IS NOT NULL)
  ),
  -- Rule 10: an inactive row keeps its history; an active row has no deactivation data
  CONSTRAINT deactivation_consistent CHECK ((status = 'ACTIVE') = (deactivated_at IS NULL)),
  -- Nobody can grant access to themselves (no self-promotion)
  CONSTRAINT no_self_grant CHECK (created_by <> user_id)
);

-- Rule 7: one active grant per user and facility
CREATE UNIQUE INDEX uq_active_facility_grant
  ON iam.user_facility_access (user_id, facility_id)
  WHERE scope = 'FACILITY' AND status = 'ACTIVE';

-- One active platform-wide grant per user
CREATE UNIQUE INDEX uq_active_platform_grant
  ON iam.user_facility_access (user_id)
  WHERE scope = 'PLATFORM' AND status = 'ACTIVE';

-- Per-request lookups
CREATE INDEX ix_access_user_active     ON iam.user_facility_access (user_id)     WHERE status = 'ACTIVE';
CREATE INDEX ix_access_facility_active ON iam.user_facility_access (facility_id) WHERE status = 'ACTIVE';

-- Rule 10: history is never deleted by the application
REVOKE DELETE ON iam.user_facility_access FROM app_runtime;
```

`deactivated_at` and `deactivated_by` are additions to the suggested structure. They record who revoked access and when, without deleting the row.

### 3.2 Scope rules

| Rule | Where it is enforced |
|---|---|
| 1. FACILITY scope needs a `facility_id` | DB `scope_matches_level` |
| 2. PLATFORM SUPER_ADMIN has `facility_id = NULL` | DB `scope_matches_level` |
| 3. SUPER_ADMIN is valid only with PLATFORM scope | DB `scope_matches_level` |
| 4. ADMIN and VIEWER use FACILITY scope | DB `scope_matches_level` |
| 5. Different levels at different facilities | Table design (one row per user and facility) |
| 6. ADMIN at one facility, VIEWER at another | Table design; tested in §11 |
| 7. No duplicate active assignment | DB partial unique index `uq_active_facility_grant` (and `uq_active_platform_grant`) |
| 8. No granting above own authority | Service: grantor's level at that facility (or platform) must be at least the level granted (§6) |
| 9. Only SUPER_ADMIN grants or revokes SUPER_ADMIN | Service check, plus a test. A DB trigger is an option if a second write path appears. |
| 10. Deactivation keeps history | Status change only; `REVOKE DELETE` from the runtime role |

A PLATFORM-scoped SUPER_ADMIN needs **no** row per facility. The single active PLATFORM row grants access to everything.

### 3.3 Partial unique indexes

PostgreSQL partial unique indexes enforce "one active assignment" while keeping inactive history rows. A user may be revoked and re-granted at the same facility: the old row stays `INACTIVE`, and a new `ACTIVE` row is inserted.

## 4. Permissions per level

Legend: ✅ allowed · 👁 read-only · ❌ denied. "Assigned" means within the user's active facility rows. Platform rows (SUPER_ADMIN) apply everywhere.

| Capability | Permission | SUPER_ADMIN | ADMIN | VIEWER |
|---|---|:---:|:---:|:---:|
| **Scope** | (access row) | All tenants and facilities | Assigned facilities | Assigned facilities |
| Create, update, deactivate tenants | `tenant:manage` | ✅ | ❌ | ❌ |
| Create, update, deactivate companies | `company:manage` | ✅ | ❌ | ❌ |
| View companies | `company:read` | ✅ | 👁 companies of assigned facilities | 👁 same |
| Create a facility | `facility:create` | ✅ any company | ❌ | ❌ |
| Update or deactivate a facility | `facility:manage` | ✅ | ✅ assigned | ❌ |
| View facilities | `facility:read` | ✅ | ✅ assigned | 👁 assigned |
| Create, edit, retire processes and equipment | `plant:manage` | ✅ | ✅ assigned | ❌ |
| View processes, equipment, measurement points | `plant:read` | ✅ | ✅ assigned | 👁 assigned |
| Enter and correct energy measurements | `measurement:write` | ✅ | ✅ assigned | ❌ |
| View measurements and monitoring data | `measurement:read` | ✅ | ✅ assigned | 👁 assigned |
| Enter and edit production records, products, plans | `production:write` | ✅ | ✅ assigned | ❌ |
| View production data | `production:read` | ✅ | ✅ assigned | 👁 assigned |
| Set KPI targets and permitted KPI settings | `kpi:manage` | ✅ | ✅ assigned | ❌ |
| View dashboards, KPIs, process monitoring | `dashboard:read` | ✅ | ✅ assigned | ✅ assigned |
| View reports, analytics and alerts | `report:read` | ✅ | ✅ assigned | ✅ assigned |
| Export data | `report:export` | ✅ | ✅ assigned | ❌ *(default; see §9)* |
| Create or change users at assigned facilities | `user:manage` | ✅ | ✅ VIEWER and ADMIN rows, own facilities only | ❌ |
| Grant or revoke SUPER_ADMIN | `platform:admin` | ✅ | ❌ | ❌ |
| Platform and security settings | `platform:manage` | ✅ | ❌ | ❌ |
| Industry templates and global catalogue | `template:manage` | ✅ | ❌ | ❌ |
| Read industry templates and catalogue | `template:read` | ✅ | ✅ | ✅ |
| View the activity log | `audit-log:read` | ✅ all | ✅ own facilities | ❌ |

The matrix is a *default*. Permissions are defined centrally in code (§8), so the mapping can change without changing the enforcement logic.

## 5. Enforcement in the backend

The frontend hides controls for convenience only. **The backend is the only authority.** The frontend's role, tenant ID and facility ID are never trusted.

```mermaid
flowchart LR
    REQ["HTTP request"] --> A["1 · AuthGuard<br/>verify token → user_id"]
    A --> C["2 · AccessContextResolver<br/>load ACTIVE iam.user_facility_access rows<br/>→ platform flag, facility → level map"]
    C --> P["3 · PermissionGuard<br/>@RequirePermission(…) · default deny"]
    P --> R["4 · Resource resolution<br/>target facility from the database,<br/>not from the request body"]
    R --> S["5 · Application service<br/>grant-ceiling and ownership rules"]
    S --> DB["6 · PostgreSQL RLS<br/>facility scope · READ ONLY for VIEWER"]
    A -- "invalid / expired" --> X401["401"]
    P -- "permission missing" --> X403["403"]
    R -- "facility not in scope" --> X404["404 (existence not revealed)"]
```

1. **Identity from the token only.** The access token carries the user ID. No tenant ID or role is read from the request.
2. **Access resolved per request.** `AccessContextResolver` loads the user's ACTIVE rows: one platform flag, or a map of `facility_id → access_level`. A short cache is invalidated when any grant changes, so **revocation takes effect on the next request**.
3. **Default deny.** Every route needs `@RequirePermission(...)` or an explicit `@Public()`. A CI test fails on any unannotated route.
4. **The target facility comes from the database.** For `/processes/{id}`, the backend loads the process and reads its `facility_id`. For a create request that names a facility, the backend checks the facility exists and that the user has the required level **at that facility**. A `tenant_id` in the body is rejected or ignored.
5. **Level checked at the resource's facility.** A VIEWER on facility A and an ADMIN on facility B have different permissions in each. The permission is checked against the level at the resource's facility, not against a global role.
6. **Out of scope returns 404,** not 403. IDs of data the user cannot see are not confirmed to exist.
7. **Database backstop (RLS).** The transaction sets per-request settings from the resolved context:

```sql
-- Helper functions (read the per-transaction settings set by the backend)
CREATE FUNCTION iam.app_is_platform_admin() RETURNS boolean
  LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('app.is_platform_admin', true), 'false') = 'true' $$;
CREATE FUNCTION iam.app_read_facility_ids() RETURNS uuid[]     -- ADMIN + VIEWER facilities
  LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('app.read_facility_ids', true), '')::uuid[], '{}') $$;
CREATE FUNCTION iam.app_write_facility_ids() RETURNS uuid[]    -- ADMIN facilities only
  LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('app.write_facility_ids', true), '')::uuid[], '{}') $$;

-- Facility-owned tables (plant.process, plant.measurement_point, ...). These tables use ONLY the
-- facility policies below, not a tenant policy: a facility belongs to exactly one tenant (composite FK),
-- and the facility sets come from validated access rows, so facility scope implies tenant scope.
-- Permissive policies are OR-ed, so a tenant policy on the same table would widen access.
ALTER TABLE plant.process ENABLE ROW LEVEL SECURITY;
ALTER TABLE plant.process FORCE ROW LEVEL SECURITY;

-- Reads: platform admin, or any facility the user can read (ADMIN or VIEWER)
CREATE POLICY facility_read ON plant.process FOR SELECT
  USING (iam.app_is_platform_admin() OR facility_id = ANY (iam.app_read_facility_ids()));

-- Writes: platform admin, or an ADMIN facility only. The write set is a subset of the read set,
-- so the combined SELECT result of these two policies is the read set above.
CREATE POLICY facility_write ON plant.process FOR ALL
  USING      (iam.app_is_platform_admin() OR facility_id = ANY (iam.app_write_facility_ids()))
  WITH CHECK (iam.app_is_platform_admin() OR facility_id = ANY (iam.app_write_facility_ids()));
```

   Because `write_facility_ids` contains only ADMIN facilities, a VIEWER's write affects **zero rows** even if application code forgets the permission check. VIEWER requests also run in `SET TRANSACTION READ ONLY`, so the database rejects the write outright.

8. **Tests.** The access-control suite runs each endpoint as every level, plus an unassigned user and a user of another tenant, and asserts the matrix in §4 (§9).

### Sensitive operations (always logged to `ops.activity_log`)

All grants and revocations of access, every change to a SUPER_ADMIN grant, tenant and company changes, facility creation and deactivation, measurement corrections, KPI target changes, template publication, and any use of the platform tooling role (`app_platform`).

## 6. Grant rules

### 6.1 Who may grant what

| Grantor | May grant |
|---|---|
| SUPER_ADMIN | Any level, any scope. Only SUPER_ADMIN can grant SUPER_ADMIN. |
| ADMIN | `ADMIN` or `VIEWER` at facilities where the grantor is an ADMIN. Never SUPER_ADMIN, and never at a facility where the grantor is only VIEWER. |
| VIEWER | Nothing. |

### 6.2 Common rules

- **No self-grant or self-promotion.** The database rejects `created_by = user_id`. Nobody changes their own access row.
- **Last SUPER_ADMIN is protected.** The last ACTIVE PLATFORM row cannot be deactivated. *(Default: yes; see §9.2, decision 6.)*
- **Revocation is a status change.** The row becomes `INACTIVE` with `deactivated_at` and `deactivated_by`. Nothing is deleted.
- **Every grant and revocation is logged** with the grantor, the target, the level and the facility.

### 6.3 Creating facilities

Only SUPER_ADMIN creates companies and facilities, in any tenant. An ADMIN cannot create a facility.

1. SUPER_ADMIN creates the facility. No user gains access automatically.
2. SUPER_ADMIN grants the first `ADMIN` row for the facility. An ADMIN can grant `ADMIN` or `VIEWER` only at facilities where they are already ADMIN (§6.1), so the first ADMIN of a new facility must come from SUPER_ADMIN.
3. After that, the facility's ADMINs manage its users and access within the rules in §6.1.

### 6.4 Deactivating ADMIN access (last-ADMIN protection)

**Rules (decided 2026-12-17):**

1. An ADMIN can deactivate another ADMIN at a facility where the actor is ADMIN. SUPER_ADMIN can do the same at any facility.
2. Every facility must always have **at least one ACTIVE ADMIN**. The last one cannot be deactivated, by anyone, including SUPER_ADMIN.
3. An ADMIN who is the last ACTIVE ADMIN of a facility cannot deactivate themselves.
4. To step down as the last ADMIN, another ADMIN must be granted first. The grant and the deactivation can run in one transaction ("swap").
5. SUPER_ADMIN resolves a facility with no ACTIVE ADMIN by granting a new ADMIN. That grant is allowed even when no ADMIN exists.

*Interpretation:* self-deactivation is allowed when at least one other ACTIVE ADMIN remains. Rule 4 implies this, since leaving is possible once a replacement exists.

**Why the database must enforce it.** Two ADMINs deactivating each other at the same moment would each see the other as active, and both commits would leave the facility with no ADMIN. A frontend check cannot prevent this. The backend therefore takes a row lock on the facility before it reads the ADMIN count, so all access changes for one facility run one at a time.

**Transaction (backend service; READ COMMITTED, the PostgreSQL default):**

```sql
BEGIN;
SET LOCAL app.user_id = :actor;                 -- for the activity log

-- 1. Serialise every access change on this facility. Concurrent changes wait here.
SELECT id FROM org.facility WHERE id = :facility_id FOR UPDATE;

-- 2. Authorise AFTER the lock, so the decision uses the state it commits against:
--    actor is a PLATFORM SUPER_ADMIN, or an ACTIVE ADMIN of this facility.
--    The target row must be an ACTIVE row of this facility.

-- 3. Last-ADMIN invariant. Each statement sees data committed before it, so the count
--    taken after the lock includes any concurrent change that committed first.
SELECT count(*) FROM iam.user_facility_access
 WHERE facility_id = :facility_id AND access_level = 'ADMIN'
   AND status = 'ACTIVE' AND id <> :target_access_id;
-- If the count is 0: ROLLBACK and return 409 LAST_ADMIN.

-- 4. Deactivate (history is kept; the row is never deleted)
UPDATE iam.user_facility_access
   SET status = 'INACTIVE', deactivated_at = now(), deactivated_by = :actor, updated_at = now()
 WHERE id = :target_access_id;

-- 5. Audit (same transaction)
-- INSERT INTO ops.activity_log (...) VALUES (...);
COMMIT;
```

**Database backstop.** A deferred constraint trigger checks the invariant at commit. It catches any write path that bypasses the service, such as a manual SQL session. It is a backstop only: under concurrency, the lock in step 1 is what serialises the changes.

```sql
CREATE FUNCTION iam.assert_facility_has_active_admin() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
       SELECT 1 FROM iam.user_facility_access
        WHERE facility_id = NEW.facility_id AND access_level = 'ADMIN' AND status = 'ACTIVE')
  THEN
    RAISE EXCEPTION 'facility % would have no active ADMIN', NEW.facility_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER facility_keeps_active_admin
  AFTER UPDATE OF status ON iam.user_facility_access
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (OLD.status = 'ACTIVE' AND NEW.status = 'INACTIVE'
        AND OLD.access_level = 'ADMIN' AND NEW.scope = 'FACILITY')
  EXECUTE FUNCTION iam.assert_facility_has_active_admin();
```

**Concurrency test (required).** Two ADMINs, A and B, are the only ACTIVE ADMINs of one facility. A deactivates B and B deactivates A in parallel. Exactly one must succeed, and the other must get 409 `LAST_ADMIN`. After both transactions finish, the facility has one ACTIVE ADMIN.

## 7. Specialised responsibilities (future extensions)

These are **not implemented in the MVP**. They are documented so that the design does not need to change later.

### 7.1 Energy auditor

An auditor is a `VIEWER` assignment on each assigned facility, plus an **`AUDITOR` permission bundle** that adds the audit permissions (`audit:write`, `audit:publish`, `recommendation:verify`). Consequences:

- The auditor keeps VIEWER's read-only access to measurements. The auditor analyses the data and does not change it, which preserves independence.
- Access is limited to the assigned facilities, by the same row mechanism, so an auditor of two companies holds rows at both sets of facilities. A single request still resolves one tenant (§5, item 4).
- Time-limited access (expiry) is **deferred**. There is no auditor role or temporary auditor access in the MVP, so no `valid_until` column is added now. It will be designed together with external auditor access.

### 7.2 Factory TV display

A TV is a read-only use case. It uses one of the following, both with VIEWER permissions only:

- a **dedicated display account** with a VIEWER row on that screen's facility; or
- a **device session** (pairing with a short code, then a revocable token). The token is stored as a hash, has no user credentials, and can be revoked at any time.

A TV must **never** sign in with an ADMIN or SUPER_ADMIN account. The device-pairing mechanism is not built in the MVP.

### 7.3 Other roles

A new primary level would be a new architecture decision, not a new row type, because the MVP has exactly three levels. Any further specialised capability is added as a permission bundle that can be attached to an existing row.

## 8. Central definition in code

```ts
// libs/shared/contracts/src/access-control.ts (sketch)
export const ACCESS_LEVELS = ['SUPER_ADMIN', 'ADMIN', 'VIEWER'] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export type Permission =
  | 'tenant:manage' | 'company:manage' | 'company:read'
  | 'facility:create' | 'facility:manage' | 'facility:read'
  | 'plant:manage' | 'plant:read'
  | 'measurement:read' | 'measurement:write'
  | 'production:read' | 'production:write'
  | 'kpi:manage' | 'dashboard:read' | 'report:read' | 'report:export'
  | 'user:manage' | 'platform:admin' | 'platform:manage'
  | 'template:read' | 'template:manage' | 'audit-log:read';

export const LEVEL_PERMISSIONS: Record<AccessLevel, readonly Permission[]> = {
  SUPER_ADMIN: [/* every permission */],
  ADMIN: [
    'company:read', 'facility:manage', 'facility:read',
    'plant:manage', 'plant:read', 'measurement:read', 'measurement:write',
    'production:read', 'production:write', 'kpi:manage', 'dashboard:read',
    'report:read', 'report:export', 'user:manage', 'template:read', 'audit-log:read',
  ],
  VIEWER: [
    'company:read', 'facility:read', 'plant:read', 'measurement:read',
    'production:read', 'dashboard:read', 'report:read', 'template:read',
  ],
};
```

The API guards and the web app both use this file. Services check permissions, not level names. A new capability is added to the permission list and to the matrix, and the guards need no change.

## 9. Migration and open decisions

### 9.1 Migration status

**There is no database yet.** The prototype has no backend, no migrations and no users (see §10). The migration below is therefore a **mapping for seed data and for any earlier design**, not a live data move. Nothing is destructive. The first migration creates `iam.user_facility_access` directly.

| Previous design | New design | Notes |
|---|---|---|
| `COMPANY_ADMIN`, membership with all factories | `ADMIN` row for each current facility of the company | Creates one row per facility. A facility added later is created by SUPER_ADMIN, who grants its first ADMIN (§6.3). |
| `COMPANY_ADMIN`, membership with a factory list | `ADMIN` row for each listed facility | Same as above, for the listed facilities only. |
| `DISPLAY_VIEWER` | `VIEWER` row on its facility | The TV device identity, if any, is migrated separately under §7.2. |
| `ENERGY_AUDITOR` | `VIEWER` row for each assigned facility | Audit permissions move to the `AUDITOR` bundle (future). Expiry is deferred (decision 3 in §9.2). |
| `membership.valid_from`, `valid_until` | *not mapped* | Deferred with the auditor role (decision 3 in §9.2). Not carried over. |
| `membership.status` (ACTIVE/…) | `status` on each row | Inactive memberships become `INACTIVE` rows, keeping history. |
| `invitation` (pending) | Re-issued under the new levels | Pending invitations for the old roles are cancelled and re-sent. |
| `org.factory` | `org.facility` with `facility_type = 'FACTORY'` | Every existing factory is a FACTORY. Any non-factory site must be identified manually. |
| Platform team creates the first COMPANY_ADMIN | Logged bootstrap creates the first SUPER_ADMIN | See decision 5 in §9.2. |

**Information that cannot be mapped automatically:**

- Whether a `COMPANY_ADMIN` should be ADMIN at every facility, or whether some should be VIEWER. The default is ADMIN, and this must be confirmed by a person.
- Whether any person should be a SUPER_ADMIN. Nothing maps to SUPER_ADMIN automatically.
- Facility types other than FACTORY.

### 9.2 Open decisions

| # | Decision | Status | Outcome |
|---|---|---|---|
| 1 | Can an ADMIN create facilities (§6.3)? | **Decided: no** | Only SUPER_ADMIN creates companies and facilities. |
| 2 | Can an ADMIN grant ADMIN (not just VIEWER)? | **Decided: yes** | ADMIN can grant ADMIN and VIEWER, only at facilities where they are themselves ADMIN. |
| 3 | Add `valid_until` to `user_facility_access`? | **Decided: no, deferred** | No auditor role or temporary auditor access in the MVP. Revisit with external auditor access. |
| 4 | Can VIEWER export data? | Default: no | Export can be granted later through `report:export`. |
| 5 | How is the first SUPER_ADMIN created? | Default: logged seed or CLI with the `app_platform` role, using a system user as `created_by` | Bootstrap has no SUPER_ADMIN to grant the first one. |
| 6 | Protect the last SUPER_ADMIN from deactivation? | Default: yes | Prevents locking the platform out. |
| 7 | Can an ADMIN deactivate another ADMIN at the same facility, and can the last ADMIN of a facility be deactivated? | **Decided 2026-12-17** (see §6.4) | An ADMIN can deactivate another ADMIN at a facility where they are ADMIN. A facility always keeps at least one ACTIVE ADMIN. The last one cannot be deactivated, and the protection is enforced in the database transaction, not only in the UI. |

## 10. Relation to the prototype

The current prototype has no authentication. Everyone effectively has full access. When authentication arrives (Stage 1), the web app reads the user's levels and facilities, hides controls accordingly, and the backend enforces everything. The `#/tv` route is the future VIEWER display experience (§7.2). Prototype labels still say "factory" in generic places; these should be renamed to "facility" where the concept is generic.

## 11. Test plan

Every item below is an automated test in the access-control suite (runs in CI with the tenant-isolation tests).

| Test | Requirement |
|---|---|
| Each level can do exactly what §4 lists, and nothing else, through the API | Requirements §9, item 6 |
| VIEWER gets 403 on every write endpoint, and zero rows change when the write is sent directly to the database | Requirements §9, item 7 |
| ADMIN cannot read another tenant's facilities (404) and cannot call SUPER_ADMIN operations (403) | Requirements §9, item 8 |
| SUPER_ADMIN can read and write across all tenants and facilities | Requirements §9, item 9 |
| The same user is ADMIN at facility A and VIEWER at facility B: writes succeed at A and fail at B | Requirements §9, item 10 |
| An ADMIN cannot grant SUPER_ADMIN, cannot grant above their level, and cannot grant at a facility where they are not ADMIN | §3.2, rules 8–9 |
| An ADMIN cannot create a company or facility (403); SUPER_ADMIN can | §4, §6.3 |
| Deactivating the last ACTIVE ADMIN of a facility is rejected (409 LAST_ADMIN), for ADMIN and SUPER_ADMIN actors alike | §6.4, rule 2 |
| An ADMIN who is the last ACTIVE ADMIN cannot deactivate themselves; with another ADMIN present, they can | §6.4, rules 3–4 |
| Concurrent deactivation of two mutual ADMINs: exactly one succeeds, the facility keeps one ACTIVE ADMIN | §6.4, concurrency test |
| The deferred trigger rejects a manual SQL update that would leave a facility with no ACTIVE ADMIN | §6.4, backstop |
| SUPER_ADMIN grants a new ADMIN to a facility with none, and the facility then accepts deactivations again | §6.4, rule 5 |
| The first ADMIN of a new facility can be granted only by SUPER_ADMIN | §6.3 |
| A grant with a facility from another company, or a body `tenant_id` from another tenant, is rejected | §5, item 4 |
| A duplicate ACTIVE grant for the same user and facility is rejected by the database | §3.2, rule 7 |
| A revoked grant takes effect on the next request | §5, item 2 |
| A deactivated grant keeps its row, and the runtime role cannot delete it | §3.2, rule 10 |
| An unannotated route fails the default-deny CI test | §5, item 3 |
