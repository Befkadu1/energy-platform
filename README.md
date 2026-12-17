# Industrial Energy Platform – frontend prototype

A frontend-only demonstration of an industrial energy management and energy auditing SaaS platform, built for
customer conversations with manufacturing companies. The first demonstration industry is **cement manufacturing**.

> **Demonstration data.** All figures are **fictional**, generated for a hypothetical cement plant
> (fiscal year Jul 2017 – Jun 2018). They are not measured data, and the application is **not** connected to any
> factory. Energy costs use **illustrative prices in ETB – not actual purchase prices**.

## Features

| Section | Route | What it shows |
|---|---|---|
| Energy overview | `#/overview` | KPIs (electricity, total energy, cost, production, intensity, target, savings potential, kiln heat), daily/monthly/trend charts, source breakdown, energy vs production, intensity trend |
| Energy consumption | `#/energy` | Source catalogue (11 sources, "Not metered at this site" where no data), costs, daily/monthly trends, source comparison, history table with CSV export, illustrative price list |
| Production analytics | `#/production` | Cement/clinker output, product mix, trends vs plan, monthly kWh/t, output by process |
| Process monitoring | `#/processes` | Per-process electricity, share, output, kWh/t vs indicative benchmark, drill-down per process |
| Energy audits | `#/audits` | Audit programme and status, findings with data-derived evidence, recommendations, savings, payback, action status (editable for the session) |
| Factory TV display | `#/tv` | Full-screen high-contrast display with rotating views; hourly chart is a labelled *simulated hourly profile* |

TV display options: `#/tv?rotate=30` (seconds, `0` = no rotation) · `#/tv?view=processes` · `#/tv?date=2018-05-31`.

## Tech stack

Angular 22 (standalone components, signals, zoneless) · Angular Material 22 (Material 3 tokens) · Apache ECharts 6 via
ngx-echarts 22 (lazy-loaded, tree-shaken) · SCSS · Vitest.

## Run locally

```bash
npm install
npm start          # http://localhost:4200
npm run test:ci    # unit tests (calculations and mock-data consistency)
npm run build      # production build in dist/energy-platform/browser
```

Node 22.22+, 24.15+ or 26+ is required by Angular 22.

## Project structure

```
src/app/
  config/            demo period, branding, currency, energy-source catalogue, illustrative prices,
                     chart palette, industry profiles (cement.profile.ts)
  models/            tenant, industry profile, energy, plant, audit types
  mock-data/         fictional demonstration dataset (generated) + electricity model + tenants + audits
  services/          abstract services (EnergyService, ProductionService, ProcessService, AuditService,
                     TenantService) with Mock* implementations – see providers.ts
  core/              layout shell, navigation, tenant/facility context, reporting-period filter
  shared/            KPI card, chart card, status chip, target meter, segmented bar, chart builders, utils
  features/          dashboard, energy-consumption, production, processes, energy-audits, factory-display
tools/generate_demo_data.py  generates the fictional demonstration dataset (standard library only, fixed seed):
                             python3 -I tools/generate_demo_data.py > src/app/mock-data/demo-plant-daily.data.ts
```

### Things you are likely to change

| What | Where |
|---|---|
| Data period / "latest day" used by filters and the TV display | `config/demo.config.ts` (`referenceDate`, `dataCoverage`) |
| Illustrative energy prices (ETB) | `config/energy-prices.config.ts` |
| Energy sources, units and conversion factors | `config/energy-sources.config.ts` |
| Which sources are metered at the demo site | `mock-data/facility-energy-sources.mock.ts` |
| Targets (kWh/t, kcal/kg, planned daily output) | `mock-data/tenants.mock.ts` |
| Processes, outputs, benchmarks for an industry | `config/industry-profiles/*.profile.ts` |
| Audit records and recommendations | `mock-data/audits.mock.ts` |

## How the mock data is built

* **Production** (daily, 365 days) comes from the workbook's *Daily* sheet: crushing, raw meal, ground coal, clinker,
  cement by mill and product (OPC/PPC), packing, dispatch, kiln coal and kiln heat consumption (kcal/kg clinker).
* **Electricity** is not recorded daily in the workbook. It is modelled per section as
  *output × kWh/t* using the section kWh of the daily report of 19 Jul 2017, plus standby load on idle hours and small
  deterministic variation (`mock-data/electricity-model.ts`). Result: ≈ 123 GWh/yr, ≈ 113 kWh/t cement.
* **Thermal energy** = kiln coal (t) × 6,000 kcal/kg, the heating value stated in the report.
* Energy intensity = plant electricity (kWh) ÷ cement produced (t) for the same plant boundary and period.
  Process intensities use each process's own output (raw meal, clinker, ground coal, cement…).
* Audit savings are estimated against the FY 2017/18 mock baseline, so audits and dashboards stay consistent.

## Connecting a backend later

Components only depend on the abstract services in `src/app/services`. Implement `HttpEnergyService` etc. against
the future API and swap the providers in `services/providers.ts`. Every query already carries
`companyId` + `facilityId` + date range (`PlantQuery`), matching a multi-tenant backend design.
Authentication, roles and tenant isolation are **not** implemented in this prototype.

## Target architecture

The production platform is designed to be **industry-agnostic**. Cement is only the first demonstration industry, and textile is the second.
See [`docs/architecture/`](docs/architecture/):

* [Architecture overview](docs/architecture/architecture-overview.md): decisions, layers, modules, gap analysis
* [Domain model](docs/architecture/domain-model.md): templates vs tenant resources, measurements, KPI definitions
* [Access control](docs/architecture/access-control.md): the three MVP roles, the access-control matrix, backend enforcement and TV device pairing
* [Database design](docs/architecture/database-design.md): PostgreSQL schema, multi-tenancy and RLS, the TimescaleDB decision
* [Implementation roadmap](docs/architecture/implementation-roadmap.md): staged plan, starting with Nx and a generic frontend
* [ADR-0001: no message broker in the MVP](docs/architecture/decisions/ADR-0001-mvp-background-processing.md): synchronous processing, block diagrams, triggers for BullMQ/Redis, MQTT and RabbitMQ

## Deploy to GitHub Pages

1. Push this repository to GitHub (e.g. `energy-platform`).
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow `.github/workflows/deploy.yml` runs the tests, builds with
   `--base-href /<repository-name>/` and publishes to `https://<username>.github.io/<repository-name>/`.

Hash routing (`withHashLocation()`) keeps deep links such as `…/energy-platform/#/tv` working without server rewrites.
To build locally for the same path: `npm run build:gh-pages`.
