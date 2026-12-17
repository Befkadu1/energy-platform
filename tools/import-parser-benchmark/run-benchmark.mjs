// Runs every parser on every fixture in a separate process, three times, and summarises the results.
// Peak memory comes from macOS `/usr/bin/time -l`. Output: results/results.json and a Markdown table on stdout.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const fixtureDir = process.argv[2] ?? 'fixtures';
const resultDir = process.argv[3] ?? 'results';
const REPEATS = 3;
const TIMEOUT_MS = 240000;

const matrix = [
  { file: 'wide-limit.xlsx', parsers: ['exceljs', 'read-excel-file', 'sheetjs'] },
  { file: 'long-limit.xlsx', parsers: ['exceljs', 'read-excel-file', 'sheetjs'] },
  { file: 'formulas.xlsx', parsers: ['exceljs', 'read-excel-file', 'sheetjs'] },
  { file: 'wide-over-limit.xlsx', parsers: ['exceljs', 'read-excel-file', 'sheetjs'] },
  { file: 'expansion-unpacked-heavy.xlsx', parsers: ['exceljs', 'read-excel-file', 'sheetjs'] },
  { file: 'wide-limit.csv', parsers: ['csv-parse', 'papaparse'] },
  { file: 'long-limit.csv', parsers: ['csv-parse', 'papaparse'] },
  { file: 'wide-limit-semicolon.csv', parsers: ['csv-parse', 'papaparse'] },
];

function runOnce(parser, filePath) {
  return new Promise((resolve) => {
    const args = ['-l', process.execPath, 'measure-one.mjs', parser, filePath ?? ''];
    const child = spawn('/usr/bin/time', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS);
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (code) => {
      clearTimeout(timer);
      const rssMatch = stderr.match(/(\d+)\s+maximum resident set size/);
      const peakRssMb = rssMatch ? Number(rssMatch[1]) / 1048576 : null;
      let parsed = null;
      try {
        parsed = JSON.parse(stdout.trim().split('\n').pop());
      } catch {
        parsed = null;
      }
      resolve({
        exitCode: code,
        peakRssMb: peakRssMb === null ? null : Number(peakRssMb.toFixed(1)),
        result: parsed,
        stderrTail: parsed ? null : stderr.slice(-300),
      });
    });
  });
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const summary = [];
const nodeVersion = process.version;

const baselineRuns = [];
for (let i = 0; i < REPEATS; i++) baselineRuns.push(await runOnce('baseline', null));
const baselineRss = median(baselineRuns.map((run) => run.peakRssMb));

for (const { file, parsers } of matrix) {
  const filePath = path.join(fixtureDir, file);
  const stat = await fs.stat(filePath);
  for (const parser of parsers) {
    const runs = [];
    for (let i = 0; i < REPEATS; i++) runs.push(await runOnce(parser, filePath));
    const ok = runs.every((run) => run.result && !run.result.error && run.exitCode === 0);
    const first = runs[0].result;
    summary.push({
      file,
      fileMb: Number((stat.size / 1048576).toFixed(2)),
      parser,
      ok,
      medianMs: ok ? median(runs.map((run) => run.result.ms)) : null,
      peakRssMb: median(runs.map((run) => run.peakRssMb)),
      peakRssMbMax: Math.max(...runs.map((run) => run.peakRssMb ?? 0)),
      rows: first ? first.rows : null,
      columns: first ? first.columns : null,
      error: ok ? null : (first && first.error) || runs[0].stderrTail,
      sample: first ? first.sample : null,
    });
    console.error(`done ${file} ${parser} ok=${ok}`);
  }
}

await fs.mkdir(resultDir, { recursive: true });
await fs.writeFile(path.join(resultDir, 'results.json'), JSON.stringify({ nodeVersion, baselineRssMb: baselineRss, summary }, null, 2));

console.log(`Node ${nodeVersion}. Baseline peak RSS (no parser loaded): ${baselineRss} MB (median of ${REPEATS})`);
console.log('| File | MB | Parser | OK | Median ms | Peak RSS MB (median / max) | Rows | Cols | Error |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const row of summary) {
  console.log(`| ${row.file} | ${row.fileMb} | ${row.parser} | ${row.ok ? 'yes' : 'no'} | ${row.medianMs ?? '-'} | ${row.peakRssMb} / ${row.peakRssMbMax} | ${row.rows ?? '-'} | ${row.columns ?? '-'} | ${row.error ? row.error.replace(/\|/g, '/').slice(0, 120) : ''} |`);
}
