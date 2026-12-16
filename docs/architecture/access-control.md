# User roles and access control

| | |
|---|---|
| **Status** | Accepted for MVP |
| **Date** | 2026-12-16 |
| **Related** | [Architecture overview](architecture-overview.md) · [Domain model](domain-model.md) · [Database design](database-design.md) · [Implementation roadmap](implementation-roadmap.md) |

## 1. Summary

The MVP has **exactly three application roles**:

| Role | Who | In one sentence |
|---|---|---|
| `COMPANY_ADMIN` | An administrator inside a customer company | Runs their company's data: factories, plant structure, measurements, production and users. |
| `DISPLAY_VIEWER` | A read-only account for factory TVs and monitoring screens | Looks at dashboards and KPIs and can never change anything. |
| `ENERGY_AUDITOR` | A technical expert, often external, who performs energy audits | Reads the data of **explicitly assigned** companies and factories, and authors and publishes audits and recommendations. |

There are no other roles, no role hierarchy and no `SUPER_ADMIN`. **`ENERGY_AUDITOR` is not an administrator.** It has no user management, no configuration rights and no write access to measurements, and it sees nothing it has not been assigned to.

## 2. Core concepts

```mermaid
flowchart LR
    U["User<br/>(global identity: one login)"]
    M1["Membership<br/>company A · COMPANY_ADMIN<br/>scope: all factories"]
    M2["Membership<br/>company B · ENERGY_AUDITOR<br/>scope: factory B-1 only<br/>valid until 2027-06-30"]
    M3["Membership<br/>company C · ENERGY_AUDITOR<br/>scope: all factories"]
    PERM["ROLE_PERMISSIONS<br/>(one central definition in code)"]

    U --> M1
    U --> M2
    U --> M3
    M1 -. "role → permissions" .-> PERM
    M2 -. "role → permissions" .-> PERM
    M3 -. "role → permissions" .-> PERM
```

- **User:** a global identity (email and credentials). A user has **no rights by themselves**.
- **Membership:** the *only* thing that grants access. It holds `(user, company, role, factory scope, valid_from, valid_until)`. A user has at most **one role per company**.
- **Factory scope:** either *all factories of the company* or an explicit list. A `DISPLAY_VIEWER` is normally scoped to the factory where the screen hangs, and an `ENERGY_AUDITOR` to the factories in their engagement.
- **Active company:** each request acts within exactly **one** company, chosen from the user's memberships (company switcher in the UI). There are no cross-company queries, so an auditor assigned to two companies cannot combine their data in one view.
- **Permissions:** fine-grained capabilities (`measurement:write`, `audit:publish`, …) that the backend checks. **Code checks permissions, never role names.** Roles are just named permission sets, defined once.

### Who grants access

| Action | Who | Notes |
|---|---|---|
| Create a company and its first `COMPANY_ADMIN` | Platform team via operational tooling (CLI / seed script using the `app_platform` database role, logged) | **Not an application role in the MVP.** See §8 for future self-service onboarding. |
| Add or remove users of the company (`COMPANY_ADMIN`, `DISPLAY_VIEWER`) | `COMPANY_ADMIN` | Cannot remove or demote the last `COMPANY_ADMIN` |
| Assign an `ENERGY_AUDITOR` to the company and its factories | `COMPANY_ADMIN` (invites the auditor by email and chooses factories and an optional end date) | The **company consents** to every auditor who can see its data. It can be revoked at any time and takes effect on the next request. |
| Manage global catalogue (industry templates, units, carriers) | Platform team via seeds and migrations | Not exposed in the app in the MVP |

## 3. Role definitions

### 3.1 `COMPANY_ADMIN`

**Scope:** their own company, all factories.

- Manage company and factory information (names, time zone, currency, industry template).
- Manage processes, equipment and measurement points, and KPI targets.
- Enter and correct energy measurements. Manage production information and plans.
- View dashboards, analytics and reports, and export data.
- Manage users belonging to the company and assign or revoke energy auditors.
- Read **published** audit reports for the company, and update the *implementation status* of recommendations (Pending / In Progress / Completed).
- Manage display accounts and devices for the company's screens.

**Cannot:** access any other company. Author, edit or publish audit reports. Read auditors' unpublished drafts.

### 3.2 `DISPLAY_VIEWER`

**Scope:** usually one factory (or a few), set on the membership.

- View dashboards, process monitoring and the Factory TV display.
- View energy-consumption and production KPIs.
- View relevant alerts and notifications (alerts are not yet in the MVP, so the permission is defined ahead of the feature).

**Cannot:** modify anything, manage users, open administration or configuration screens, read audit reports, or export raw measurement data. Read-only status is **enforced by the backend** (§5), not by hidden buttons.

### 3.3 `ENERGY_AUDITOR`

**Scope:** only the companies and factories they are explicitly assigned to, optionally time-limited.

- View energy measurements and production data (read-only) for assigned factories.
- Analyse consumption and efficiency: dashboards, KPIs, comparisons and exports.
- Perform energy audits: create audits, record findings with data evidence, and write recommendations with estimated savings.
- Create and **publish** audit reports.
- Record verified savings on recommendations after implementation (optional, if the engagement includes verification).

**Cannot:** change measurements, production data or plant configuration (auditor independence: the auditor analyses data and does not alter it). Manage users. See unassigned factories or companies. Edit a report once published (§6).

## 4. Access-control matrix

Legend: ✅ allowed · 👁 read-only · ❌ denied. "Assigned" means within the membership's factory scope.

| Capability | Permission | COMPANY_ADMIN | DISPLAY_VIEWER | ENERGY_AUDITOR |
|---|---|:---:|:---:|:---:|
| **Scope** | (membership) | Own company, all factories | Assigned factories | Assigned companies and factories only |
| View company and factory information | `company:read` | ✅ | 👁 name and logo only (for display headers) | 👁 assigned |
| Edit company and factory information | `company:manage` | ✅ | ❌ | ❌ |
| View processes, equipment and measurement points | `plant:read` | ✅ | 👁 as rendered on dashboards | 👁 assigned |
| Create, edit and archive processes, equipment and points | `plant:manage` | ✅ | ❌ | ❌ |
| View dashboards, process monitoring and the TV display | `dashboard:read` | ✅ | ✅ assigned | ✅ assigned |
| View energy and production KPIs | `dashboard:read` | ✅ | ✅ assigned | ✅ assigned |
| View alerts and notifications *(future feature)* | `alert:read` | ✅ | ✅ assigned | ✅ assigned |
| View measurement history (tables) | `measurement:read` | ✅ | ❌ | 👁 assigned |
| Enter and correct energy measurements | `measurement:write` | ✅ | ❌ | ❌ |
| View production data | `production:read` | ✅ | ❌ (KPIs only, via dashboards) | 👁 assigned |
| Enter and edit production data and plans | `production:write` | ✅ | ❌ | ❌ |
| Set KPI targets | `kpi:manage` | ✅ | ❌ | ❌ |
| Analytics, reports and data export | `report:read` | ✅ | ❌ | ✅ assigned |
| Read **published** audit reports and recommendations | `audit:read` | ✅ | ❌ | ✅ assigned |
| Create and edit audits, findings and recommendations (drafts) | `audit:write` | ❌ | ❌ | ✅ own drafts, assigned factories |
| Publish an audit report | `audit:publish` | ❌ | ❌ | ✅ own audits |
| Update recommendation implementation status | `recommendation:status` | ✅ | ❌ | ❌ |
| Record verified savings | `recommendation:verify` | ❌ | ❌ | ✅ own audits |
| Manage company users (admin and display accounts) | `user:manage` | ✅ own company | ❌ | ❌ |
| Assign and revoke energy auditors | `auditor:assign` | ✅ own company | ❌ | ❌ |
| Manage display accounts and devices | `display:manage` | ✅ own company | ❌ | ❌ |
| Access another company | (membership) | ❌ | ❌ | Only with an explicit assignment |

Beyond the permission check, some actions need an **ownership rule** in the application service:

| Rule | Applies to |
|---|---|
| Only the audit's author (or a co-auditor added to that audit) can edit it, and only while it is `DRAFT` | `audit:write`, `audit:publish`, `recommendation:verify` |
| Drafts are visible only to the audit's auditors. Published reports are visible to `COMPANY_ADMIN`s and auditors assigned to the factory. | `audit:read` |
| The last `COMPANY_ADMIN` of a company cannot be removed or demoted | `user:manage` |
| Expired auditor assignments (`valid_until` in the past) grant nothing | all |

## 5. Enforcement in the backend

Every protected operation is authorised by the **backend**. The frontend only hides what the user cannot use, for convenience.

```mermaid
flowchart LR
    REQ["HTTP request"] --> A["1 · AuthGuard<br/>verify access token → user"]
    A --> T["2 · TenantContextGuard<br/>load active membership for the selected company<br/>→ role, factory scope, validity"]
    T --> P["3 · PermissionGuard<br/>@RequirePermission(…) on the route<br/>default deny"]
    P --> S["4 · Application service<br/>factory-scope + ownership rules"]
    S --> DB["5 · PostgreSQL<br/>RLS: tenant (and factory scope)<br/>read-only transaction for DISPLAY_VIEWER"]
    A -- "invalid / expired" --> X401["401"]
    T -- "no active membership" --> X403a["403"]
    P -- "permission missing" --> X403b["403"]
    S -- "factory not in scope / not owner" --> X404["404 (don't reveal existence)"]
```

1. **Default deny.** A global guard rejects any route without a `@RequirePermission(...)` decorator or an explicit `@Public()` marker. A CI test lists all routes and fails if one is unannotated.
2. **Roles are looked up per request, not trusted from the token.** The access token carries the user ID and session ID. The membership (role, scope, validity) is loaded per request, with a short cache. **Revoking an auditor or changing a role takes effect immediately**, not when a token expires.
3. **Tenant isolation:** the membership determines `tenant_id`, and RLS enforces it in the database ([database-design §4](database-design.md#4-multi-tenancy-and-isolation)). A `COMPANY_ADMIN` of company A has no membership in company B, so every query for B returns nothing.
4. **Factory scope:** repositories filter by the membership's factory list. As defence in depth, the transaction also sets `app.factory_ids`, and RLS policies on factory-owned tables check `factory_id = ANY(...)`. This makes the "auditors only see assigned factories" rule a database guarantee, not just application code.
5. **Read-only displays, three times over:** (a) `DISPLAY_VIEWER` has only read permissions; (b) the PermissionGuard rejects any non-`GET` request for this role regardless of permissions; (c) the request transaction is opened with `SET TRANSACTION READ ONLY`, so even a bug cannot write.
6. **Out-of-scope resources return 404**, not 403, so IDs of other companies' or factories' data are not confirmed to exist.
7. **Tested:** an access-control test suite runs every endpoint as each role, plus an out-of-scope auditor and a user of another company, and asserts the matrix above. This runs in CI next to the tenant-isolation tests.

### Sensitive operations (always logged in `ops.activity_log`)

Role changes, user invitations and removals, auditor assignment and revocation, display device pairing and revocation, measurement corrections, audit publication and withdrawal, KPI target changes, and any platform-tooling access (`app_platform`).

## 6. Audit reports: authorship and publication

| Field | On | Purpose |
|---|---|---|
| `created_by` (author user ID) | audit, finding, recommendation | Who wrote it. Shown on the report. |
| `publication_status` | audit report, recommendation | `DRAFT` → `PUBLISHED` → (`WITHDRAWN`) |
| `published_by`, `published_at` | audit report | Who published it, and when |
| `version`, `supersedes_id` | audit report | Corrections create a new version. A published version is immutable. |
| `status` (implementation) | recommendation | `Pending` / `In Progress` / `Completed`, updated by `COMPANY_ADMIN` and kept separate from publication status |
| `verified_by`, `verified_savings` | recommendation | Optional post-implementation verification by the auditor |

The audit's *workflow* status (Planned / In progress / Completed, as in the prototype) is separate from the *report's publication* status. Recommendations are published together with their report and become visible to the company at that moment.

## 7. Factory TV displays

**MVP:** each screen uses a dedicated `DISPLAY_VIEWER` account scoped to its factory. **Never sign in on a TV with a `COMPANY_ADMIN` account.** TV credentials are created by the `COMPANY_ADMIN` and can be disabled at any time.

**Recommended next step: device pairing with a revocable token.**

```mermaid
sequenceDiagram
    participant TV as Factory TV (browser)
    participant API as Backend
    actor Admin as COMPANY_ADMIN (laptop/phone)

    TV->>API: Request pairing (no credentials)
    API-->>TV: Short-lived pairing code (e.g. 8 characters, valid ~10 min)
    TV->>TV: Show the code on screen
    Admin->>API: Enter code + choose factory, display name, dashboards
    API->>API: Create display_device (DISPLAY_VIEWER permissions, factory scope)
    API-->>TV: Device token (httpOnly cookie, long-lived, rotating)
    TV->>API: GET dashboards (device token)
    Admin->>API: Revoke device (any time)
    API-->>TV: 401 → TV returns to pairing screen
```

- The device token is bound to a `display_device` record (company, factory scope, name, created by, last seen, revoked at). Only its **hash** is stored.
- It carries `DISPLAY_VIEWER` permissions only and **never a user's credentials**, so a stolen TV session cannot reach admin functions.
- Admins can see all paired displays with "last seen" and revoke them individually. Revocation is immediate (checked per request).

## 8. Future extension without redesign

- **New roles** (for example a data-entry-only role, or a read-only management role) are added by extending `ROLE_PERMISSIONS`. Guards and services do not change, because they check permissions, not roles.
- **Central definition:** roles, permissions and the mapping live in one file, `libs/shared/contracts/src/access-control.ts`, shared by the API (guards) and the web app (hiding controls). The database stores only the role code on the membership (`CHECK (role IN ('COMPANY_ADMIN','DISPLAY_VIEWER','ENERGY_AUDITOR'))`). No role or permission tables are needed until roles become customer-configurable.
- **Authentication can change independently.** Swapping built-in login for OIDC/SSO (AD-12) changes how a *user* is identified, not memberships, roles or permissions.
- **Platform operations:** if self-service onboarding or an in-app operator console is needed later, add a separate `PLATFORM_OPERATOR` role for onboarding and catalogue management, with **no implicit access to company data**. It is distinct from `ENERGY_AUDITOR`, and is not a "super admin".

```ts
// libs/shared/contracts/src/access-control.ts (sketch)
export const ROLES = ['COMPANY_ADMIN', 'DISPLAY_VIEWER', 'ENERGY_AUDITOR'] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | 'company:read' | 'company:manage'
  | 'plant:read' | 'plant:manage'
  | 'dashboard:read' | 'alert:read'
  | 'measurement:read' | 'measurement:write'
  | 'production:read' | 'production:write'
  | 'kpi:manage' | 'report:read'
  | 'audit:read' | 'audit:write' | 'audit:publish'
  | 'recommendation:status' | 'recommendation:verify'
  | 'user:manage' | 'auditor:assign' | 'display:manage';

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  COMPANY_ADMIN: [
    'company:read', 'company:manage', 'plant:read', 'plant:manage',
    'dashboard:read', 'alert:read', 'measurement:read', 'measurement:write',
    'production:read', 'production:write', 'kpi:manage', 'report:read',
    'audit:read', 'recommendation:status', 'user:manage', 'auditor:assign', 'display:manage',
  ],
  DISPLAY_VIEWER: ['company:read', 'plant:read', 'dashboard:read', 'alert:read'],
  ENERGY_AUDITOR: [
    'company:read', 'plant:read', 'dashboard:read', 'alert:read',
    'measurement:read', 'production:read', 'report:read',
    'audit:read', 'audit:write', 'audit:publish', 'recommendation:verify',
  ],
};
```

## 9. Data model changes (summary)

| Table | Change |
|---|---|
| `iam.membership` | `role text CHECK (role IN ('COMPANY_ADMIN','DISPLAY_VIEWER','ENERGY_AUDITOR'))`, `all_factories boolean`, `valid_from`, `valid_until`, `invited_by`, `status` |
| `iam.membership_factory` | Factory list when `all_factories = false` |
| `iam.invitation` | Pending invitations (email, company, role, factory scope, token hash, expiry) |
| `iam.display_device` | *(with device pairing)* company, factory scope, name, token hash, created_by, last_seen_at, revoked_at |
| `auditing.*` | `created_by`, `publication_status`, `published_by`, `published_at`, `version`, `supersedes_id`, plus verification fields (§6) |
| *Removed from the earlier proposal* | `iam.role`, `iam.permission`, `iam.role_permission`. Roles are a fixed, central definition in code. |

## 10. Relation to the prototype

The current prototype has no authentication. Everyone effectively acts as a `COMPANY_ADMIN`; for example, anyone can change a recommendation's status on the Energy audits page. The Factory TV route (`#/tv`) corresponds to the `DISPLAY_VIEWER` experience. When authentication arrives (Stage 1), the web app reads the user's permissions for the active company and hides controls accordingly. The backend remains the authority.
