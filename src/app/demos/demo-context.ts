import { computed, Injectable, signal } from '@angular/core';
import { EnergyPrice, EnergySourceDefinition } from '../models/energy.model';
import { DemoCurrency, DemoDefinition } from './demo.model';

/** Currency used when no demo is active (e.g. in pure utility tests). */
/** Shown wherever costs are derived from the demo's illustrative prices. */
export const ILLUSTRATIVE_PRICE_LABEL = 'Illustrative energy prices – not actual purchase prices';

const FALLBACK_CURRENCY: DemoCurrency = { code: 'ETB', symbol: 'ETB', name: 'Ethiopian Birr', locale: 'en-US' };

const activeDemoState = signal<DemoDefinition | null>(null);

/** Set by the demo resolver whenever a customer route is entered. */
export function setActiveDemo(demo: DemoDefinition): void {
  activeDemoState.set(demo);
}

/** The demo for the current customer route. Throws if called outside a customer route. */
export function activeDemo(): DemoDefinition {
  const demo = activeDemoState();
  if (!demo) {
    throw new Error('No demo is active. Open a customer route such as /demo-cement/overview.');
  }
  return demo;
}

/** URL of a page inside the active demo, e.g. demoPath('energy') → '/demo-cement/energy'. */
export function demoPath(segment: string): string {
  return `/${activeDemo().slug}/${segment}`;
}

export function activeCurrency(): DemoCurrency {
  return activeDemoState()?.currency ?? FALLBACK_CURRENCY;
}

export function sourceById(id: string): EnergySourceDefinition {
  const found = activeDemo().energySources.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown energy source for ${activeDemo().slug}: ${id}`);
  }
  return found;
}

export function priceFor(sourceId: string): EnergyPrice {
  const price = activeDemo().prices.find((p) => p.sourceId === sourceId);
  return price ?? { sourceId, pricePerUnit: 0, unit: '' };
}

/** Reactive view of the active demo for services and components. */
@Injectable({ providedIn: 'root' })
export class DemoContext {
  readonly demo = computed(() => activeDemo());
  readonly slug = computed(() => activeDemo().slug);
}
