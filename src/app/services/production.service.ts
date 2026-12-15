import { inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ProductionSummary } from '../models/plant.model';
import { PlantQuery } from '../models/tenant.model';
import { sumBy } from '../shared/utils/aggregate.utils';
import { MockPlantStore } from './mock-plant-store';

export abstract class ProductionService {
  abstract getSummary(query: PlantQuery): Observable<ProductionSummary>;
}

@Injectable()
export class MockProductionService extends ProductionService {
  private readonly store = inject(MockPlantStore);

  getSummary(query: PlantQuery): Observable<ProductionSummary> {
    const days = this.store.daysInRange(query.facilityId, query.range);
    const productIds = new Set<string>();
    const processIds = new Set<string>();
    days.forEach((d) => {
      Object.keys(d.products).forEach((id) => productIds.add(id));
      Object.keys(d.processes).forEach((id) => processIds.add(id));
    });
    const heatDays = days.filter((d) => d.thermalIntensity !== null);

    return of({
      primaryOutputT: sumBy(days, (d) => d.primaryOutputT),
      intermediateOutputT: sumBy(days, (d) => d.intermediateOutputT),
      dispatchT: sumBy(days, (d) => d.dispatchT),
      byProduct: [...productIds].map((productId) => ({
        productId,
        tonnes: sumBy(days, (d) => d.products[productId] ?? 0),
      })),
      byProcess: [...processIds].map((processId) => ({
        processId,
        output: sumBy(days, (d) => d.processes[processId]?.output ?? 0),
        runHours: sumBy(days, (d) => d.processes[processId]?.runHours ?? 0),
      })),
      daily: days.map((d) => ({
        date: d.date,
        primaryOutputT: d.primaryOutputT,
        intermediateOutputT: d.intermediateOutputT,
        products: d.products,
        dispatchT: d.dispatchT,
      })),
      operatingDays: days.filter((d) => d.primaryOutputT > 0).length,
      days: days.length,
      // Production-weighted average of the recorded daily values.
      avgThermalIntensity: heatDays.length
        ? sumBy(heatDays, (d) => (d.thermalIntensity ?? 0) * d.intermediateOutputT) /
          sumBy(heatDays, (d) => d.intermediateOutputT)
        : null,
    });
  }
}
