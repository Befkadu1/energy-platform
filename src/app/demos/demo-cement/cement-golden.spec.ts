import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom } from 'rxjs';
import { setActiveDemo } from '../demo-context';
import { AuditService } from '../../services/audit.service';
import { EnergyService } from '../../services/energy.service';
import { ProcessService } from '../../services/process.service';
import { ProductionService } from '../../services/production.service';
import { provideMockDataServices } from '../../services/providers';
import { TenantService } from '../../services/tenant.service';
import { DEMO_REGISTRY } from '../demo.registry';
import { CEMENT_DEMO } from './demo';

/**
 * Golden check: the cement demo must produce exactly the figures it produced
 * before the customer-demo refactor. The fingerprint (FNV-1a over the compact
 * JSON of every service output, 254,000 characters) was captured from the
 * pre-refactor code. If this fails, a figure or label changed – investigate
 * before updating the expected values.
 */
const EXPECTED_LENGTH = 254000;
const EXPECTED_FNV1A = 0x38d9c83f;

const full = { companyId: 'demo-cement', facilityId: 'demo-cement-plant', range: CEMENT_DEMO.coverage };
const jan = { ...full, range: { start: '2018-01-01', end: '2018-01-31' } };
const day = { ...full, range: { start: '2018-06-30', end: '2018-06-30' } };
const facilityId = 'demo-cement-plant';
const get = <T>(source: Observable<T>): Promise<T> => firstValueFrom(source);

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

describe('cement demo golden figures', () => {
  beforeEach(() => {
    setActiveDemo(CEMENT_DEMO);
    TestBed.configureTestingModule({ providers: provideMockDataServices() });
  });

  it('matches the pre-refactor output exactly', async () => {
    const energy = TestBed.inject(EnergyService);
    const production = TestBed.inject(ProductionService);
    const processes = TestBed.inject(ProcessService);
    const audits = TestBed.inject(AuditService);
    const tenants = TestBed.inject(TenantService);
    const out = {
      companies: await get(tenants.getCompanies()),
      facilities: await get(tenants.getFacilities('demo-cement')),
      sources: await get(energy.getSources(facilityId)),
      energyFull: await get(energy.getSummary(full)),
      energyJan: await get(energy.getSummary(jan)),
      energyDay: await get(energy.getSummary(day)),
      hourly: await get(energy.getHourlyProfile(facilityId, '2018-06-30')),
      productionFull: await get(production.getSummary(full)),
      productionJan: await get(production.getSummary(jan)),
      processFull: await get(processes.getPerformance(full)),
      processJan: await get(processes.getPerformance(jan)),
      audits: await get(audits.getAudits(facilityId)),
      recommendations: await get(audits.getRecommendations(facilityId)),
    };
    const text = JSON.stringify(out);

    expect(text.length).toBe(EXPECTED_LENGTH);
    expect(fnv1a(text)).toBe(EXPECTED_FNV1A);
  });

  it('keeps the headline figures', async () => {
    const energy = await get(TestBed.inject(EnergyService).getSummary(full));
    expect(energy.days).toBe(365);
    expect(energy.electricityKwh).toBe(119648313);
    const production = await get(TestBed.inject(ProductionService).getSummary(full));
    expect(production.primaryOutputT).toBe(1125561);
  });

  it('produces plausible plant-scale figures for a mid-size cement plant', async () => {
    const energy = await get(TestBed.inject(EnergyService).getSummary(full));
    expect(energy.primaryOutputT).toBeGreaterThan(1_000_000);
    expect(energy.electricityKwh / 1e6).toBeGreaterThan(110);
    expect(energy.electricityKwh / 1e6).toBeLessThan(135);
    expect(energy.electricityIntensity!).toBeGreaterThan(105);
    expect(energy.electricityIntensity!).toBeLessThan(125);
    // Thermal energy dominates final energy in cement making.
    expect(energy.thermalKwh / energy.totalKwh).toBeGreaterThan(0.8);
  });

  it('reports only metered sources as consumption and flags the rest', async () => {
    const sources = await get(TestBed.inject(EnergyService).getSources(facilityId));
    const metered = sources.filter((s) => s.status === 'metered').map((s) => s.source.id);
    expect(metered).toEqual(['electricity', 'coal-imported']);
    const energy = await get(TestBed.inject(EnergyService).getSummary(full));
    expect(energy.bySource.map((s) => s.sourceId).sort()).toEqual(['coal-imported', 'electricity']);
  });

  it('is registered under its slug', () => {
    expect(DEMO_REGISTRY.some((e) => e.slug === CEMENT_DEMO.slug)).toBe(true);
  });
});
