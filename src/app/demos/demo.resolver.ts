import { CanMatchFn, ResolveFn } from '@angular/router';
import { setActiveDemo } from './demo-context';
import { findDemoEntry, isKnownDemo } from './demo.registry';
import { DemoDefinition } from './demo.model';

/** Matches a customer route only for registered slugs; other slugs fall through to NotFound. */
export const knownDemoMatch: CanMatchFn = (_route, segments) => isKnownDemo(segments[0]?.path ?? '');

/** Loads the customer's demo, makes it the active demo, and passes it on to the route. */
export const demoResolver: ResolveFn<DemoDefinition | null> = async (route) => {
  const entry = findDemoEntry(route.paramMap.get('customer') ?? '');
  if (!entry) {
    return null;
  }
  const demo = await entry.load();
  setActiveDemo(demo);
  return demo;
};
