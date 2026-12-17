import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { activeDemo } from '../demos/demo-context';
import { Company, Facility } from '../models/tenant.model';

/** Companies (tenants) and facilities visible to the signed-in user. */
export abstract class TenantService {
  abstract getCompanies(): Observable<Company[]>;
  abstract getFacilities(companyId: string): Observable<Facility[]>;
}

@Injectable()
export class MockTenantService extends TenantService {
  getCompanies(): Observable<Company[]> {
    return of([activeDemo().company]);
  }

  getFacilities(companyId: string): Observable<Facility[]> {
    const facility = activeDemo().facility;
    return of(facility.companyId === companyId ? [facility] : []);
  }
}
