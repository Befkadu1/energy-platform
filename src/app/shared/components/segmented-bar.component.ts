import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Segment {
  label: string;
  value: number;
  color: string;
  /** Formatted value for the legend, e.g. "12,345 MWh". */
  display: string;
}

/** Tall segmented bar (part-to-whole) with a legend – used instead of donuts. */
@Component({
  selector: 'app-segmented-bar',
  template: `
    <div class="bar" role="img" [attr.aria-label]="aria()">
      @for (s of parts(); track s.label) {
        @if (s.pct > 0) {
          <div class="seg" [style.flex-grow]="s.value" [style.background]="s.color" [title]="s.label">
            @if (s.pct >= 0.08) {
              <span [style.color]="s.ink">{{ s.pctText }}</span>
            }
          </div>
        }
      }
    </div>
    <ul class="legend">
      @for (s of parts(); track s.label) {
        <li>
          <span class="legend-swatch" [style.background]="s.color"></span>
          <span class="name">{{ s.label }}</span>
          <span class="val num">{{ s.display }}</span>
          <span class="pct num">{{ s.pctText }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }
    .bar {
      display: flex;
      gap: 2px;
      height: 28px;
      border-radius: 6px;
      overflow: hidden;
    }
    .seg {
      flex-basis: 0;
      min-width: 3px;
      display: flex;
      align-items: center;
      padding-left: 8px;
      border-radius: 4px;
      span {
        font-size: 12px;
        font-weight: 600;
      }
    }
    .legend {
      list-style: none;
      margin: 14px 0 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }
    li {
      display: grid;
      grid-template-columns: auto 1fr auto 52px;
      align-items: center;
      gap: 4px 8px;
      font-size: 13px;
    }
    .name {
      color: var(--app-text-1);
    }
    .val {
      color: var(--app-text-1);
      font-weight: 600;
    }
    .pct {
      text-align: right;
      color: var(--app-text-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SegmentedBarComponent {
  readonly segments = input.required<Segment[]>();
  private readonly total = computed(() => this.segments().reduce((a, s) => a + s.value, 0));
  protected readonly parts = computed(() =>
    this.segments().map((s) => {
      const pct = this.total() > 0 ? s.value / this.total() : 0;
      return {
        ...s,
        pct,
        pctText: `${(pct * 100).toFixed(pct < 0.1 ? 1 : 0)}%`,
        ink: ['#f2a600', '#fbb315'].includes(s.color) ? '#0b0b0b' : '#ffffff',
      };
    }),
  );
  protected readonly aria = computed(() => this.parts().map((p) => `${p.label} ${p.pctText}`).join(', '));
}
