import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatNumber } from '../utils/format.utils';

/**
 * Horizontal meter comparing an actual value with a target. The scale runs
 * from 0 to the larger of actual/target (+15 %), with a target tick.
 */
@Component({
  selector: 'app-target-meter',
  template: `
    <div class="track" [class.dark]="dark()">
      <div class="fill" [style.width.%]="fillPct()" [style.background]="fillColor()"></div>
      <div class="tick" [style.left.%]="targetPct()"></div>
    </div>
    <div class="legend">
      <span>Actual <b class="num">{{ fmt(actual()) }}</b> {{ unit() }}</span>
      <span>Target <b class="num">{{ fmt(target()) }}</b> {{ unit() }}</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .track {
      position: relative;
      height: 10px;
      border-radius: 999px;
      background: #e8eef7;
      overflow: visible;
    }
    .track.dark {
      background: #1d2a40;
    }
    .fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.4s ease;
    }
    .tick {
      position: absolute;
      top: -4px;
      width: 2px;
      height: 18px;
      background: #4b5565;
      border-radius: 1px;
      transform: translateX(-1px);
    }
    .dark .tick {
      background: #e6edf7;
    }
    .legend {
      display: flex;
      justify-content: space-between;
      font-size: 0.86em;
      margin-top: 8px;
      color: var(--app-text-2);
      gap: 8px;
      b {
        color: var(--app-text-1);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TargetMeterComponent {
  readonly actual = input.required<number | null>();
  readonly target = input.required<number>();
  readonly unit = input('');
  readonly lowerIsBetter = input(true);
  readonly digits = input(1);
  readonly dark = input(false);

  private readonly scaleMax = computed(() => Math.max(this.actual() ?? 0, this.target()) * 1.15 || 1);
  protected readonly fillPct = computed(() => ((this.actual() ?? 0) / this.scaleMax()) * 100);
  protected readonly targetPct = computed(() => (this.target() / this.scaleMax()) * 100);
  protected readonly fillColor = computed(() => {
    const a = this.actual();
    if (a === null) return '#9aa4b2';
    const ok = this.lowerIsBetter() ? a <= this.target() : a >= this.target();
    if (ok) return '#0aac23';
    const gap = Math.abs(a - this.target()) / this.target();
    return gap > 0.1 ? '#dc3c3d' : '#fbb315';
  });

  protected fmt(v: number | null): string {
    return formatNumber(v, this.digits());
  }
}
