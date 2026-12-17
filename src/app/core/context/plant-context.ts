import { computed, inject, Injectable, Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, switchMap } from 'rxjs';
import { PlantQuery } from '../../models/tenant.model';
import { DateRangeService } from '../filters/date-range.service';
import { TenantContextService } from './tenant-context.service';

/** Combines tenant scope and reporting period into one query for data services. */
@Injectable({ providedIn: 'root' })
export class PlantContext {
  readonly tenant = inject(TenantContextService);
  readonly period = inject(DateRangeService);

  readonly query = computed<PlantQuery | null>(() => {
    const facility = this.tenant.facility();
    if (!facility) return null;
    return { companyId: facility.companyId, facilityId: facility.id, range: this.period.range() };
  });

  /** Query for the whole data period (used for monthly context charts). */
  readonly fullPeriodQuery = computed<PlantQuery | null>(() => {
    const q = this.query();
    return q ? { ...q, range: this.period.coverage() } : null;
  });
}

/**
 * Turn a (nullable) source signal into a data signal by calling a service.
 * Must be called in an injection context (e.g. a component field initialiser).
 */
export function loadFor<Q, T>(source: Signal<Q | null>, load: (q: Q) => Observable<T>): Signal<T | undefined> {
  return toSignal(toObservable(source).pipe(switchMap((q) => (q === null ? EMPTY : load(q)))));
}
