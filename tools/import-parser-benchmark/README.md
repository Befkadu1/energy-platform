# Import parser benchmark (ADR-0007, M7-02)

Measures the candidate `.xlsx` and `.csv` parsers on fictional, representative files. The results are summarised in [ADR-0007](../../docs/architecture/decisions/ADR-0007-tabular-import-parsers.md).

This folder is evaluation tooling. It is **not** part of the application. The application's own pinned dependencies are in the root `package.json`.

## Run

Use Node 24 LTS (AD-10). The results in ADR-0007 were produced with Node 24.24.0 on macOS arm64.

```sh
cd tools/import-parser-benchmark
npm ci                      # exact versions from package-lock.json
npm run generate            # writes fictional fixtures to ./fixtures (gitignored)
npm run benchmark           # runs each parser in its own process, three times; writes ./results (gitignored)
```

Peak memory comes from `/usr/bin/time -l`, which is macOS-specific. On Linux, replace it with `/usr/bin/time -v` and change the RSS parsing in `run-benchmark.mjs`.

## What is measured

- **Time** for loading the file and extracting every cell to a plain value (median of three runs).
- **Peak resident memory** of the whole process (median and maximum of three runs). The baseline process with no parser loaded is reported separately.
- **Correctness** on `formulas.xlsx`: formula cells must return cached results, and date cells must keep their wall-clock value.

## Data

All fixtures are generated from a fixed seed. Names, values and periods are fictional and illustrative (ADR-0006).
