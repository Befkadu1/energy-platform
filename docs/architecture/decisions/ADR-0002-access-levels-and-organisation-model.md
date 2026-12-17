# ADR-0002: Three access levels and the facility-based organisation model

| | |
|---|---|
| **Status** | Accepted (approved by the product owner, 2026-12-16; amended 2026-12-17 for facility creation and valid_until) |
| **Date** | 2026-12-16 |
| **Supersedes** | The role model in the earlier `access-control.md` (`COMPANY_ADMIN`, `DISPLAY_VIEWER`, `ENERGY_AUDITOR`) and the `company → factory` hierarchy |
| **Related** | [Access control](../access-control.md) · [Database design](../database-design.md) · [Domain model](../domain-model.md) · [Requirements](../requirements/database-and-access-requirements.md) |

## Context

Two sets of requirements disagreed. The first architecture documents defined three roles that were not administrators (`COMPANY_ADMIN`, `DISPLAY_VIEWER`, `ENERGY_AUDITOR`), and said there was no platform-wide role. The database requirements specify three levels (`SUPER_ADMIN`, `ADMIN`, `VIEWER`), a platform-wide administrator, and a general facility model covering factories, warehouses, service centres and offices.

Both cannot be primary role systems. The platform serves industries (food, leather, textile, packaging, automotive services) whose sites are not all factories.

## Decision

1. **Exactly three primary access levels:** `SUPER_ADMIN`, `ADMIN`, `VIEWER`. No other primary role exists.
2. **Specialised responsibilities are not levels.** An energy auditor is a permission bundle attached to scoped assignments (future). A factory TV is a read-only use case, using a dedicated `VIEWER` account or device session (future).
3. **Hierarchy:** `TENANT → COMPANY → FACILITY → FACTORY_PROCESS → EQUIPMENT`. `FACILITY` has a `facility_type` (`FACTORY`, `SERVICE_CENTRE`, `WAREHOUSE`, `OFFICE`, `OTHER`). Only `FACTORY` facilities are treated as factories in factory-specific logic.
4. **SUPER_ADMIN is an in-application platform role** that manages tenants, companies, facilities, users, industry templates and platform settings. Only SUPER_ADMIN can grant or revoke SUPER_ADMIN. Every privilege change and sensitive administrative action is audited.
5. **Access is stored in `iam.user_facility_access`** (renamed from `USER_FACTORY_ACCESS` to match the facility model), with `scope` (`PLATFORM` or `FACILITY`), `status`, audit columns, and the database constraints listed in the access-control document. ADMIN and VIEWER are always facility-scoped. SUPER_ADMIN is always platform-scoped.
6. **Backend enforcement.** Roles and tenant or facility IDs come from the database, resolved from the authenticated user. Never from the frontend. PostgreSQL row-level security is a second layer, with separate read and write facility sets, so a VIEWER cannot write even if the application has a bug.

## Consequences

- **Positive:** one role system, one central permission definition, and an access model that works for every industry and facility type.
- **Positive:** facility-level access is explicit. A user can be ADMIN at one site and VIEWER at another.
- **Cost:** a company-wide administrator needs one row per facility. Only SUPER_ADMIN creates facilities, and SUPER_ADMIN grants the first ADMIN of each new facility. This is a deliberate trade-off to keep the scope explicit.
- **Deferred:** access expiry (`valid_until`) is not in the table. There is no auditor role in the MVP. It will be designed with external auditor access.
- **Migration:** there is no database yet, so nothing needs migrating. A mapping from the old roles is documented in [access-control §9.1](../access-control.md#91-migration-status) for seed data and history.

## Open items

Decided (2026-12-17): only SUPER_ADMIN creates facilities; ADMIN may grant ADMIN and VIEWER at facilities where they are ADMIN; `valid_until` is deferred; a facility always keeps at least one ACTIVE ADMIN, enforced in a transaction with a facility row lock and a deferred backstop trigger ([access-control §6.4](../access-control.md#64-deactivating-admin-access-last-admin-protection)). Still at their documented defaults ([access-control §9.2](../access-control.md#92-open-decisions)): VIEWER export (no), bootstrap of the first SUPER_ADMIN (logged seed or CLI), and protection of the last SUPER_ADMIN (yes).

## Alternatives considered

- **Keep `COMPANY_ADMIN`, `DISPLAY_VIEWER` and `ENERGY_AUDITOR` as primary roles.** Rejected. It conflicts with the three-level requirement, and it makes auditors and TVs primary roles, although both are scoped read patterns.
- **A `COMPANY` scope in addition to `FACILITY`.** Rejected for the MVP. The requirements allow only two scopes, and facility rows give the explicit per-site control the platform needs.
- **A separate `PLATFORM_OPERATOR` role for onboarding.** Rejected for now, because it would add a fourth level. Any operator capability is handled by SUPER_ADMIN, and a new level would need a new ADR.
