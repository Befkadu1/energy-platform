import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Tone, toneIcon } from './kpi-card.component';

/** Status label – colour is always paired with an icon and text. */
@Component({
  selector: 'app-status-chip',
  imports: [MatIconModule],
  template: `<mat-icon>{{ resolvedIcon() }}</mat-icon><span><ng-content /></span>`,
  host: { '[class]': '"chip " + tone()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
      padding: 3px 10px 3px 7px;
      border-radius: 999px;
      white-space: nowrap;
      line-height: 18px;
    }
    .mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
    }
    :host(.good) {
      background: var(--status-good-bg);
      color: var(--status-good-text);
    }
    :host(.warning) {
      background: var(--status-warning-bg);
      color: var(--status-warning-text);
    }
    :host(.critical) {
      background: var(--status-critical-bg);
      color: var(--status-critical-text);
    }
    :host(.neutral) {
      background: var(--status-neutral-bg);
      color: var(--status-neutral-text);
    }
    :host(.info) {
      background: var(--status-info-bg);
      color: var(--status-info-text);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusChipComponent {
  readonly tone = input<Tone>('neutral');
  readonly icon = input<string>('');
  protected readonly resolvedIcon = computed(() => this.icon() || toneIcon(this.tone()));
}
