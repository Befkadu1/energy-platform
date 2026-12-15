import { Provider } from '@angular/core';
import { AuditService, MockAuditService } from './audit.service';
import { EnergyService, MockEnergyService } from './energy.service';
import { MockProcessService, ProcessService } from './process.service';
import { MockProductionService, ProductionService } from './production.service';
import { MockTenantService, TenantService } from './tenant.service';

/**
 * Mock data providers. To connect a backend, provide Http* implementations of
 * the same abstract services here – UI components stay unchanged.
 */
export function provideMockDataServices(): Provider[] {
  return [
    { provide: TenantService, useClass: MockTenantService },
    { provide: EnergyService, useClass: MockEnergyService },
    { provide: ProductionService, useClass: MockProductionService },
    { provide: ProcessService, useClass: MockProcessService },
    { provide: AuditService, useClass: MockAuditService },
  ];
}
