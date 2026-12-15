import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { formatSignedPercent } from '../utils/format.utils';

export type Tone = 'good' | 'warning' | 'critical' | 'neutral' | 'info';

/**
 * KPI tile: label · value + unit · optional delta vs a named period ·
 * optional status (always icon + label, never colour alone).
 */
@Component({
  selector: 'app-kpi-card',
  imports: [MatIconModule],
  template: `
    <div class="head">
      @if (icon()) {
        <span class="icon" [style.color]="accent()" [style.background]="accent() + '14'">
          <mat-icon>{{ icon() }}</mat-icon>
        </span>
      }
      <span class="label">{{ label() }}</span>
    </div>
    <div class="value num">
      {{ value() }}@if (unit()) {<span class="unit">{{ unit() }}</span>}
    </div>
    @if (deltaText()) {
      <div class="delta" [class]="'delta ' + deltaTone()">
        <mat-icon>{{ deltaIcon() }}</mat-icon>
        <span class="num">{{ deltaText() }}</span>
        <span class="muted">{{ deltaLabel() }}</span>
      </div>
    }
    @if (status()) {
      <div class="status" [class]="'status ' + status()">
        <mat-icon>{{ statusIcon() }}</mat-icon>
        <span>{{ statusLabel() }}</span>
      </div>
    }
    @if (caption()) {
      <div class="caption">{{ caption() }}</div>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: var(--app-surface);
      border: 1px solid var(--app-border);
      border-radius: var(--app-radius);
      padding: 16px 18px;
      box-shadow: var(--app-shadow);
      min-width: 0;
    }
    .head {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      flex: none;
      .mat-icon {
        font-size: 19px;
        width: 19px;
        height: 19px;
      }
    }
    .label {
      font-size: 13px;
      font-weight: 500;
      color: var(--app-text-2);
      line-height: 1.3;
    }
    .value {
      font-size: 26px;
      font-weight: 650;
      letter-spacing: -0.02em;
      color: var(--app-text-1);
      line-height: 1.2;
      margin-top: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .unit {
      font-size: 14px;
      font-weight: 500;
      color: var(--app-text-2);
      margin-left: 5px;
      letter-spacing: 0;
    }
    .delta,
    .status {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
      .mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }
      .muted {
        font-weight: 400;
      }
    }
    .delta.good,
    .status.good {
      color: var(--status-good-text);
    }
    .delta.critical,
    .status.critical {
      color: var(--status-critical-text);
    }
    .status.warning,
    .delta.warning {
      color: var(--status-warning-text);
    }
    .delta.neutral,
    .status.neutral,
    .status.info {
      color: var(--app-text-2);
    }
    .caption {
      font-size: 12px;
      color: var(--app-text-3);
      line-height: 1.4;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly unit = input<string>('');
  readonly icon = input<string>('');
  readonly accent = input<string>('#1f6fe0');
  readonly caption = input<string>('');
  /** Relative change, e.g. 0.042 for +4.2 %. */
  readonly delta = input<number | null>(null);
  readonly deltaLabel = input<string>('vs previous period');
  /** Which direction is an improvement. */
  readonly goodWhen = input<'up' | 'down' | 'neutral'>('neutral');
  readonly status = input<Tone | null>(null);
  readonly statusLabel = input<string>('');

  protected readonly deltaText = computed(() => (this.delta() === null ? '' : formatSignedPercent(this.delta())));
  protected readonly deltaIcon = computed(() => {
    const d = this.delta() ?? 0;
    return d > 0.0005 ? 'trending_up' : d < -0.0005 ? 'trending_down' : 'trending_flat';
  });
  protected readonly deltaTone = computed<Tone>(() => {
    const d = this.delta() ?? 0;
    if (this.goodWhen() === 'neutral' || Math.abs(d) < 0.0005) return 'neutral';
    const improving = this.goodWhen() === 'up' ? d > 0 : d < 0;
    return improving ? 'good' : 'critical';
  });
  protected readonly statusIcon = computed(() => toneIcon(this.status() ?? 'neutral'));
}

export function toneIcon(tone: Tone): string {
  switch (tone) {
    case 'good':
      return 'check_circle';
    case 'warning':
      return 'warning';
    case 'critical':
      return 'error';
    case 'info':
      return 'info';
    default:
      return 'radio_button_unchecked';
  }
}
