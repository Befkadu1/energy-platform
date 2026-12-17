# ADR-0005: Runtime translation catalogues for localisation

| | |
|---|---|
| **Status** | Accepted (decided by the product owner, 2026-12-17; decision D-03) |
| **Date** | 2026-12-17 |
| **Related** | [Ethiopia pilot requirements](../requirements/ethiopia-pilot-requirements.md) §1 · [AD-14](../architecture-overview.md) · [ADR-0004](ADR-0004-authentication-jwt-oidc-ready.md) · issue M2-12 |

## Context

The pilot needs an English UI now and an Amharic UI later. The platform must not need a separate frontend build for each language. A build per language doubles the release steps, makes it harder to test one language against another, and makes a language change a deployment.

## Decision

1. **One frontend build serves every language.** The text comes from translation catalogues loaded at runtime, one per language (`en` now, `am` later). The build does not produce per-language output.
2. **English is the source and the fallback.** Every key must exist in English. If a key is missing in another language, the English text is shown. Once a second language exists, a test fails when that language is missing a key that English has.
3. **Language is a user preference**, with a tenant-level default from configuration. The UI language never changes stored data, and no stored value is translated.
4. **Numbers, dates and currency use the `Intl` API** with the configured locale, currency and the facility time zone (AD-14). Dates are shown in the Gregorian calendar in the MVP (D-10).
5. **Catalogue format:** flat keys with plain text and named parameters, for example `"energy.total": "Total energy ({unit})"`. No HTML inside catalogues.
6. **The backend returns error codes, not translated messages.** The error envelope (M1-06) carries a `code`, and the frontend maps it to catalogue text. The backend therefore needs no translations.
7. **Implementation choice, made in M2-12.** The recommended option is a small in-house service: a signal-based loader plus a catalogue lookup, with no new dependency. The alternative is a runtime library such as `@ngx-translate/core`. That is worth adopting only if plural rules or complex selection rules become necessary. Whichever is chosen, the choice is explained in the pull request, as CLAUDE.md requires for new dependencies.

## Prerequisites for Amharic (not in the MVP)

- Ethiopic font coverage is checked in the target browsers (open question Q-03).
- A native speaker reviews the translations.
- Layouts are checked for longer text, because Amharic strings are often longer than English.
- Amharic plural and selection rules are confirmed before any plural keys are added.

## Consequences

**Positive**

- One build, one test suite, one deployment. A new language is a catalogue file.
- Changing the language does not require a deployment.

**Negative / accepted risks**

- Every user-visible string must go through the catalogue. A review rule and the lint work in M2-09 must catch hardcoded text in generic components.
- Runtime catalogues add a small loading step at startup. The catalogues are small, so the cost is low.

## Alternatives considered

| Option | Why not |
|---|---|
| Angular build-time i18n, one build per locale | Requires a separate build and deployment per language. Rejected by the product owner (D-03). |
| Backend-translated messages | Splits the translation work across the API and the UI, and makes the API language-dependent. |
