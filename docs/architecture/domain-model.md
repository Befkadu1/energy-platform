# Domain model

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-17 |
| **Related** | [Architecture overview](architecture-overview.md) · [Database design](database-design.md) · [Implementation roadmap](implementation-roadmap.md) |

This document defines the business entities of the platform, how they relate, and the rules that keep the model **industry-agnostic**. Cement and textile appear only as *examples of configuration*.

## 1. Ubiquitous language

| Term | Meaning | Example (cement) | Example (textile) |
|---|---|---|---|
| **Tenant** | An independent customer organisation. The unit of data isolation. | Demo Cement Co. | A spinning and weaving company |
| **Company** | A legal or business organisation belonging to a tenant. A tenant may own several companies. | Demo Cement Co. | Demo Textiles Ltd |
| **Facility** | A physical or operational location of a company, with a `facility_type` (FACTORY, SERVICE_CENTRE, WAREHOUSE, OFFICE, OTHER). It has a time zone, a currency and optionally an industry template. Only FACTORY-type facilities are treated as factories. | Demo Cement Plant (FACTORY) | Mill 1 (FACTORY) · Head office (OFFICE) |
| **Industry template** | A versioned, global description of how plants in one industry are typically structured | Cement | Textile |
| **Process template** | A typical process step within an industry template | Kiln | Dyeing |
| **Process** (instance) | A tenant's actual process area in a facility, usually created from a template and then customised | Kiln 1 | Dyeing House A |
| **Equipment category** | A cross-industry classification of equipment | Rotary kiln, ball mill, compressor | Ring frame, jet dyeing machine, stenter, boiler |
| **Equipment template** | Default specification and measurement points for a category, optionally tied to process templates | Rotary kiln (main drive kW, fuel feed) | Jet dyeing machine (kWh, steam kg) |
| **Equipment** (instance) | A tenant's actual asset | Rotary Kiln 01 | Jet Dyer 03 |
| **Measurement point** | A place where one metric is measured or recorded: a physical meter, a SCADA tag, a spreadsheet column or a manual reading | Kiln main drive kWh meter | Dyeing house steam flow meter |
| **Metric definition** | *What* is measured: its category (energy, production, process variable), quantity kind, default unit and energy carrier | Electricity consumption; Clinker output | Electricity consumption; Fabric dyed |
| **Energy carrier** | A form of energy that is bought or generated | Electricity, imported coal | Electricity, natural gas, steam |
| **Measurement** | One timestamped value of a measurement point | 1,240 kWh at 2018-03-01 06:00 | 3.2 t steam on 2025-05-10 |
| **Product** | A tenant's output variant, optionally from a product template | OPC, PPC | Ne 30 cotton yarn, denim 12 oz |
| **KPI definition** | A declarative formula over metrics with a unit, direction and scope | kWh per t cement; kcal per kg clinker | kWh per kg yarn; MJ steam per kg fabric dyed |
| **KPI assignment / target** | A KPI enabled for a facility or process, with target and benchmark values | ≤ 105 kWh/t | ≤ 2.8 kWh/kg yarn |
| **Energy audit** | A structured review producing findings, recommendations and actions | AUD-2018-01 | Dyeing house steam audit |

## 2. Templates vs tenant resources

The single most important modelling rule: **templates describe what is typical; instances describe what a company actually has.** Instances keep a reference to the template they came from (for benchmarks and cross-tenant analytics) but are free to differ.

```mermaid
flowchart LR
    subgraph CAT["Global catalogue (no tenant_id): industry module"]
        IT1["Industry template<br/>Cement v1"]
        PT1["Process template<br/>Kiln"]
        ET1["Equipment template<br/>Rotary kiln"]
        IT2["Industry template<br/>Textile v1"]
        PT2["Process template<br/>Dyeing"]
        ET2["Equipment template<br/>Jet dyeing machine"]
        IT1 --> PT1 --> ET1
        IT2 --> PT2 --> ET2
    end

    subgraph T1["Tenant: ABC Cement"]
        F1["Facility 1"]
        P1["Process: Kiln 1"]
        E1["Equipment: Rotary Kiln 01"]
        MP1["Measurement point:<br/>Kiln 1 main drive kWh"]
        F1 --> P1 --> E1 --> MP1
    end

    subgraph T2["Tenant: XYZ Textiles"]
        F2["Mill 1"]
        P2["Process: Dyeing House A"]
        E2["Equipment: Jet Dyer 03"]
        MP2["Measurement point:<br/>Jet Dyer 03 steam kg"]
        F2 --> P2 --> E2 --> MP2
    end

    IT1 -. "selected by" .-> F1
    PT1 -. "instantiated as" .-> P1
    ET1 -. "instantiated as" .-> E1
    IT2 -. "selected by" .-> F2
    PT2 -. "instantiated as" .-> P2
    ET2 -. "instantiated as" .-> E2
```

**Onboarding flow:** a SUPER_ADMIN creates the facility (type FACTORY) and grants its first ADMIN. That ADMIN selects an industry template. The platform proposes processes from the template's process templates. The admin then keeps, renames, duplicates ("Cement Mill 1", "Cement Mill 2"), removes or adds custom processes, and attaches equipment and measurement points. Templates are **copied, not linked live**: a later template version never silently changes a tenant's plant structure. The admin can review and apply template updates explicitly.

**Mixed sites** are supported: process instances may reference process templates from *any* industry template. A cement plant with its own power plant can add a "Boiler / power generation" process.

## 3. Entities by module

### 3.1 Identity & organization

| Entity | Key attributes | Notes |
|---|---|---|
| `Tenant` | id, name, slug, status, default currency, default locale | Root of isolation |
| `Company` | id, tenant_id, name, code, status | Legal or business organisation of a tenant |
| `Facility` | id, tenant_id, company_id, name, code, **facility_type** (FACTORY / SERVICE_CENTRE / WAREHOUSE / OFFICE / OTHER), **time_zone** (IANA), currency, industry_template_id + version, location, status | The prototype's "factory" pages correspond to facility_type FACTORY |
| `User` | id, email, name, status, auth provider + subject | Global identity. Has no rights without an access row. |
| `UserFacilityAccess` | id, user_id, facility_id (NULL only for PLATFORM scope), **access_level** (SUPER_ADMIN / ADMIN / VIEWER), **scope** (PLATFORM / FACILITY), status (ACTIVE / INACTIVE), created_at, updated_at, created_by, deactivated_at, deactivated_by | **The only path** to any tenant's data. One row per user and facility. Access can differ per facility. See [access-control](access-control.md). |
| Access levels & permissions | Three levels, mapped to permissions by one central definition in code. No role tables. | See [access-control](access-control.md) and [ADR-0002](decisions/ADR-0002-access-levels-and-organisation-model.md). |

### 3.2 Industry configuration (global catalogue, optionally tenant-extended)

| Entity | Key attributes | Notes |
|---|---|---|
| `IndustryTemplate` | code, name, version, status, description | `cement`, `textile`; later `steel`, `food`, … |
| `ProcessTemplate` | industry_template_id, code, name, description, icon, colour, sort order, default output metric, typical benchmark range | E.g. `cement.kiln`, `textile.dyeing` |
| `EquipmentCategory` | code, name, icon | Cross-industry: `motor`, `compressor`, `boiler`, `rotary_kiln`, `ring_frame`, `stenter`… |
| `EquipmentTemplate` | category_id, optional process_template_id, name, default measurement point specs | Default points to create (e.g. "main drive kWh") |
| `QuantityKind` | code, base unit | `energy` (kWh), `mass` (kg), `volume` (m³), `length` (m), `count`, `power` (kW), `temperature` (°C), `duration` (h) |
| `Unit` | code, symbol, quantity_kind, factor and offset to base unit | `t`, `kg`, `MWh`, `GJ`, `kcal`, `L`, `m³`, `Nm³`, `m`, `pcs` |
| `EnergyCarrier` | code, name, category (`purchased` / `internal` / `renewable_onsite`), default physical unit, default NCV, colour, icon | Electricity, coal (imported/local), pet coke, diesel, petrol, HFO, natural gas, LPG, biomass, solar PV, **steam**, **hot water**, **thermal oil**, **compressed air** |
| `MetricDefinition` | code, name, category (`energy` / `production` / `process_variable` / `operating_time`), quantity_kind, default unit, energy_carrier_id (for energy metrics), aggregation (`sum` / `avg` / `max` / `last`), tenant_id (null = system) | `energy.electricity`, `energy.steam`, `production.output`, `operating.run_hours`, `process.kiln_inlet_temp` |
| `ProductTemplate` | industry_template_id, code, name, unit | Cement: OPC, PPC, clinker. Textile: yarn, greige fabric, dyed fabric, garment. |
| `KpiDefinition` | code, name, unit, direction, formula (JSON), allowed scope levels, industry_template_id (null = universal), tenant_id (null = system), version | See §6 |

### 3.3 Plant structure (tenant-owned)

| Entity | Key attributes | Notes |
|---|---|---|
| `Process` | tenant_id, facility_id, parent_process_id, process_template_id (nullable), code, name, icon/colour override, sort order, status, valid_from/to | Hierarchical: Area → process → sub-process. Archived, never hard-deleted, once it has data. |
| `Equipment` | tenant_id, facility_id, process_id, equipment_category_id, equipment_template_id, tag, name, manufacturer, model, rated power, commissioning date, status | "Rotary Kiln 01" |
| `MeasurementPoint` | tenant_id, facility_id, process_id?, equipment_id?, metric_definition_id, product_id?, unit, **reading_type**, interval_seconds, multiplier, rollover_value, is_fiscal (billing meter), **boundary** (`site_incoming` / `internal`), external_ref, data_source_id, status | One metric per point. Assignment history in `measurement_point_assignment` (valid_from/to), so a meter moved between equipment keeps a correct history. |
| `Product` | tenant_id, facility_id?, product_template_id?, code, name, unit | OPC, PPC; yarn counts |

### 3.4 Energy, production & analytics

| Entity | Key attributes | Notes |
|---|---|---|
| `Measurement` | tenant_id, measurement_point_id, ts, value, quality, source_type, import_batch_id, derived_from?, received_at | Time series. Process, equipment, facility and unit come from the point (see database design §5). |
| `ImportBatch` | tenant_id, facility_id, source_type, file name, format, checksum, mapping template, status, row counts, error report, created_by | **MVP (`.xlsx` and `.csv`, AD-16).** Every imported value traces back to its batch. A committed batch cannot be rolled back by users (D-07); corrections use the normal correction path. MVP manual entries are traced by `created_by` and the activity log. |
| `CarrierProperty` | tenant_id, facility_id?, energy_carrier_id, property (`ncv`, `price`, `emission_factor`), value, unit, valid_from/to, is_illustrative | Coal 6,000 kcal/kg; electricity 2.0 ETB/kWh *(illustrative)* |
| `ProductionPlan` | tenant_id, facility_id, process_id?, product_id?, period, planned quantity, unit | Used for "vs plan" indicators |
| `KpiAssignment` | tenant_id, kpi_definition_id, scope (facility / process / equipment id), target, target_valid_from/to, benchmark range, show_on_tv | Which KPIs a facility uses, and their targets |
| `KpiValue` | tenant_id, kpi_assignment_id, period grain (`day` / `week` / `month`), period start, value, numerator, denominator, coverage %, computed_at | **Not in MVP:** KPIs are computed on request. Introduced only when dashboard latency requires materialisation. Keeping numerator and denominator lets KPIs re-aggregate correctly across periods. |

### 3.5 Energy auditing (already prototyped)

| Entity | Key attributes |
|---|---|
| `EnergyAudit` | tenant_id, facility_id, title, type, workflow status, **created_by** (lead auditor), co-auditors, period, scope (process ids), summary |
| `AuditReport` | audit_id, **publication_status** (`DRAFT` / `PUBLISHED` / `WITHDRAWN`), **published_by**, **published_at**, version, supersedes_id. A published version is immutable. |
| `AuditFinding` | audit_id, process_id?, equipment_id?, severity, observation, evidence (KPI snapshot reference) |
| `Recommendation` | audit_id, finding_id?, title, category, savings per energy carrier (quantity + kWh), cost savings, investment, priority, **created_by**, **publication_status**, verified_by / verified_savings |
| `Action` | recommendation_id, owner, due date, status (`Pending` / `In Progress` / `Completed`), verified savings |

## 4. Domain relationships (ER diagram)

```mermaid
erDiagram
    TENANT ||--o{ COMPANY : owns
    COMPANY ||--o{ FACILITY : operates
    USER ||--o{ USER_FACILITY_ACCESS : holds
    USER_FACILITY_ACCESS }o--o| FACILITY : "scoped to (NULL = platform)"

    INDUSTRY_TEMPLATE ||--o{ PROCESS_TEMPLATE : defines
    INDUSTRY_TEMPLATE ||--o{ PRODUCT_TEMPLATE : defines
    INDUSTRY_TEMPLATE ||--o{ KPI_DEFINITION : "suggests"
    PROCESS_TEMPLATE ||--o{ EQUIPMENT_TEMPLATE : "typically has"
    EQUIPMENT_CATEGORY ||--o{ EQUIPMENT_TEMPLATE : classifies
    QUANTITY_KIND ||--o{ UNIT : "measured in"
    QUANTITY_KIND ||--o{ METRIC_DEFINITION : "has kind"
    ENERGY_CARRIER ||--o{ METRIC_DEFINITION : "energy metric of"

    INDUSTRY_TEMPLATE ||--o{ FACILITY : "selected by"
    FACILITY ||--o{ PROCESS : contains
    PROCESS ||--o{ PROCESS : "parent of"
    PROCESS_TEMPLATE |o--o{ PROCESS : "instantiated as"
    PROCESS ||--o{ EQUIPMENT : contains
    EQUIPMENT_TEMPLATE |o--o{ EQUIPMENT : "instantiated as"
    FACILITY ||--o{ PRODUCT : makes
    PRODUCT_TEMPLATE |o--o{ PRODUCT : "instantiated as"

    FACILITY ||--o{ MEASUREMENT_POINT : has
    PROCESS |o--o{ MEASUREMENT_POINT : "scoped to"
    EQUIPMENT |o--o{ MEASUREMENT_POINT : "scoped to"
    METRIC_DEFINITION ||--o{ MEASUREMENT_POINT : measures
    PRODUCT |o--o{ MEASUREMENT_POINT : "output of"
    MEASUREMENT_POINT ||--o{ MEASUREMENT : records
    IMPORT_BATCH |o--o{ MEASUREMENT : "provenance of"
    ENERGY_CARRIER ||--o{ CARRIER_PROPERTY : "has"
    FACILITY ||--o{ CARRIER_PROPERTY : "overrides"

    KPI_DEFINITION ||--o{ KPI_ASSIGNMENT : "enabled as"
    FACILITY ||--o{ KPI_ASSIGNMENT : uses
    KPI_ASSIGNMENT ||--o{ KPI_VALUE : "materialised as"

    FACILITY ||--o{ ENERGY_AUDIT : "audited by"
    ENERGY_AUDIT ||--o{ AUDIT_FINDING : records
    ENERGY_AUDIT ||--o{ RECOMMENDATION : proposes
    RECOMMENDATION ||--o{ ACTION : "tracked by"
    PROCESS |o--o{ AUDIT_FINDING : concerns

    TENANT {
        uuid id PK
        text name
        text default_currency
    }
    FACILITY {
        uuid id PK
        uuid tenant_id FK
        uuid company_id FK
        text facility_type
        uuid industry_template_id FK
        text name
        text time_zone
        text currency
    }
    PROCESS {
        uuid id PK
        uuid tenant_id FK
        uuid facility_id FK
        uuid parent_process_id FK
        uuid process_template_id FK
        text name
    }
    EQUIPMENT {
        uuid id PK
        uuid tenant_id FK
        uuid process_id FK
        uuid equipment_template_id FK
        text tag
        text name
    }
    MEASUREMENT_POINT {
        uuid id PK
        uuid tenant_id FK
        uuid facility_id FK
        uuid metric_definition_id FK
        text unit
        text reading_type
        text boundary
    }
    MEASUREMENT {
        uuid tenant_id FK
        uuid measurement_point_id FK
        timestamptz ts
        float8 value
        text source_type
        smallint quality
    }
    METRIC_DEFINITION {
        uuid id PK
        uuid tenant_id "null = system"
        text code
        text category
        uuid energy_carrier_id FK
    }
    KPI_DEFINITION {
        uuid id PK
        uuid tenant_id "null = system"
        text code
        text unit
        jsonb formula
    }
```

## 5. Measurement concepts

### 5.1 Reading types

| `reading_type` | Meaning | Example | How analytics uses it |
|---|---|---|---|
| `cumulative` | Monotonic register value (with rollover) | Energy meter kWh register, totaliser on a flow meter | **Never summed.** Interval consumption = `reading[t] − reading[t−1]`, with rollover (`rollover_value`), meter replacement and reset handling. Derived values are stored as interval measurements with `source_type = calculated`. |
| `interval` | Quantity consumed or produced during `[ts, ts + interval)` | 15-min kWh from AMI, daily tonnes from a production report, monthly fuel delivery | Summed over periods |
| `instantaneous` | Momentary value | kW demand, temperature, pressure, power factor | Averaged, min/max, time-weighted. Not summed. |
| `event` | Discrete state change | Kiln start/stop, machine fault | Run-hours and availability calculations |

All timestamps are UTC instants. An interval reading is stamped at the **start** of its interval. Daily records are stamped at local midnight of the facility's time zone.

### 5.2 Units and energy conversion

- Each `MeasurementPoint` has one canonical unit. The ingestion layer converts incoming values (for example MWh → kWh, or litres → m³) using `Unit` factors.
- **Physical quantity → energy:** fuels are recorded in their physical unit (t, L, m³, kg) and converted to kWh with the facility's effective-dated `CarrierProperty(ncv)`. If a facility has no override, the carrier default is used. The prototype's hard-coded `kwhPerUnit` factors become those defaults.
- Energy totals are always **final energy at the reporting boundary** (§5.3). Primary energy and CO₂ factors can be added as further carrier properties later.

### 5.3 Site boundary and double counting

Textile, steel and food plants generate **internal utilities**. A gas boiler produces steam, and compressors turn electricity into compressed air. Summing every meter would count the same energy twice.

- `EnergyCarrier.category` distinguishes `purchased` (electricity, coal, gas, diesel…), `renewable_onsite` (solar PV) and `internal` (steam, hot water, compressed air, thermal oil).
- `MeasurementPoint.boundary = site_incoming` marks meters at the facility boundary. **Facility energy totals sum only boundary points of non-internal carriers.**
- Internal-carrier points (for example steam to the dyeing house) are used for **process allocation and process KPIs** (such as MJ steam per kg fabric dyed), never added to site totals.

### 5.4 Provenance and quality

| `source_type` | Meaning |
|---|---|
| `meter` | Read from a device or gateway (Stage 6) |
| `import` | From an uploaded `.xlsx` or `.csv` file (MVP). |
| `manual` | Entered in a form |
| `calculated` | Derived by the platform (cumulative → interval, allocations) |
| `estimated` | Gap-filled or modelled (e.g. electricity modelled from process output, as in the demonstration data) |
| `simulated` | Synthetic data for demonstrations (e.g. hourly shape from daily totals). Always labelled in the UI. |

`quality`: `good`, `suspect` (failed validation, kept), `missing` (explicit gap), `replaced` (superseded by a corrected value).

## 6. KPI definitions

A KPI is **data, not code**. One engine in the `analytics` module evaluates every KPI.

### 6.1 Formula model

The formula is a small, whitelisted JSON expression tree. It is never evaluated as a string, so there is no `eval` and no SQL injection surface. Supported node types:

- `metric`: sum, average, min, max or last of a metric at a scope, optionally filtered by product or energy carrier
- `ratio`: numerator ÷ denominator, **ratio of sums**, never an average of ratios
- `weighted_average`: e.g. specific heat consumption weighted by clinker output
- `sum`, `difference`, `constant` and `convert` (unit) for composite KPIs

Scope resolution: `self` (the assignment's process or equipment), `self_and_descendants`, or `facility`. Units are computed from the operands and checked against the definition's declared unit at save time.

**Validation limits (MVP).** On save, a formula must have depth at most 6 and at most 50 nodes, no cycles and no KPI-on-KPI references, and it references measurements and metrics only. The full rules are in the [architecture overview §6.2](architecture-overview.md).

### 6.2 Examples

**Cement: specific electricity consumption (kWh per tonne of cement)**

```json
{
  "code": "sec_electricity_per_product",
  "name": "Specific electricity consumption",
  "unit": "kWh/t",
  "direction": "lower_is_better",
  "scopeLevels": ["facility", "process"],
  "formula": {
    "type": "ratio",
    "numerator":   { "type": "metric", "metric": "energy.electricity", "agg": "sum", "scope": "self_and_descendants" },
    "denominator": { "type": "metric", "metric": "production.output",  "agg": "sum", "scope": "facility",
                     "filter": { "productTemplate": ["cement.opc", "cement.ppc"] }, "unit": "t" }
  }
}
```

**Cement: kiln specific heat consumption (kcal per kg clinker)**

```json
{
  "code": "kiln_specific_heat",
  "name": "Specific heat consumption",
  "unit": "kcal/kg",
  "direction": "lower_is_better",
  "scopeLevels": ["process"],
  "formula": {
    "type": "ratio",
    "numerator":   { "type": "metric", "metric": "energy.thermal_fuel", "agg": "sum", "scope": "self", "unit": "kcal" },
    "denominator": { "type": "metric", "metric": "production.output", "agg": "sum", "scope": "self",
                     "filter": { "productTemplate": ["cement.clinker"] }, "unit": "kg" }
  }
}
```

**Textile: electricity per kg of fabric**, which is the same formula type with different configuration

```json
{
  "code": "sec_electricity_per_kg_fabric",
  "name": "Electricity per kg fabric",
  "unit": "kWh/kg",
  "direction": "lower_is_better",
  "scopeLevels": ["facility", "process"],
  "formula": {
    "type": "ratio",
    "numerator":   { "type": "metric", "metric": "energy.electricity", "agg": "sum", "scope": "self_and_descendants" },
    "denominator": { "type": "metric", "metric": "production.output", "agg": "sum", "scope": "facility",
                     "filter": { "productTemplate": ["textile.finished_fabric"] }, "unit": "kg" }
  }
}
```

**Textile: steam per kg dyed fabric** (internal carrier, process KPI)

```json
{
  "code": "steam_per_kg_dyed",
  "name": "Steam per kg dyed fabric",
  "unit": "kg/kg",
  "direction": "lower_is_better",
  "scopeLevels": ["process"],
  "formula": {
    "type": "ratio",
    "numerator":   { "type": "metric", "metric": "energy.steam",      "agg": "sum", "scope": "self", "unit": "kg" },
    "denominator": { "type": "metric", "metric": "production.output", "agg": "sum", "scope": "self", "unit": "kg" }
  }
}
```

Generic KPIs (`sec_electricity_per_product`, `energy_cost_per_unit`, `process_energy_share`, `utilisation`) are **universal** (no industry template) and reused everywhere. Industry-specific KPIs (`kiln_specific_heat`) reference an industry template so the setup wizard suggests them.

## 7. Sample industry configurations

Benchmark figures are indicative ranges for context only. They must be reviewed by domain experts before use with customers.

### 7.1 Cement (from the demonstration prototype)

| Process template | Typical output metric | Unit | Typical equipment categories | Typical KPIs |
|---|---|---|---|---|
| Crushing | Crushed limestone | t | Crusher, belt conveyor | kWh/t crushed |
| Raw milling | Raw meal | t | Vertical roller mill / ball mill, separator, ID fan | kWh/t raw meal |
| Coal milling | Ground coal | t | Coal mill, fan | kWh/t coal |
| Kiln / pyroprocessing | Clinker | t | Rotary kiln, preheater, cooler, fans | kWh/t clinker; kcal/kg clinker |
| Cement milling | Cement (OPC, PPC…) | t | Ball mill, roller press, separator | kWh/t cement |
| Packing & dispatch | Packed cement | t | Rotary packer, conveyors | kWh/t packed |

Products: clinker (intermediate), OPC, PPC. Plant KPI: kWh/t cement.

### 7.2 Textile

| Process template | Typical output metric | Unit | Typical equipment categories | Typical KPIs |
|---|---|---|---|---|
| Spinning | Yarn | kg | Blow room, carding, draw frame, ring frame, open-end rotor, winding | kWh/kg yarn |
| Weaving / Knitting | Greige fabric | m or kg | Air-jet / rapier loom, circular knitting machine, compressors | kWh/kg fabric (or kWh/m); compressed-air use |
| Dyeing | Dyed fabric / yarn | kg | Jet / jigger / package dyeing machine, boiler | kWh/kg; steam kg/kg; water L/kg |
| Printing | Printed fabric | m | Rotary / digital printer, dryer | kWh/m; thermal MJ/m |
| Finishing | Finished fabric | kg or m | Stenter, calender, sanforiser, dryer | Thermal MJ/kg; kWh/kg |
| Packaging | Packed goods | pcs or kg | Folding, baling, wrapping | kWh/unit |

Energy carriers commonly needed: electricity, natural gas or coal or biomass (boiler fuel), **steam** and **hot water** (internal), **compressed air** (internal). Products: yarn, greige fabric, finished fabric and garments, with output in kg, m or pieces. **The production unit differs per process**, which is why units belong to metrics and points rather than to the industry.

## 8. Domain events

Events are published through the `DomainEventPublisher` port. In the MVP, handlers run in-process right after the transaction commits, with no broker ([ADR-0001](decisions/ADR-0001-mvp-background-processing.md)). Handlers only maintain derived data that can be recomputed.

| Event | Raised by | Consumed by |
|---|---|---|
| `FacilityCreated` | organization | processes (offer template instantiation) |
| `ProcessCreated` / `ProcessArchived` | processes | analytics (KPI assignments), UI caches |
| `MeasurementPointChanged` | equipment | energy (re-derivation if the multiplier changed) |
| `MeasurementRecorded` / `MeasurementsCorrected` | energy | analytics (invalidate cached figures for affected periods). File imports (MVP) raise `ImportBatchCommitted` after their transaction commits, and an in-process handler recomputes affected KPI periods. |
| `KpiValuesRecalculated` | analytics | reporting, alerting (later) |
| `RecommendationStatusChanged` | auditing | analytics (savings tracking) |

## 9. Invariants

1. Every tenant-owned entity has the same `tenant_id` as every tenant-owned entity it references (enforced by composite foreign keys).
2. A measurement point measures exactly one metric in exactly one canonical unit. Changing the unit requires a new point.
3. Cumulative readings are never aggregated directly.
4. Facility energy totals include only `site_incoming` points of non-`internal` carriers.
5. Ratio KPIs are computed as Σ numerator ÷ Σ denominator over the period, and periods with a zero denominator yield *no value* rather than zero.
6. Values with `source_type` of `estimated` or `simulated` are never shown as measured or live data.
7. Templates are never mutated in place once published. Changes create a new version.
8. Processes, equipment and points with data are archived, never hard-deleted.
9. Access is granted per facility through `user_facility_access` rows. A facility belongs to exactly one company and one tenant. VIEWER access never includes write permission.
