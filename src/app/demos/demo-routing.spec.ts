import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { routes } from '../app.routes';
import { provideMockDataServices } from '../services/providers';
import { activeDemo } from './demo-context';
import { DEMO_REGISTRY } from './demo.registry';

const PAGES = ['overview', 'energy', 'production', 'processes', 'audits'];

describe('customer routing', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withHashLocation()), provideMockDataServices(), provideNativeDateAdapter()],
    });
    router = TestBed.inject(Router);
  });

  describe.each(DEMO_REGISTRY.map((e) => e.slug))('customer %s', (slug) => {
    it.each(PAGES)('opens the %s page', async (page) => {
      const ok = await router.navigateByUrl(`/${slug}/${page}`);
      expect(ok).toBe(true);
      expect(router.url).toBe(`/${slug}/${page}`);
      expect(activeDemo().slug).toBe(slug);
    });

    it('opens the TV display and defaults to the overview', async () => {
      expect(await router.navigateByUrl(`/${slug}/tv`)).toBe(true);
      expect(router.url).toBe(`/${slug}/tv`);
      await router.navigateByUrl(`/${slug}`);
      expect(router.url).toBe(`/${slug}/overview`);
    });
  });

  it('shows NotFound for an unknown customer slug', async () => {
    await router.navigateByUrl('/no-such-customer/overview');
    expect(router.url).toBe('/no-such-customer/overview');
    expect(router.routerState.snapshot.root.firstChild?.routeConfig?.path).toBe('**');
  });

  it('redirects pre-customer links to the cement demo', async () => {
    await router.navigateByUrl('/energy');
    expect(router.url).toBe('/demo-cement/energy');
    await router.navigateByUrl('/tv');
    expect(router.url).toBe('/demo-cement/tv');
  });

  it('keeps the index at the root', async () => {
    await router.navigateByUrl('/');
    expect(router.url).toBe('/');
  });
});
