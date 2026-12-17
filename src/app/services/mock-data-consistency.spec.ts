import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { DEMO_CONFIG } from '../config/demo.config';
import { EnergyService } from './energy.service';
import { ProcessService } from './process.service';
import { ProductionService } from './production.service';
import { provideMockDataServices } from './providers';

const query = { companyId: 'demo-cement', facilityId: 'demo-cement-plant', range: DEMO_CONFIG.dataCoverage };

describe('mock data consistency', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideMockDataServices() }));

  it('covers the full fiscal year', async () => {
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query));
    expect(energy.days).toBe(365);
    expect(energy.daily[0].date).toBe('2017-07-01');
    expect(energy.daily[364].date).toBe('2018-06-30');
  });

  it('keeps energy, production and process figures consistent', async () => {
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query));
    const production = await firstValueFrom(TestBed.inject(ProductionService).getSummary(query));
    const processes = await firstValueFrom(TestBed.inject(ProcessService).getPerformance(query));

    const processKwh = processes.reduce((a, p) => a + p.electricityKwh, 0);
    expect(processKwh).toBeCloseTo(energy.electricityKwh, 0);
    expect(processes.reduce((a, p) => a + p.share, 0)).toBeCloseTo(1, 6);
    expect(energy.primaryOutputT).toBe(production.primaryOutputT);
    expect(production.byProduct.reduce((a, p) => a + p.tonnes, 0)).toBe(production.primaryOutputT);
    expect(processes.find((p) => p.processId === 'cement-mill')?.output).toBe(production.primaryOutputT);
  });

  it('produces plausible plant-scale figures', async () => {
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query));
    // Plausible scale for a mid-size cement plant: about 1.1 Mt cement, 110–135 GWh electricity, 105–125 kWh/t.
    expect(energy.primaryOutputT).toBeGreaterThan(1_000_000);
    expect(energy.electricityKwh / 1e6).toBeGreaterThan(110);
    expect(energy.electricityKwh / 1e6).toBeLessThan(135);
    expect(energy.electricityIntensity!).toBeGreaterThan(105);
    expect(energy.electricityIntensity!).toBeLessThan(125);
    // Thermal energy dominates final energy in cement making.
    expect(energy.thermalKwh / energy.totalKwh).toBeGreaterThan(0.8);
  });

  it('reports only metered sources as consumption and flags the rest', async () => {
    const sources = await firstValueFrom(TestBed.inject(EnergyService).getSources('demo-cement-plant'));
    const metered = sources.filter((s) => s.status === 'metered').map((s) => s.source.id);
    expect(metered).toEqual(['electricity', 'coal-imported']);
    const energy = await firstValueFrom(TestBed.inject(EnergyService).getSummary(query));
    expect(energy.bySource.map((s) => s.sourceId).sort()).toEqual(['coal-imported', 'electricity']);
  });

  it('simulated hourly profile sums to the daily total', async () => {
    const service = TestBed.inject(EnergyService);
    const profile = await firstValueFrom(service.getHourlyProfile('demo-cement-plant', '2018-06-30'));
    const day = await firstValueFrom(
      service.getSummary({ ...query, range: { start: '2018-06-30', end: '2018-06-30' } }),
    );
    expect(profile.simulated).toBe(true);
    expect(profile.hours.reduce((a, h) => a + h.kwh, 0)).toBe(Math.round(day.electricityKwh));
  });
});
