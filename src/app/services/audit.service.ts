import { inject, Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ActionStatus, Audit, Recommendation } from '../models/audit.model';
import { MockPlantStore } from './mock-plant-store';

export abstract class AuditService {
  abstract getAudits(facilityId: string): Observable<Audit[]>;
  abstract getRecommendations(facilityId: string): Observable<Recommendation[]>;
  /** Changes are kept in memory only in this prototype. */
  abstract updateRecommendationStatus(facilityId: string, id: string, status: ActionStatus): Observable<Recommendation[]>;
}

@Injectable()
export class MockAuditService extends AuditService {
  private readonly store = inject(MockPlantStore);
  private readonly overrides = signal<Record<string, ActionStatus>>({});

  getAudits(facilityId: string): Observable<Audit[]> {
    return of(this.store.audits(facilityId).audits);
  }

  getRecommendations(facilityId: string): Observable<Recommendation[]> {
    return of(this.current(facilityId));
  }

  updateRecommendationStatus(facilityId: string, id: string, status: ActionStatus): Observable<Recommendation[]> {
    this.overrides.update((o) => ({ ...o, [id]: status }));
    return of(this.current(facilityId));
  }

  private current(facilityId: string): Recommendation[] {
    const overrides = this.overrides();
    return this.store
      .audits(facilityId)
      .recommendations.map((r) => (overrides[r.id] ? { ...r, status: overrides[r.id] } : r));
  }
}
