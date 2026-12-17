import { DemoDataKind, DemoDefinition } from './demo.model';

export interface DemoEntry {
  slug: string;
  /** Shown on the index page without loading the demo data. */
  displayName: string;
  industry: string;
  dataKind: DemoDataKind;
  load: () => Promise<DemoDefinition>;
}

/**
 * Customer demos. Each entry loads its module lazily, so only the active
 * customer's data is downloaded. Add a customer by adding a folder under
 * demos/<slug>/ that exports a DemoDefinition, then registering it here.
 */
export const DEMO_REGISTRY: DemoEntry[] = [
  {
    slug: 'demo-cement',
    displayName: 'Demo Cement Co.',
    industry: 'Cement manufacturing',
    dataKind: 'demonstration',
    load: () => import('./demo-cement/demo').then((m) => m.CEMENT_DEMO),
  },
  {
    slug: 'demo-textile',
    displayName: 'Demo Textile Mills',
    industry: 'Textile manufacturing',
    dataKind: 'simulated',
    load: () => import('./demo-textile/demo').then((m) => m.TEXTILE_DEMO),
  },
  {
    slug: 'demo-food',
    displayName: 'Demo Food Processing',
    industry: 'Food processing',
    dataKind: 'simulated',
    load: () => import('./demo-food/demo').then((m) => m.FOOD_DEMO),
  },
];

export function findDemoEntry(slug: string): DemoEntry | undefined {
  return DEMO_REGISTRY.find((entry) => entry.slug === slug);
}

export function isKnownDemo(slug: string): boolean {
  return findDemoEntry(slug) !== undefined;
}
