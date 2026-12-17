import { Injectable } from '@angular/core';
import { activeDemo } from '../demos/demo-context';
import { AuditDataset } from '../models/audit.model';
import { PlantDay } from '../models/plant.model';
import { DateRange } from '../models/tenant.model';
import { inRange } from '../shared/utils/date.utils';

/**
 * In-memory store backing the mock services. A future backend replaces the
 * Mock*Service classes – components never touch this store directly.
 */
@Injectable({ providedIn: 'root' })
export class MockPlantStore {
  /** Caches are keyed by demo slug, so each customer's data is built once. */
  private readonly dayCache = new Map<string, PlantDay[]>();
  private readonly auditCache = new Map<string, AuditDataset>();

  days(facilityId: string): PlantDay[] {
    const demo = activeDemo();
    if (facilityId !== demo.facility.id) {
      return [];
    }
    let days = this.dayCache.get(demo.slug);
    if (!days) {
      days = demo.plantDays();
      this.dayCache.set(demo.slug, days);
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
    const demo = activeDemo();
    if (facilityId !== demo.facility.id) {
      return { audits: [], recommendations: [] };
    }
    let data = this.auditCache.get(demo.slug);
    if (!data) {
      data = demo.audits(this.days(facilityId));
      this.auditCache.set(demo.slug, data);
    }
    return data;
  }
}
