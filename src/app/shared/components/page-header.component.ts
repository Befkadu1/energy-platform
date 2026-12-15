import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { PlantContext } from '../../core/context/plant-context';

/** Page title with the active facility and reporting period. */
@Component({
  selector: 'app-page-header',
  imports: [MatIconModule],
  template: `
    <div class="text">
      <h1>{{ title() }}</h1>
      <p>{{ subtitle() }}</p>
    </div>
    <div class="meta">
      @if (ctx.tenant.facility(); as facility) {
        <span class="pill"><mat-icon>factory</mat-icon>{{ facility.name }}</span>
      }
      @if (showPeriod()) {
        <span class="pill"><mat-icon>date_range</mat-icon>{{ ctx.period.label() }}</span>
      }
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px 24px;
      flex-wrap: wrap;
    }
    h1 {
      font-size: 24px;
      font-weight: 650;
    }
    p {
      margin: 4px 0 0;
      color: var(--app-text-2);
      max-width: 760px;
      line-height: 1.45;
    }
    .meta {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--app-text-1);
      background: var(--app-surface);
      border: 1px solid var(--app-border);
      border-radius: 999px;
      padding: 5px 12px 5px 9px;
      .mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        color: var(--app-text-2);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeaderComponent {
  protected readonly ctx = inject(PlantContext);
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly showPeriod = input(true);
}
