// Generates fictional, deterministic fixtures for the M7-02 parser measurements.
// Usage: node generate-fixtures.mjs <outputDir> [pointColumns]
import fs from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';

const outDir = process.argv[2] ?? 'fixtures';
const pointColumns = Number(process.argv[3] ?? 40);
const LIMIT_ROWS = 5000;

// Small deterministic PRNG (mulberry32), so every run produces identical files.
function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = makeRandom(20170701);
const startTime = Date.UTC(2017, 6, 1, 0, 0); // fictional period start, illustrative
function timestampAt(index) {
  const date = new Date(startTime + index * 15 * 60 * 1000); // 15-minute readings
  return date.toISOString().slice(0, 16).replace('T', ' ');
}
const pointNames = Array.from({ length: pointColumns }, (_, i) => `PT-${String(i + 1).padStart(3, '0')}`);

// Wide layout: one row per timestamp, one column per point.
function wideRows(rowCount) {
  const rows = [['timestamp', ...pointNames]];
  for (let r = 0; r < rowCount; r++) {
    const values = pointNames.map(() => Math.round(random() * 100000) / 100);
    rows.push([timestampAt(r), ...values]);
  }
  return rows;
}

// Long layout: one row per reading.
function longRows(rowCount) {
  const rows = [['timestamp', 'point_code', 'value', 'unit', 'comment']];
  for (let r = 0; r < rowCount; r++) {
    rows.push([timestampAt(Math.floor(r / 4)), pointNames[r % 4], Math.round(random() * 10000) / 10, 'kWh', 'fictional']);
  }
  return rows;
}

async function writeXlsx(fileName, rows) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Readings');
  for (const row of rows) sheet.addRow(row);
  await workbook.xlsx.writeFile(path.join(outDir, fileName));
}

function toCsv(rows, delimiter = ',') {
  const quote = (value) => {
    const text = String(value ?? '');
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return rows.map((row) => row.map(quote).join(delimiter)).join('\n') + '\n';
}

async function writeCsv(fileName, rows, delimiter = ',') {
  await fs.writeFile(path.join(outDir, fileName), toCsv(rows, delimiter), 'utf8');
}

async function writeFormulaFixture() {
  // Formula cells with cached results, a date cell, and a text cell. The parsers must return cached results only.
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Formulas');
  sheet.addRow(['input', 'doubled', 'date', 'label']);
  for (let r = 2; r <= 6; r++) {
    sheet.getCell(`A${r}`).value = r * 3;
    sheet.getCell(`B${r}`).value = { formula: `A${r}*2`, result: r * 6 };
    sheet.getCell(`C${r}`).value = new Date(Date.UTC(2017, 6, r, 6, 0));
    sheet.getCell(`C${r}`).numFmt = 'yyyy-mm-dd hh:mm';
    sheet.getCell(`D${r}`).value = `row ${r}`;
  }
  await workbook.xlsx.writeFile(path.join(outDir, 'formulas.xlsx'));
}

async function writeExpansionFixture() {
  // Highly compressible content: a small file that unpacks to a large sheet.
  // Used to test the unpacked-size guard required by ADR-0007.
  const rows = [['timestamp', 'value', 'comment']];
  for (let r = 0; r < 150000; r++) rows.push(['2017-07-01 00:00', 0, 'x'.repeat(40)]);
  await writeXlsx('expansion-unpacked-heavy.xlsx', rows);
}

await fs.mkdir(outDir, { recursive: true });
await writeXlsx('wide-limit.xlsx', wideRows(LIMIT_ROWS));
await writeXlsx('long-limit.xlsx', longRows(LIMIT_ROWS));
await writeCsv('wide-limit.csv', wideRows(LIMIT_ROWS));
await writeCsv('long-limit.csv', longRows(LIMIT_ROWS));
await writeCsv('wide-limit-semicolon.csv', wideRows(LIMIT_ROWS), ';');
await writeXlsx('wide-over-limit.xlsx', wideRows(LIMIT_ROWS * 2));
await writeFormulaFixture();
await writeExpansionFixture();

for (const name of await fs.readdir(outDir)) {
  const stat = await fs.stat(path.join(outDir, name));
  console.log(`${name}\t${(stat.size / 1024 / 1024).toFixed(2)} MB`);
}
