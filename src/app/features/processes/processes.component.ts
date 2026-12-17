import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { loadFor, PlantContext } from '../../core/context/plant-context';
import { ProcessDefinition } from '../../models/industry-profile.model';
import { ProcessPerformance } from '../../models/plant.model';
import { ProcessService } from '../../services/process.service';
import { rankedBarChart, sparklineChart, timeSeriesChart } from '../../shared/charts/chart-options';
import { ChartComponent } from '../../shared/charts/chart.component';
import { ChartCardComponent } from '../../shared/components/chart-card.component';
import { Tone } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { groupByMonth, sumBy } from '../../shared/utils/aggregate.utils';
import { contextWindow, dayLabels, highlightIndexes, intensitySeries } from '../../shared/utils/chart-window.utils';
import { formatMonthShort, inRange } from '../../shared/utils/date.utils';
import { formatEnergy, formatNumber, formatPercent } from '../../shared/utils/format.utils';

interface ProcessCard {
  def: ProcessDefinition;
  perf: ProcessPerformance | undefined;
  benchmarkTone: Tone;
  benchmarkLabel: string;
  spark: ReturnType<typeof sparklineChart>;
}

@Component({
  selector: 'app-processes',
  imports: [
    MatButtonToggleModule,
    MatIconModule,
    MatTooltipModule,
    PageHeaderComponent,
    ChartCardComponent,
    ChartComponent,
    StatusChipComponent,
  ],
  templateUrl: './processes.component.html',
  styleUrl: './processes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProcessesComponent {
  protected readonly ctx = inject(PlantContext);
  private readonly processService = inject(ProcessService);

  protected readonly fmt = formatNumber;
  protected readonly fmtEnergy = formatEnergy;
  protected readonly fmtPct = formatPercent;

  private readonly perf = loadFor(this.ctx.query, (q) => this.processService.getPerformance(q));
  private readonly year = loadFor(this.ctx.fullPeriodQuery, (q) => this.processService.getPerformance(q));
  protected readonly profile = this.ctx.tenant.profile;
  protected readonly selectedId = signal<string | null>(null);

  protected readonly cards = computed<ProcessCard[]>(() => {
    const perf = this.perf() ?? [];
    return (this.profile()?.processes ?? []).map((def) => {
      const p = perf.find((x) => x.processId === def.id);
      const { tone, label } = benchmarkStatus(def, p?.intensity ?? null);
      return {
        def,
        perf: p,
        benchmarkTone: tone,
        benchmarkLabel: label,
        spark: sparklineChart(p?.daily.map((d) => d.kwh) ?? [], def.color),
      };
    });
  });

  protected readonly selected = computed(() => {
    const largest = [...this.cards()].sort((a, b) => (b.perf?.share ?? 0) - (a.perf?.share ?? 0))[0];
    const id = this.selectedId() ?? largest?.def.id;
    return this.cards().find((c) => c.def.id === id) ?? null;
  });

  protected select(id: string): void {
    this.selectedId.set(id);
  }

  // ---- Charts --------------------------------------------------------------
  protected readonly shareChart = computed(() =>
    rankedBarChart({
      items: this.cards()
        .map((c) => ({
          label: c.def.name,
          value: c.perf?.share ?? 0,
          color: c.def.color,
          display: `${formatPercent(c.perf?.share ?? 0)} · ${formatEnergy(c.perf?.electricityKwh ?? 0)}`,
        }))
        .sort((a, b) => b.value - a.value),
      unit: '%',
    }),
  );

  protected readonly monthlyChart = computed(() => {
    const year = this.year() ?? [];
    const q = this.ctx.query();
    const first = year[0];
    if (!first || !q) return null;
    const months = groupByMonth(first.daily);
    const idx = months.map((m, i) => (m.items.some((d) => inRange(d.date, q.range)) ? i : -1)).filter((i) => i >= 0);
    return timeSeriesChart({
      categories: months.map((m) => formatMonthShort(m.key)),
      series: (this.profile()?.processes ?? []).map((def) => {
        const p = year.find((x) => x.processId === def.id);
        return {
          name: def.name,
          stack: 'process',
          color: def.color,
          data: groupByMonth(p?.daily ?? []).map((m) => Math.round(sumBy(m.items, (d) => d.kwh) / 1000)),
        };
      }),
      unit: 'MWh',
      highlight: idx.length && idx.length < months.length ? { from: idx[0], to: idx[idx.length - 1] } : undefined,
    });
  });

  private readonly window = computed(() => {
    const q = this.ctx.query();
    return q ? contextWindow(q.range, this.ctx.period.coverage()) : null;
  });

  protected readonly trendChart = computed(() => {
    const year = this.year() ?? [];
    const w = this.window();
    const q = this.ctx.query();
    if (!year.length || !w || !q) return null;
    const dates = year[0].daily.filter((d) => inRange(d.date, w)).map((d) => d.date);
    const h = highlightIndexes(dates, q.range);
    return timeSeriesChart({
      categories: dayLabels(dates),
      series: (this.profile()?.processes ?? []).map((def) => ({
        name: def.name,
        type: 'line',
        color: def.color,
        data: (year.find((x) => x.processId === def.id)?.daily ?? [])
          .filter((d) => inRange(d.date, w))
          .map((d) => Math.round(d.kwh / 1000)),
      })),
      unit: 'MWh',
      highlight: h ?? undefined,
    });
  });

  protected readonly benchmarkChart = computed(() => {
    const cards = this.cards().filter((c) => c.def.intensityMeaningful && c.def.benchmark);
    // Index each process to the upper end of its indicative benchmark (=100).
    const items = cards.map((c) => {
      const upper = c.def.benchmark![1];
      const value = c.perf?.intensity ? (c.perf.intensity / upper) * 100 : 0;
      return {
        label: c.def.name,
        value: Math.round(value),
        color: c.def.color,
        display: `${formatNumber(c.perf?.intensity ?? null, 1)} kWh/t (${Math.round(value)})`,
      };
    });
    return rankedBarChart({
      items,
      unit: 'index',
      reference: { label: 'Upper end of indicative benchmark = 100', values: items.map(() => 100) },
    });
  });

  // ---- Detail --------------------------------------------------------------
  protected readonly detail = computed(() => {
    const sel = this.selected();
    const year = this.year();
    const w = this.window();
    const q = this.ctx.query();
    if (!sel || !year || !w || !q) return null;
    const full = year.find((p) => p.processId === sel.def.id)?.daily ?? [];
    const days = full.filter((d) => inRange(d.date, w));
    const h = highlightIndexes(days.map((d) => d.date), q.range) ?? undefined;
    const kwhChart = timeSeriesChart({
      categories: dayLabels(days.map((d) => d.date)),
      series: [{ name: 'Electricity', color: sel.def.color, data: days.map((d) => Math.round(d.kwh / 1000)) }],
      unit: 'MWh',
      highlight: h,
    });
    const outputChart = timeSeriesChart({
      categories: dayLabels(days.map((d) => d.date)),
      series: [{ name: sel.def.outputName, color: sel.def.color, data: days.map((d) => Math.round(d.output)) }],
      unit: sel.def.outputUnit,
      highlight: h,
    });
    const intensity = intensitySeries(full, w, (d) => d.kwh, (d) => d.output);
    const intensityChart = timeSeriesChart({
      categories: intensity.labels,
      series: [{ name: 'Specific electricity', type: 'line', color: sel.def.color, data: intensity.values }],
      unit: `kWh/${sel.def.outputUnit}`,
      valueDigits: 1,
      target: sel.def.benchmark
        ? { value: sel.def.benchmark[1], label: `Benchmark ≤ ${sel.def.benchmark[1]}` }
        : undefined,
    });
    return { kwhChart, outputChart, intensityChart, basis: intensity.basis };
  });
}

function benchmarkStatus(def: ProcessDefinition, intensity: number | null): { tone: Tone; label: string } {
  if (!def.intensityMeaningful || !def.benchmark) return { tone: 'neutral', label: 'No benchmark' };
  if (intensity === null) return { tone: 'neutral', label: 'No output in period' };
  const [, upper] = def.benchmark;
  if (intensity <= upper) return { tone: 'good', label: 'Within indicative benchmark' };
  const gap = (intensity - upper) / upper;
  return gap <= 0.15
    ? { tone: 'warning', label: `${formatPercent(gap, 0)} above benchmark` }
    : { tone: 'critical', label: `${formatPercent(gap, 0)} above benchmark` };
}
