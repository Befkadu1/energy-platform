import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

/** Card container for charts with title, subtitle, optional data badge and actions slot. */
@Component({
  selector: 'app-chart-card',
  imports: [MatIconModule, MatTooltipModule],
  template: `
    <header>
      <div class="titles">
        <h3>{{ title() }}</h3>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      <div class="actions">
        @if (badge()) {
          <span class="badge" [class.simulated]="badgeTone() === 'simulated'" [matTooltip]="badgeTooltip()">
            <mat-icon>{{ badgeTone() === 'simulated' ? 'science' : 'info' }}</mat-icon>{{ badge() }}
          </span>
        }
        <ng-content select="[card-actions]" />
      </div>
    </header>
    <div class="body"><ng-content /></div>
    @if (footnote()) {
      <footer>{{ footnote() }}</footer>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      background: var(--app-surface);
      border: 1px solid var(--app-border);
      border-radius: var(--app-radius);
      box-shadow: var(--app-shadow);
      padding: 16px 18px;
      min-width: 0;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }
    h3 {
      font-size: 15px;
      font-weight: 600;
      color: var(--app-text-1);
    }
    p {
      margin: 2px 0 0;
      font-size: 12px;
      color: var(--app-text-2);
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--status-info-bg);
      color: var(--status-info-text);
      white-space: nowrap;
      .mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
      }
    }
    .badge.simulated {
      background: var(--status-warning-bg);
      color: var(--status-warning-text);
    }
    .body {
      flex: 1;
      min-width: 0;
    }
    footer {
      margin-top: 10px;
      font-size: 11.5px;
      color: var(--app-text-3);
      line-height: 1.45;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCardComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly badge = input<string>('');
  readonly badgeTone = input<'info' | 'simulated'>('info');
  readonly badgeTooltip = input<string>('');
  readonly footnote = input<string>('');
}
