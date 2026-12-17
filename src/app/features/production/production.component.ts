import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { SERIES } from '../../config/chart-palette';
import { activeDemo } from '../../demos/demo-context';
import { loadFor, PlantContext } from '../../core/context/plant-context';
import { EnergyService } from '../../services/energy.service';
import { ProcessService } from '../../services/process.service';
import { ProductionService } from '../../services/production.service';
import { timeSeriesChart } from '../../shared/charts/chart-options';
import { ChartComponent } from '../../shared/charts/chart.component';
import { ChartCardComponent } from '../../shared/components/chart-card.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { Segment, SegmentedBarComponent } from '../../shared/components/segmented-bar.component';
import { TargetMeterComponent } from '../../shared/components/target-meter.component';
import { groupByMonth, movingAverage, safeRatio, sumBy } from '../../shared/utils/aggregate.utils';
import { contextWindow, dayLabels, highlightIndexes } from '../../shared/utils/chart-window.utils';
import { formatMonthShort, inRange } from '../../shared/utils/date.utils';
import { formatNumber, formatPercent, formatTonnes } from '../../shared/utils/format.utils';

@Component({
  selector: 'app-production',
  imports: [
    MatIconModule,
    MatTableModule,
    PageHeaderComponent,
    KpiCardComponent,
    ChartCardComponent,
    ChartComponent,
    SegmentedBarComponent,
    TargetMeterComponent,
  ],
  templateUrl: './production.component.html',
  styleUrl: './production.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductionComponent {
  protected readonly ctx = inject(PlantContext);
  private readonly productionService = inject(ProductionService);
  private readonly energyService = inject(EnergyService);
  private readonly processService = inject(ProcessService);

  protected readonly fmt = formatNumber;
  protected readonly fmtPct = formatPercent;

  protected readonly summary = loadFor(this.ctx.query, (q) => this.productionService.getSummary(q));
  private readonly year = loadFor(this.ctx.fullPeriodQuery, (q) => this.productionService.getSummary(q));
  private readonly energy = loadFor(this.ctx.query, (q) => this.energyService.getSummary(q));
  private readonly energyYear = loadFor(this.ctx.fullPeriodQuery, (q) => this.energyService.getSummary(q));
  private readonly processes = loadFor(this.ctx.query, (q) => this.processService.getPerformance(q));

  protected readonly profile = this.ctx.tenant.profile;
  /** Wording comes from the active industry profile, e.g. "Cement" / "cement" for the cement demo. */
  protected readonly primaryName = activeDemo().profile.primaryProduct.name;
  protected readonly primaryLower = this.primaryName.toLowerCase();
  protected readonly intermediateName = activeDemo().profile.intermediateProduct?.name ?? '';
  protected readonly intermediateLower = this.intermediateName.toLowerCase();
  protected readonly productNote = activeDemo().profile.productNote;
  protected readonly target = computed(() => this.ctx.tenant.facility()?.targets.electricityIntensity ?? 0);

  protected readonly kpi = computed(() => {
    const s = this.summary();
    const e = this.energy();
    const facility = this.ctx.tenant.facility();
    if (!s || !e || !facility) return null;
    const plan = facility.targets.plannedDailyOutput * s.days;
    return {
      cement: formatNumber(s.primaryOutputT),
      clinker: formatNumber(s.intermediateOutputT),
      avgDaily: formatNumber(safeRatio(s.primaryOutputT, s.days), 0),
      operatingDays: `${s.operatingDays} of ${s.days} days with ${this.primaryLower} output`,
      dispatch: formatNumber(s.dispatchT),
      intensity: formatNumber(e.electricityIntensity, 1),
      plan,
      planPct: safeRatio(s.primaryOutputT, plan),
      kilnDays: s.daily.filter((d) => d.intermediateOutputT > 0).length,
      days: s.days,
    };
  });

  protected readonly productMix = computed<Segment[]>(() => {
    const s = this.summary();
    const profile = this.profile();
    if (!s || !profile) return [];
    return profile.productVariants.map((v) => {
      const t = s.byProduct.find((p) => p.productId === v.id)?.tonnes ?? 0;
      return { label: v.name, value: t, color: v.color ?? SERIES.neutral, display: formatTonnes(t) };
    });
  });

  // ---- Charts --------------------------------------------------------------
  private readonly windowDays = computed(() => {
    const y = this.year();
    const q = this.ctx.query();
    if (!y || !q) return [];
    const w = contextWindow(q.range, this.ctx.period.coverage());
    return y.daily.filter((d) => inRange(d.date, w));
  });
  private readonly dayHighlight = computed(() => {
    const q = this.ctx.query();
    return q ? (highlightIndexes(this.windowDays().map((d) => d.date), q.range) ?? undefined) : undefined;
  });

  protected readonly dailyChart = computed(() => {
    const profile = this.profile();
    const days = this.windowDays();
    return timeSeriesChart({
      categories: dayLabels(days.map((d) => d.date)),
      series: (profile?.productVariants ?? []).map((v) => ({
        name: v.name,
        stack: 'product',
        color: v.color ?? SERIES.neutral,
        data: days.map((d) => Math.round(d.products[v.id] ?? 0)),
      })),
      unit: 't',
      highlight: this.dayHighlight(),
    });
  });

  private readonly months = computed(() => (this.year() ? groupByMonth(this.year()!.daily) : []));
  private readonly monthHighlight = computed(() => {
    const q = this.ctx.query();
    const months = this.months();
    if (!q) return undefined;
    const idx = months.map((m, i) => (m.items.some((d) => inRange(d.date, q.range)) ? i : -1)).filter((i) => i >= 0);
    return idx.length && idx.length < months.length ? { from: idx[0], to: idx[idx.length - 1] } : undefined;
  });

  protected readonly monthlyChart = computed(() => {
    const profile = this.profile();
    return timeSeriesChart({
      categories: this.months().map((m) => formatMonthShort(m.key)),
      series: [
        {
          name: profile?.primaryProduct.name ?? 'Product',
          color: SERIES.blue,
          data: this.months().map((m) => Math.round(sumBy(m.items, (d) => d.primaryOutputT))),
        },
        {
          name: profile?.intermediateProduct?.name ?? 'Intermediate',
          color: SERIES.green,
          data: this.months().map((m) => Math.round(sumBy(m.items, (d) => d.intermediateOutputT))),
        },
      ],
      unit: 't',
      highlight: this.monthHighlight(),
      legend: true,
    });
  });

  protected readonly trendChart = computed(() => {
    const y = this.year();
    const q = this.ctx.query();
    const profile = this.profile();
    if (!y || !q) return null;
    const w = contextWindow(q.range, this.ctx.period.coverage(), 30);
    const cementAvg = movingAverage(y.daily.map((d) => d.primaryOutputT), 7);
    const clinkerAvg = movingAverage(y.daily.map((d) => d.intermediateOutputT), 7);
    const idx = y.daily.map((d, i) => (inRange(d.date, w) ? i : -1)).filter((i) => i >= 0);
    return timeSeriesChart({
      categories: dayLabels(idx.map((i) => y.daily[i].date)),
      series: [
        { name: `${profile?.primaryProduct.name} (7-day avg)`, type: 'line', color: SERIES.blue, data: idx.map((i) => Math.round(cementAvg[i])) },
        { name: `${profile?.intermediateProduct?.name} (7-day avg)`, type: 'line', color: SERIES.green, data: idx.map((i) => Math.round(clinkerAvg[i])) },
      ],
      unit: 't/day',
      target: { value: this.ctx.tenant.facility()?.targets.plannedDailyOutput ?? 0, label: `Plan (${this.primaryLower})` },
    });
  });

  protected readonly intensityChart = computed(() => {
    const e = this.energyYear();
    if (!e) return null;
    const months = groupByMonth(e.daily);
    return timeSeriesChart({
      categories: months.map((m) => formatMonthShort(m.key)),
      series: [
        {
          name: 'Electricity intensity',
          color: SERIES.blue,
          data: months.map((m) => {
            const r = safeRatio(sumBy(m.items, (d) => d.electricityKwh), sumBy(m.items, (d) => d.primaryOutputT));
            return r === null ? null : Math.round(r * 10) / 10;
          }),
        },
      ],
      unit: 'kWh/t',
      valueDigits: 1,
      target: { value: this.target(), label: `Target ${this.target()}` },
      highlight: this.monthHighlight(),
    });
  });

  /** Output of every process in its own unit – generic, driven by the industry profile. */
  protected readonly processRows = computed(() => {
    const profile = this.profile();
    const perf = this.processes() ?? [];
    return (profile?.processes ?? []).map((def) => {
      const p = perf.find((x) => x.processId === def.id);
      return {
        def,
        output: p?.output ?? 0,
        runHours: p?.runHours ?? 0,
        utilisation: p?.utilisation ?? 0,
        intensity: def.intensityMeaningful ? (p?.intensity ?? null) : null,
      };
    });
  });
  protected readonly processColumns = ['process', 'output', 'runHours', 'utilisation', 'intensity'];
}
