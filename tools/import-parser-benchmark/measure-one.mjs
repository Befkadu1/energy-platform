// Parses one fixture with one parser and prints a JSON result on stdout.
// Usage: node measure-one.mjs <parser> <file>
// Parsers: baseline | exceljs | read-excel-file | sheetjs | csv-parse | papaparse
// Each run is a separate process, so the peak memory reported by run-benchmark.mjs belongs to one parse.
import fs from 'node:fs/promises';
import path from 'node:path';

const [, , parserName, filePath] = process.argv;
const fileName = path.basename(filePath ?? '');
const isSemicolon = fileName.includes('semicolon');
const delimiter = isSemicolon ? ';' : ',';

// Converts one parser's cell into a plain value. For formula cells, only the cached result is used.
function plainCellValue(value) {
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    if ('result' in value) return value.result ?? null; // formula: cached result only, never computed
    if ('richText' in value) return value.richText.map((part) => part.text).join('');
    if ('text' in value) return value.text; // hyperlink
    if ('error' in value) return `#ERROR:${value.error}`;
  }
  return value ?? null;
}

async function parse(name, bytes) {
  if (name === 'baseline') return [];

  if (name === 'exceljs') {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const rows = [];
    workbook.worksheets[0].eachRow({ includeEmpty: false }, (row) => {
      rows.push(row.values.slice(1).map(plainCellValue));
    });
    return rows;
  }

  if (name === 'read-excel-file') {
    // readSheet returns the rows of the first sheet as arrays of cell values.
    const { readSheet } = await import('read-excel-file/node');
    const rows = await readSheet(bytes);
    return rows.map((row) => row.map(plainCellValue));
  }

  if (name === 'sheetjs') {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(bytes, { type: 'buffer', cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
  }

  if (name === 'csv-parse') {
    const { parse: parseCsv } = await import('csv-parse/sync');
    return parseCsv(bytes, { bom: true, delimiter, relax_column_count: false });
  }

  if (name === 'papaparse') {
    const Papa = (await import('papaparse')).default;
    const text = bytes.toString('utf8');
    return Papa.parse(text, { delimiter, skipEmptyLines: false }).data;
  }

  throw new Error(`Unknown parser: ${name}`);
}

const started = performance.now();
const bytes = filePath ? await fs.readFile(filePath) : Buffer.alloc(0);
let rows = [];
let error = null;
try {
  rows = await parse(parserName, bytes);
} catch (caught) {
  error = String(caught && caught.message ? caught.message : caught).slice(0, 300);
}
const elapsedMs = performance.now() - started;

const sample = rows.length <= 8 ? rows : rows.slice(0, 3);
console.log(JSON.stringify({
  parser: parserName,
  file: fileName,
  ms: Math.round(elapsedMs),
  rows: rows.length,
  columns: rows[0] ? rows[0].length : 0,
  error,
  sample: sample.map((row) => row.map((value) => (value instanceof Date ? `Date(${value.toISOString()})` : value))),
}));
