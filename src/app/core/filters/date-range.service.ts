import { computed, Injectable, signal } from '@angular/core';
import { activeDemo } from '../../demos/demo-context';
import { DateRange } from '../../models/tenant.model';
import { daysBetweenInclusive, formatRange } from '../../shared/utils/date.utils';
import { presetOptions, RangePreset, resolvePreset } from './date-presets';

/** Global reporting period shared by all analytics pages. */
@Injectable({ providedIn: 'root' })
export class DateRangeService {
  /** Follow the active customer's data period. */
  readonly coverage = computed<DateRange>(() => activeDemo().coverage);
  readonly referenceDate = computed(() => activeDemo().referenceDate);
  readonly options = computed(() => presetOptions(this.referenceDate()));

  readonly preset = signal<RangePreset>('latest-month');
  readonly customRange = signal<DateRange | undefined>(undefined);

  readonly range = computed(() =>
    resolvePreset(this.preset(), this.referenceDate(), this.coverage(), this.customRange()),
  );
  readonly days = computed(() => daysBetweenInclusive(this.range()));
  readonly label = computed(() => formatRange(this.range()));
  readonly presetLabel = computed(
    () => this.options().find((o) => o.id === this.preset())?.label.replace('…', '') ?? '',
  );

  setPreset(preset: RangePreset): void {
    this.preset.set(preset);
  }

  setCustomRange(range: DateRange): void {
    this.customRange.set(range);
    this.preset.set('custom');
  }
}
