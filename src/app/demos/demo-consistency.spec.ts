import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { setActiveDemo } from './demo-context';
import { DEMO_REGISTRY } from './demo.registry';
import { DemoDefinition } from './demo.model';
import { EnergyService } from '../services/energy.service';
import { ProcessService } from '../services/process.service';
import { ProductionService } from '../services/production.service';
import { provideMockDataServices } from '../services/providers';
import { daysBetweenInclusive } from '../shared/utils/date.utils';

/** Runs the same consistency rules for every registered demo. */
describe.each(DEMO_REGISTRY.map((entry) => entry.slug))('data consistency: %s', (slug) => {
  let demo: DemoDefinition;

  beforeEach(async () => {
    const entry = DEMO_REGISTRY.find((e) => e.slug === slug);
    if (!entry) throw new Error(`Not registered: ${slug}`);
    demo = await entry.load();
    setActiveDemo(demo);
    TestBed.configureTestingModule({ providers: provideMockDataServices() });
  });

  const query = () => ({ companyId: demo.company.id, facilityId: demo.facility.id, range: demo.coverage });

  it('covers the full data period, one record per day', async () => {
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query()));
    expect(energy.days).toBe(daysBetweenInclusive(demo.coverage));
    expect(energy.daily[0].date).toBe(demo.coverage.start);
    expect(energy.daily[energy.daily.length - 1].date).toBe(demo.coverage.end);
  });

  it('keeps energy, production and process figures consistent', async () => {
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query()));
    const production = await firstValueFrom(TestBed.inject(ProductionService).getSummary(query()));
    const processes = await firstValueFrom(TestBed.inject(ProcessService).getPerformance(query()));

    const processKwh = processes.reduce((a, p) => a + p.electricityKwh, 0);
    expect(processKwh).toBeCloseTo(energy.electricityKwh, 0);
    expect(processes.reduce((a, p) => a + p.share, 0)).toBeCloseTo(1, 6);
    expect(energy.primaryOutputT).toBe(production.primaryOutputT);
    expect(production.byProduct.reduce((a, p) => a + p.tonnes, 0)).toBe(production.primaryOutputT);
  });

  it('uses only catalogue sources and products declared by its profile', async () => {
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query()));
    const catalogue = new Set(demo.energySources.map((s) => s.id));
    energy.bySource.forEach((s) => expect(catalogue.has(s.sourceId)).toBe(true));
    const products = new Set(demo.profile.productVariants.map((v) => v.id));
    const production = await firstValueFrom(TestBed.inject(ProductionService).getSummary(query()));
    production.byProduct.forEach((p) => expect(products.has(p.productId)).toBe(true));
  });

  it('simulated hourly profile sums to the daily total', async () => {
    const service = TestBed.inject(EnergyService);
    const last = demo.coverage.end;
    const profile = await firstValueFrom(service.getHourlyProfile(demo.facility.id, last));
    const day = await firstValueFrom(service.getSummary({ ...query(), range: { start: last, end: last } }));
    expect(profile.simulated).toBe(true);
    expect(profile.hours.reduce((a, h) => a + h.kwh, 0)).toBe(Math.round(day.electricityKwh));
  });

  it('labels its data kind and branding', () => {
    expect(demo.notice.length).toBeGreaterThan(0);
    expect(demo.shortNotice).toBe(demo.dataKind === 'simulated' ? 'Simulated data' : 'Demonstration data');
    expect(demo.notice.toLowerCase()).toContain('fictional');
    expect(demo.branding.accent).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
