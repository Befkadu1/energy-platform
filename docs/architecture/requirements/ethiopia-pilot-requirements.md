# Ethiopia pilot requirements

| | |
|---|---|
| **Status** | Accepted for the pilot scope (product owner, 2026-12-17). Hosting location is open. |
| **Date** | 2026-12-17 |
| **Related** | [Architecture overview](../architecture-overview.md) §4 (AD-14, AD-15) · [Database design](../database-design.md) · [Roadmap proposal](../roadmap-proposal.md) |

These requirements define the first customer pilot in Ethiopia. They are **configuration choices**, not hardcoded behaviour. The product must support other languages, currencies and time zones without code changes.

## 1. Pilot requirements

| Topic | Requirement for the pilot | How it is implemented |
|---|---|---|
| UI language | **English** | Runtime translation catalogues, one build for all languages ([ADR-0005](../decisions/ADR-0005-runtime-translation-catalogues.md)). Language is a user preference with a tenant default. |
| Future language | **Amharic** (Ethiopic script, left-to-right) | Must be addable as a message catalogue. Font coverage is checked before the Amharic UI is shipped (open question Q-03). |
| Currency | **Ethiopian Birr (ETB)** | Configured per tenant and per facility. The current `CURRENCY` constant in `src/app/config/currency.config.ts` is replaced by configuration (issue M2-12). |
| Time zone | **Africa/Addis_Ababa (UTC+3, no daylight saving time)** | Each facility has an IANA time zone. The pilot facilities are set to this zone. |
| Primary pilot industry | **Cement manufacturing** | Cement is a configured industry template (Crusher, Raw Mill, Coal Mill, Kiln, Cement Mill, Packing). |
| Secondary demonstration industry | **Textile manufacturing** | Textile is a second template, with synthetic demonstration data. |
| Single sign-on | **Not required for the MVP** | Built-in authentication, see [ADR-0004](../decisions/ADR-0004-authentication-jwt-oidc-ready.md). |
| Hosting location | **Open. Required before any customer data is stored in production** (D-01, issue M8-01). Development and the demo environment are not blocked | Deployment is Docker Compose, so the target location does not change the application. |

## 2. Time handling rules

These rules apply to every module.

1. **Store timestamps in UTC** (`timestamptz`). Never store local wall-clock times as the source of truth.
2. **Convert for display** using the facility's configured time zone, not the browser's time zone. This keeps the reports consistent for everyone who looks at the same facility.
3. **Reporting periods** (day, week, month) are evaluated in the facility's local time zone. For example, "July 2026" starts at 2026-07-01 00:00 in Africa/Addis_Ababa, which is 2026-06-30 21:00 UTC.
4. **Manual entry** takes a date and time in the facility's local time zone. The API converts it to UTC on receipt.
5. **Time zones are data.** Code must not contain `Africa/Addis_Ababa` or `+03:00`. The pilot values live in the facility and tenant configuration.

## 3. Currency and number formatting rules

1. **Amounts are stored in the currency of the tenant or facility**, with the currency code next to the amount. Conversion between currencies is out of scope for the MVP.
2. **Currency code and symbol come from configuration.** The display format (position of the symbol, decimal separator, grouping) is configured per locale.
3. **Energy prices are illustrative until a customer provides real tariffs.** Every price is flagged `is_illustrative = true` (domain model and database design) and labelled in the UI.

## 4. Scope boundaries

Not in scope for the pilot. Adding any of these needs a decision first.

- Amharic UI on day one. English only; Amharic is a later milestone once font and translation are confirmed.
- SSO and external identity providers.
- Multi-currency conversion and exchange rates.
- Ethiopian (Ge'ez) calendar for dates and reports, and the Ethiopian fiscal year (July to June). See open question Q-04.
- Regulatory reports in any specific format. No format is specified in the documents. See Q-05.

## 5. Open questions for the customer and the team

| # | Question | Why it matters | Blocks |
|---|---|---|---|
| Q-01 | Where may the data be hosted (country, provider, data-residency obligations)? | **Open.** Blocks production use only (D-01). Investigation started: [data-residency-investigation.md](data-residency-investigation.md) | M8-01 |
| Q-02 | Do the pilot customers need Ethiopian calendar dates in the UI or reports? | **Decided for the MVP: Gregorian dates** (D-10, D-14). Ethiopian calendar display is deferred | M6-07 |
| Q-03 | Which Amharic font and translation process will be used? | Needed before the Amharic UI | Amharic milestone (not in the MVP plan) |
| Q-04 | Are monthly reports aligned to the Gregorian month or the Ethiopian fiscal year? | **Decided for the MVP: Gregorian months** (D-10). The Ethiopian fiscal year is deferred | M6-07 |
| Q-05 | Is there a required report format or regulatory template? | **Partly decided:** CSV, with the contents in the roadmap (D-10). **Open:** any regulatory template | M6-07 |
| Q-06 | Who provides real energy tariffs, and may they replace the illustrative prices? | Cost figures stay illustrative until then | M4-14 |
| Q-07 | Is the reference spreadsheet for KPI validation available? | Needed for the acceptance tests | M4-16, M6-04 |
| Q-08 | Do we have permission to use real company data in demonstrations? | **Decided: no permission on record.** Demonstrations use fictional data ([ADR-0006](../decisions/ADR-0006-demonstration-data-and-repository-privacy.md)) | M2-01 |
