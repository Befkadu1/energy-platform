import { Injectable } from '@angular/core';
import { buildDemoAudits, AuditDataset } from '../mock-data/audits.mock';
import { buildDemoPlantDays } from '../mock-data/plant-days.mock';
import { PlantDay } from '../models/plant.model';
import { DateRange } from '../models/tenant.model';
import { inRange } from '../shared/utils/date.utils';

/**
 * In-memory store backing the mock services. A future backend replaces the
 * Mock*Service classes – components never touch this store directly.
 */
@Injectable({ providedIn: 'root' })
export class MockPlantStore {
  private readonly builders: Record<string, () => PlantDay[]> = {
    'demo-cement-plant': buildDemoPlantDays,
  };
  private readonly dayCache = new Map<string, PlantDay[]>();
  private readonly auditCache = new Map<string, AuditDataset>();

  days(facilityId: string): PlantDay[] {
    let days = this.dayCache.get(facilityId);
    if (!days) {
      days = this.builders[facilityId]?.() ?? [];
      this.dayCache.set(facilityId, days);
    }
    return days;
  }

  daysInRange(facilityId: string, range: DateRange): PlantDay[] {
    return this.days(facilityId).filter((d) => inRange(d.date, range));
  }

  dayOf(facilityId: string, date: string): PlantDay | undefined {
    return this.days(facilityId).find((d) => d.date === date);
  }

  audits(facilityId: string): AuditDataset {
    let data = this.auditCache.get(facilityId);
    if (!data) {
      data = buildDemoAudits(facilityId, this.days(facilityId));
      this.auditCache.set(facilityId, data);
    }
    return data;
  }
}
