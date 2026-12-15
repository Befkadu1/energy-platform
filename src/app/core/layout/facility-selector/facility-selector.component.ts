import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { TenantContextService } from '../../context/tenant-context.service';

/** Company (tenant) and facility switcher – mock only, no access control. */
@Component({
  selector: 'app-facility-selector',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule],
  template: `
    <button class="trigger" [matMenuTriggerFor]="menu" aria-label="Select company and facility">
      <span class="logo">{{ initials() }}</span>
      <span class="text">
        <span class="company">{{ tenant.company()?.name }}</span>
        <span class="facility">{{ tenant.facility()?.name }}</span>
      </span>
      <mat-icon>unfold_more</mat-icon>
    </button>
    <mat-menu #menu="matMenu" class="facility-menu">
      @for (company of tenant.companies(); track company.id) {
        <div class="menu-heading">{{ company.name }} · {{ company.industry }}</div>
        @for (facility of tenant.facilities(); track facility.id) {
          <button mat-menu-item (click)="tenant.selectFacility(facility.id)">
            <mat-icon>{{ facility.id === tenant.facility()?.id ? 'radio_button_checked' : 'radio_button_unchecked' }}</mat-icon>
            <span>{{ facility.name }}</span>
          </button>
        }
      }
      <mat-divider />
      <button mat-menu-item disabled>
        <mat-icon>add_business</mat-icon>
        <span>Add company or facility (future)</span>
      </button>
    </mat-menu>
  `,
  styles: `
    .trigger {
      display: flex;
      align-items: center;
      gap: 10px;
      border: 1px solid var(--app-border);
      background: var(--app-surface);
      border-radius: 10px;
      padding: 5px 8px 5px 5px;
      cursor: pointer;
      font: inherit;
      color: inherit;
      max-width: 280px;
      &:hover {
        border-color: var(--app-border-strong);
      }
    }
    .logo {
      display: grid;
      place-items: center;
      min-width: 32px;
      height: 32px;
      padding: 0 6px;
      border-radius: 7px;
      background: #0f1b2d;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.03em;
      flex: none;
    }
    .text {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
      line-height: 1.2;
    }
    .company {
      font-weight: 650;
      font-size: 13px;
    }
    .facility {
      font-size: 12px;
      color: var(--app-text-2);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 180px;
    }
    .mat-icon {
      color: var(--app-text-3);
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    @media (max-width: 720px) {
      .text {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FacilitySelectorComponent {
  protected readonly tenant = inject(TenantContextService);
  protected initials(): string {
    return (this.tenant.company()?.name ?? '').slice(0, 4).toUpperCase();
  }
}
