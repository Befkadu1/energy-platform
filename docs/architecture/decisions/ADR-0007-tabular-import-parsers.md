# ADR-0007: Parsers for `.xlsx` and `.csv` import

| | |
|---|---|
| **Status** | Proposed, selected on measured evidence (2026-12-17). **This overrides the ExcelJS recommendation in the earlier draft.** Awaiting product-owner confirmation |
| **Date** | 2026-12-17 |
| **Related** | [ADR-0001](ADR-0001-mvp-background-processing.md) amendment · [Architecture overview](../architecture-overview.md) §8.1 (AD-16, AD-20) · [Issue breakdown](../issue-breakdown.md) M7-02 · benchmark in [`tools/import-parser-benchmark`](../../../tools/import-parser-benchmark/README.md) |

## Context

The MVP imports two formats (AD-16): Excel `.xlsx`, the common factory format, and CSV, which meters, historians and other systems export. Both use the same synchronous workflow: parse, validate, preview and confirm (ADR-0001). Only parsing differs between formats.

The uploaded file is untrusted. An `.xlsx` file is a zip archive of XML, so a small file can expand to a much larger one.

## Decision

1. **`.xlsx` is read with `read-excel-file` 9.3.29**, pinned exactly. Its `readSheet` reads one sheet by name or index, which the mapping template needs.
2. **`.csv` is read with `csv-parse` 7.0.3**, pinned exactly.
3. **Both sit behind one port,** `TabularFileReader`, declared in the energy application layer (AD-17). The port returns the same plain structure for both formats: rows, each with its spreadsheet row number and cell values (text, number, boolean, date or empty). Adapters live in `libs/infrastructure/file-parsing`: `XlsxTabularReader` and `CsvTabularReader`.
4. **Everything after parsing is format-neutral:** mapping templates, validation, preview, staging rows, confirmation and the error report.
5. **Format is detected from content** (zip signature for `.xlsx`, UTF-8 text for `.csv`), not from the file name alone.
6. **Parsing rules for both formats** (tests in M7-02 and M7-10):
   - A formula cell contributes only its cached result. Formulas are never computed.
   - External links are never followed. No parser in the selected set opens network connections (source check, see below).
   - An `.xlsx` is refused if its unpacked size exceeds a configurable bound. The bound is checked on the archive's directory before the sheet is parsed.
   - The row limit (5,000 data rows) is enforced in the adapter, and the file size limit (5 MB) is checked before parsing. Both are configuration values (D-05).
   - A `.csv` must be UTF-8. A byte-order mark is allowed. Other encodings are refused. The delimiter (comma or semicolon) comes from the mapping template.
   - **Date cells are wall-clock values.** The adapter reads the date components and applies the facility's time zone (AD-14). It must not convert through the machine's local time zone (see the measured finding below).

## Measured evidence (M7-02, 2026-12-17)

Environment: Node 24.24.0 (AD-10), macOS arm64, Europe/Stockholm local time zone. Each parser ran in its own process, three times. Times include loading and extracting all cells. Memory is the peak resident size of the process. The baseline process with no parser loaded was 47.8 MB.

Fixtures are fictional and generated from a fixed seed (`tools/import-parser-benchmark`). "At limit" means 5,000 data rows and under 5 MB. The wide layout has 150 point columns, and the long layout has 5 columns.

| File | Size | Parser | Median ms | Peak RSS MB (median / max) | Rows | Result |
|---|---|---|---|---|---|---|
| wide-limit.xlsx (at limit) | 4.51 MB | **read-excel-file** | **345** | **235 / 236** | 5,001 | ok |
| wide-limit.xlsx | 4.51 MB | ExcelJS 4.4.0 | 834 | 544 / 569 | 5,001 | ok |
| wide-limit.xlsx | 4.51 MB | SheetJS `xlsx` 0.18.5 | 1,029 | 470 / 471 | 5,001 | ok |
| long-limit.xlsx | 0.12 MB | read-excel-file | 46 | 80 / 81 | 5,001 | ok |
| long-limit.xlsx | 0.12 MB | ExcelJS | 120 | 124 / 124 | 5,001 | ok |
| long-limit.xlsx | 0.12 MB | SheetJS | 119 | 108 / 108 | 5,001 | ok |
| wide-over-limit.xlsx (2× limit) | 9.01 MB | read-excel-file | 681 | 392 / 394 | 10,001 | ok |
| wide-over-limit.xlsx | 9.01 MB | ExcelJS | 1,654 | 756 / 776 | 10,001 | ok |
| wide-over-limit.xlsx | 9.01 MB | SheetJS | 2,072 | 718 / 726 | 10,001 | ok |
| expansion-unpacked-heavy.xlsx | 1.65 MB (22 MB unpacked) | read-excel-file | 354 | 298 / 309 | 150,001 | ok |
| expansion-unpacked-heavy.xlsx | 1.65 MB | ExcelJS | 789 | 694 / 703 | 150,001 | ok |
| expansion-unpacked-heavy.xlsx | 1.65 MB | SheetJS | 718 | 306 / 313 | 150,001 | ok |
| wide-limit.csv (at limit) | 4.92 MB | **csv-parse** | **96** | **120 / 120** | 5,001 | ok |
| wide-limit.csv | 4.92 MB | papaparse 5.7.2 | 24 | 92 / 93 | **5,002** | ok, extra empty row |
| long-limit.csv | 0.21 MB | csv-parse | 10 | 60 / 60 | 5,001 | ok |
| long-limit.csv | 0.21 MB | papaparse | 3 | 52 / 52 | 5,002 | ok, extra empty row |
| wide-limit-semicolon.csv | 4.92 MB | csv-parse (`;`) | 96 | 120 / 120 | 5,001 | ok |

**Formula test (`formulas.xlsx`).** All three `.xlsx` parsers returned the cached results (6, 12, 18…) and did not recompute formulas.

**Date test.** For a cell holding 2017-07-02 06:00 wall-clock time, ExcelJS and read-excel-file both returned `06:00Z`, which keeps the wall-clock value. SheetJS returned `04:00Z`, because it converted the naive date through the local time zone (CET here). **This is the finding that requires the adapter to use wall-clock components and not `new Date()` conversions from parser output.** It applies to any parser.

**Memory.** Peak memory grows roughly linearly with file size: about 100 to 120 times the file size for ExcelJS and SheetJS, and about 50 times for read-excel-file. At the 5 MB limit, read-excel-file peaks at about 235 MB and ExcelJS at about 545 MB. Both are acceptable for one request in the MVP, but ExcelJS uses about 2.3 times as much.

**Row limit.** All three parsers load the whole sheet before the row count is known. The 150,001-row expansion file reached 298 MB (read-excel-file) and 694 MB (ExcelJS) before a row-limit check could run. So the adapter must enforce the row limit and the unpacked-size guard before the sheet is parsed, using the sheet's declared dimension or a streaming count. M7-02 confirms which of these the selected parser supports.

## Security and licence checks

**`npm audit`** on each candidate's pinned tree:

| Candidate (exact version) | Advisories | Notes |
|---|---|---|
| **read-excel-file 9.3.29 + csv-parse 7.0.3** (selected, 8 packages) | **0** | Clean |
| ExcelJS 4.4.0 | 1 high, 5 moderate | High: `unzipper` Zip Slip (≤ 0.12.4). The reader path that uses `unzipper` is the streaming reader, which the adapter does not call. The in-memory load path uses `jszip`. The advisory is still in the tree. The only automated fix is a downgrade to ExcelJS 1.7.0, which is a major version change. Moderate: `archiver`, `archiver-utils`, `glob`, `rimraf`, `uuid`, `zip-stream` (writer and CLI paths). |
| SheetJS `xlsx` 0.18.5 | 2 high | Prototype pollution (< 0.19.3) and ReDoS (< 0.20.2). The npm registry's latest version is 0.18.5, so these cannot be fixed by an npm upgrade. |
| papaparse 5.7.2 | 0 | Clean (CSV alternative) |

**Licences** (`read-excel-file` and `csv-parse` tree, 8 packages): MIT for seven packages (`read-excel-file`, `csv-parse`, `fflate`, `saxen`, `unzipper-esm`, `node-int64`, `worker-f`). `graceful-fs` 4.2.12 is BlueOak-1.0.0, a permissive licence.

ExcelJS's tree has two licence issues. `buffers` 0.1.1 has no licence field in its package metadata, and `jszip` 3.10.2 is dual-licensed (MIT or GPL-3.0-or-later). The application would use the MIT option, but this is one more point of review.

**Network.** A static search of each parser's package code found no network module (`http`, `https`, `net`, `fetch`) in ExcelJS or read-excel-file. SheetJS parses external-link parts, and it also makes no network calls. This is a source check only. A runtime test with a crafted external-link workbook is part of the adapter tests (M7-10).

## Why read-excel-file and csv-parse

- **`read-excel-file`** is the fastest and lightest `.xlsx` reader measured, roughly half the memory of ExcelJS and SheetJS at the limit. It has no advisories, its dependencies are MIT, and it supports reading one sheet by name. Its latest release was on 2026-12-16. **Risk:** it has one maintainer, so the project must pin the version and be ready to switch (see fallback).
- **`csv-parse`** is a well-maintained streaming CSV parser with explicit options for BOM, delimiter and column count. It returns exactly the rows in the file. papaparse is faster but returns an extra empty row for a trailing newline, and its defaults are looser, so it is not chosen.

**Fallback.** If read-excel-file fails the M7-10 fixtures or the adapter tests, the fallback is ExcelJS 4.4.0 (MIT) with an explicit exception recorded for the `unzipper` advisory. The shared port means only the `XlsxTabularReader` adapter changes.

## Alternatives considered

- **One library for both formats (SheetJS).** Rejected for now: its npm version has two unfixed high advisories, and its date handling converts through local time.
- **Hand-written parsers.** Rejected. A safe `.xlsx` reader means handling zip archives and XML, which is a large security surface.
- **Parsing in a worker or queue.** Rejected by ADR-0001. The limits do not need it.

## Consequences

- **Positive.** One workflow with two thin adapters. Paired fixtures (the same data as `.xlsx` and as `.csv`) must produce identical validation results. The selected set has no advisories and a small tree.
- **Negative.** `read-excel-file` has one maintainer. Memory scales with file size, so the file-size limit matters. Adapters must handle the trailing-newline difference and the date conversion.
- **Pinned versions:** `read-excel-file` 9.3.29 and `csv-parse` 7.0.3, in the root `package.json` with `--save-exact`. The application's `npm audit` is clean before and after the change (0 advisories).
