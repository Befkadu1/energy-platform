import { describe, expect, it } from 'vitest';
import { DEMO_REGISTRY } from './demo.registry';

/**
 * Import boundaries for customer demos:
 *  - a customer folder (demos/demo-*) never imports another customer folder;
 *  - only the registry (demo.registry.ts) names customer folders, so data is loaded lazily;
 *  - shared application code (features, core, services, shared) never imports a customer folder directly.
 */
type RawModules = Record<string, string>;
const sources = (import.meta as unknown as { glob: (p: string, o: object) => RawModules }).glob(
  '../**/*.ts',
  { query: '?raw', import: 'default', eager: true },
);

const IMPORT_PATTERN = /(?:from\s+|import\(\s*)['"]([^'"]+)['"]/g;

function importsOf(source: string): string[] {
  return [...source.matchAll(IMPORT_PATTERN)].map((m) => m[1]);
}

/** Customer folders are the registered slugs (e.g. "demo-cement"), matched as whole path segments. */
const SLUGS = DEMO_REGISTRY.map((entry) => entry.slug).join('|');
const CUSTOMER_FOLDER = new RegExp(`(?:^|/)(${SLUGS})/`);

function customerOf(path: string): string | null {
  const match = CUSTOMER_FOLDER.exec(path);
  return match ? match[1] : null;
}

function customerFolderIn(specifier: string): string | null {
  const match = CUSTOMER_FOLDER.exec(specifier);
  return match ? match[1] : null;
}

describe('customer demo import boundaries', () => {
  const files = Object.entries(sources).filter(([path]) => !path.endsWith('.spec.ts'));

  it('finds the demo sources to check', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it('keeps each customer folder independent of the others', () => {
    const violations: string[] = [];
    for (const [path, source] of files) {
      const owner = customerOf(path);
      if (!owner) continue;
      for (const spec of importsOf(source)) {
        const target = customerFolderIn(spec);
        if (target && target !== owner) violations.push(`${path} -> ${spec}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('names customer folders only in the registry', () => {
    const violations: string[] = [];
    for (const [path, source] of files) {
      if (customerOf(path) || /(^|\/)demo\.registry\.ts$/.test(path)) continue;
      for (const spec of importsOf(source)) {
        if (customerFolderIn(spec)) violations.push(`${path} -> ${spec}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps customer data free of UI, service and routing code', () => {
    const violations: string[] = [];
    for (const [path, source] of files) {
      if (!customerOf(path)) continue;
      for (const spec of importsOf(source)) {
        if (/(^|\/)(features|core|services|app\.routes|app\.config)(\/|$)/.test(spec)) violations.push(`${path} -> ${spec}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
