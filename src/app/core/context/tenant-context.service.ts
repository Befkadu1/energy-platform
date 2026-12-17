import { computed, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { activeDemo, DemoContext } from '../../demos/demo-context';
import { TenantService } from '../../services/tenant.service';

/**
 * Selected company (tenant) and facility. Simulates the multi-tenant
 * experience only – there is no authentication or data security here.
 */
@Injectable({ providedIn: 'root' })
export class TenantContextService {
  private readonly tenants = inject(TenantService);

  private readonly demoSlug = inject(DemoContext).slug;
  /** Re-queried when the customer changes, so the selection follows the active demo. */
  readonly companies = toSignal(
    toObservable(this.demoSlug).pipe(switchMap(() => this.tenants.getCompanies())),
    { initialValue: [] },
  );
  private readonly selectedCompanyId = signal<string | null>(null);
  readonly companyId = computed(() => this.selectedCompanyId() ?? this.companies()[0]?.id ?? null);
  readonly company = computed(() => this.companies().find((c) => c.id === this.companyId()) ?? null);

  readonly facilities = toSignal(
    toObservable(this.companyId).pipe(switchMap((id) => this.tenants.getFacilities(id ?? ''))),
    { initialValue: [] },
  );
  private readonly selectedFacilityId = signal<string | null>(null);
  readonly facility = computed(() => {
    const list = this.facilities();
    return list.find((f) => f.id === this.selectedFacilityId()) ?? list[0] ?? null;
  });
  readonly profile = computed(() => {
    const facility = this.facility();
    return facility ? activeDemo().profile : null;
  });

  selectCompany(id: string): void {
    this.selectedCompanyId.set(id);
    this.selectedFacilityId.set(null);
  }

  selectFacility(id: string): void {
    this.selectedFacilityId.set(id);
  }
}
