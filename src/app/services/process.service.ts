import { inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ProcessPerformance } from '../models/plant.model';
import { PlantQuery } from '../models/tenant.model';
import { safeRatio, sumBy } from '../shared/utils/aggregate.utils';
import { MockPlantStore } from './mock-plant-store';

export abstract class ProcessService {
  abstract getPerformance(query: PlantQuery): Observable<ProcessPerformance[]>;
}

@Injectable()
export class MockProcessService extends ProcessService {
  private readonly store = inject(MockPlantStore);

  getPerformance(query: PlantQuery): Observable<ProcessPerformance[]> {
    const days = this.store.daysInRange(query.facilityId, query.range);
    const ids = days.length ? Object.keys(days[0].processes) : [];
    const plantKwh = sumBy(days, (d) => sumBy(Object.values(d.processes), (p) => p.electricityKwh));

    return of(
      ids.map((processId) => {
        const daily = days.map((d) => ({
          date: d.date,
          kwh: d.processes[processId]?.electricityKwh ?? 0,
          output: d.processes[processId]?.output ?? 0,
        }));
        const electricityKwh = sumBy(daily, (d) => d.kwh);
        const output = sumBy(daily, (d) => d.output);
        const runHours = sumBy(days, (d) => d.processes[processId]?.runHours ?? 0);
        return {
          processId,
          electricityKwh,
          output,
          intensity: safeRatio(electricityKwh, output),
          share: plantKwh > 0 ? electricityKwh / plantKwh : 0,
          runHours,
          utilisation: days.length ? runHours / (days.length * 24) : 0,
          daily,
        };
      }),
    );
  }
}
