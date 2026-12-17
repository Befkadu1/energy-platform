# ADR-0006: Demonstration data and repository privacy

| | |
|---|---|
| **Status** | Accepted (decided by the product owner, 2026-12-17; decision D-02). History: **Option A, keep history unchanged** (decided 2026-12-17; D-18) |
| **Date** | 2026-12-17 |
| **Related** | [Database design](../database-design.md) §7 · [Ethiopia pilot requirements](../requirements/ethiopia-pilot-requirements.md) · issues M2-01, M2-10, M8-02 |

## Context

The repository is public. The prototype was built around demonstration data from a real Ethiopian cement company, and the company's name appears throughout the code and documentation. The data is derived from that company's internal Daily Production Report workbook, which was not published by the company. We do not have permission to use the company's name or data.

## Decision

1. **Demonstration data is fictional or anonymised.** It must not name the source company or any other real company, facility or person. It must not reproduce figures from the source company's workbook.
2. **Real data is used only with explicit written permission** from the company. That permission is recorded in this ADR. None is recorded today.
3. **No generator reads a real workbook.** `tools/extract_dpr.py` is replaced by a generator for fictional data, or removed (M2-01).
4. **No real names, figures or source files are committed.** This applies to code, tests, fixtures, comments and documentation.
5. **Renaming applies to files as well as text.** File names that carry the company name are renamed in M2-01.

## Current state (assessment, 2026-12-17)

**In the current tree**

- The company name appears in 15 files, 48 occurrences in total. These include source code, mock data, tooling, the README and the architecture documents.
- A generated data file holds daily production and energy values for July 2017 to June 2018, derived from the workbook. It is the largest exposure. It was added in the prototype commit `0ec95a9`.

**In the Git history** (all commits on `main`, checked by search)

- The company name appears in four commits: `0ec95a9` (prototype), `0602267`, `d1de7e3` and a local checkpoint commit `4c95170`.
- The generated data file appears only in `0ec95a9` and its later versions.
- No PDF, spreadsheet or other document file has ever been committed.
- Pattern searches for credentials and tokens found nothing relevant (two false positives: a workflow permission and a package name).
- No local user paths appear in the history.

**On the remote**

- The remote `origin` has only `main`, so the public history is the `main` history.
- The local checkpoint refs under `refs/t3/` are not on the remote. They must not be pushed. Push only `main`, using explicit refspecs.

## Options for the history (decision D-18)

| Option | What it does | Consequences |
|---|---|---|
| **A. Keep the history** | Remove the name and figures from the current tree (M2-01) | Quick, non-destructive. The company name and the figures stay visible in old commits. |
| **B. Rewrite the history** | Use `git filter-repo` to remove the data file and replace the name in every commit, then force-push `main` | Removes the content from the branch. Destructive: commit hashes change. Anyone with a clone keeps old copies. Forks and GitHub's cached views may keep the old objects until support is asked to purge them. Needs explicit approval and coordination with anyone who has cloned the repository. |

**Decision (2026-12-17): Option A.** The product owner decided to keep the public history unchanged. Option B is not approved, and public Git history is not rewritten.

**Earlier recommendation (superseded by the decision above).** If written permission is obtained, option A is sufficient. If it is not, option B is the only way to remove the content from the repository's history. I recommend B, but only with your explicit approval for each destructive step. Until then, make no further pushes of earlier history.

## Implementation status (2026-12-17)

- **Current tree cleaned.** The source company's name is removed from code, mock data, tooling, the README and the architecture documents. `tools/extract_dpr.py` and `src/app/mock-data/ncsc-dpr-2017-18.data.ts` are deleted.
- **Generator.** `tools/generate_demo_data.py` (standard library only, fixed seed, period 2017-07-01 to 2018-06-30, illustrative parameters) writes `src/app/mock-data/demo-plant-daily.data.ts`. It reads no workbook.
- **Renamed identifiers.** `demo-cement` and `demo-cement-plant` replace the old ids, `DEMO_SOURCE_STATUS` replaces the old source-status export, and `buildDemoAudits` and `buildDemoPlantDays` replace the old builders.
- **Verification.** `npm run test:ci` passed (4 files, 13 tests). `npm run build:gh-pages` completed.
- **History unchanged.** The name still appears in the commits listed above. D-18 is decided (Option A, history kept). Nothing has been committed or pushed for this change.
- **Open.** The 2017/18 period and the electricity parameters are illustrative. Confirm whether another period is wanted.

## Consequences

- All new demonstration data is fictional. The demo tenants (M2-10, M8-02) use fictional names and generated figures, labelled as simulated.
- New documents refer to "the source company", not by name, from the date of this ADR.
- The decision on history (D-18) is independent of development. Development can continue on the current tree.
