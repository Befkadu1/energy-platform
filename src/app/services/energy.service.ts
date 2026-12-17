import { inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ENERGY_SOURCES, energySourceById } from '../config/energy-sources.config';
import { priceFor } from '../config/energy-prices.config';
import { DEMO_SOURCE_STATUS } from '../mock-data/facility-energy-sources.mock';
import {
  DailyEnergyPoint,
  EnergySummary,
  FacilityEnergySource,
  HourlyProfile,
  SourceConsumption,
} from '../models/energy.model';
import { PlantDay } from '../models/plant.model';
import { PlantQuery } from '../models/tenant.model';
import { safeRatio, sumBy } from '../shared/utils/aggregate.utils';
import { PLANT_LOAD_SHAPE, simulateHourlyProfile } from '../shared/utils/hourly-profile.utils';
import { MockPlantStore } from './mock-plant-store';

export abstract class EnergyService {
  /** Full catalogue with the facility's metering status and illustrative price per source. */
  abstract getSources(facilityId: string): Observable<FacilityEnergySource[]>;
  abstract getSummary(query: PlantQuery): Observable<EnergySummary>;
  /** Simulated hourly distribution of one day's electricity (source data is daily). */
  abstract getHourlyProfile(facilityId: string, date: string): Observable<HourlyProfile>;
}

/** Electricity of a plant day, kWh. */
export function dayElectricityKwh(day: PlantDay): number {
  let total = 0;
  for (const p of Object.values(day.processes)) {
    total += p.electricityKwh;
  }
  return total;
}

@Injectable()
export class MockEnergyService extends EnergyService {
  private readonly store = inject(MockPlantStore);

  getSources(facilityId: string): Observable<FacilityEnergySource[]> {
    const statuses = facilityId === 'demo-cement-plant' ? DEMO_SOURCE_STATUS : {};
    return of(
      ENERGY_SOURCES.map((source) => ({
        source,
        status: statuses[source.id]?.status ?? 'not-metered',
        note: statuses[source.id]?.note,
        price: priceFor(source.id),
      })),
    );
  }

  getSummary(query: PlantQuery): Observable<EnergySummary> {
    const days = this.store.daysInRange(query.facilityId, query.range);
    const daily = days.map((d) => toDailyEnergy(d));
    const electricityKwh = sumBy(daily, (d) => d.electricityKwh);
    const thermalKwh = sumBy(daily, (d) => d.thermalKwh);
    const primaryOutputT = sumBy(daily, (d) => d.primaryOutputT);

    const sourceIds = new Set<string>(['electricity']);
    days.forEach((d) => Object.keys(d.fuels).forEach((id) => sourceIds.add(id)));
    const bySource: SourceConsumption[] = [...sourceIds].map((id) => {
      const quantity = sumBy(daily, (d) => d.bySource[id] ?? 0);
      const source = energySourceById(id);
      return {
        sourceId: id,
        quantity,
        energyKwh: quantity * source.kwhPerUnit,
        cost: quantity * priceFor(id).pricePerUnit,
      };
    });

    return of({
      range: query.range,
      days: days.length,
      electricityKwh,
      thermalKwh,
      totalKwh: electricityKwh + thermalKwh,
      cost: sumBy(bySource, (s) => s.cost),
      primaryOutputT,
      electricityIntensity: safeRatio(electricityKwh, primaryOutputT),
      bySource,
      daily,
    });
  }

  getHourlyProfile(facilityId: string, date: string): Observable<HourlyProfile> {
    const day = this.store.dayOf(facilityId, date);
    const total = day ? dayElectricityKwh(day) : 0;
    const hours = simulateHourlyProfile(total, PLANT_LOAD_SHAPE, `${facilityId}:${date}`);
    return of({ date, simulated: true, dailyTotalKwh: Math.round(total), hours });
  }
}

function toDailyEnergy(day: PlantDay): DailyEnergyPoint {
  const electricityKwh = dayElectricityKwh(day);
  const bySource: Record<string, number> = { electricity: electricityKwh, ...day.fuels };
  let thermalKwh = 0;
  let cost = electricityKwh * priceFor('electricity').pricePerUnit;
  for (const [id, qty] of Object.entries(day.fuels)) {
    thermalKwh += qty * energySourceById(id).kwhPerUnit;
    cost += qty * priceFor(id).pricePerUnit;
  }
  return {
    date: day.date,
    electricityKwh,
    thermalKwh,
    totalKwh: electricityKwh + thermalKwh,
    cost,
    primaryOutputT: day.primaryOutputT,
    bySource,
  };
}
