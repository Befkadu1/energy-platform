import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { MOCK_COMPANIES, MOCK_FACILITIES } from '../mock-data/tenants.mock';
import { Company, Facility } from '../models/tenant.model';

/** Companies (tenants) and facilities visible to the signed-in user. */
export abstract class TenantService {
  abstract getCompanies(): Observable<Company[]>;
  abstract getFacilities(companyId: string): Observable<Facility[]>;
}

@Injectable()
export class MockTenantService extends TenantService {
  getCompanies(): Observable<Company[]> {
    return of(MOCK_COMPANIES);
  }

  getFacilities(companyId: string): Observable<Facility[]> {
    return of(MOCK_FACILITIES.filter((f) => f.companyId === companyId));
  }
}
