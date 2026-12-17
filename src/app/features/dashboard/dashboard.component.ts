import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { activeDemo, demoPath, ILLUSTRATIVE_PRICE_LABEL, priceFor, sourceById } from '../../demos/demo-context';
import { SERIES } from '../../config/chart-palette';
import { loadFor, PlantContext } from '../../core/context/plant-context';
import { PlantQuery } from '../../models/tenant.model';
import { AuditService } from '../../services/audit.service';
import { EnergyService } from '../../services/energy.service';
import { ProcessService } from '../../services/process.service';
import { ProductionService } from '../../services/production.service';
import { rankedBarChart, scatterChart, timeSeriesChart } from '../../shared/charts/chart-options';
import { ChartComponent } from '../../shared/charts/chart.component';
import { ChartCardComponent } from '../../shared/components/chart-card.component';
import { KpiCardComponent, Tone } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { Segment, SegmentedBarComponent } from '../../shared/components/segmented-bar.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { TargetMeterComponent } from '../../shared/components/target-meter.component';
import { groupByMonth, percentChange, sumBy } from '../../shared/utils/aggregate.utils';
import {
  contextWindow,
  dayLabels,
  highlightIndexes,
  intensitySeries,
} from '../../shared/utils/chart-window.utils';
import { formatDayShort, formatMonthShort, inRange, previousPeriod } from '../../shared/utils/date.utils';
import {
  energyParts,
  formatCompact,
  formatCurrency,
  formatEnergy,
  formatNumber,
  formatPercent,
} from '../../shared/utils/format.utils';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    KpiCardComponent,
    ChartCardComponent,
    ChartComponent,
    SegmentedBarComponent,
    TargetMeterComponent,
    StatusChipComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly ctx = inject(PlantContext);
  private readonly energyService = inject(EnergyService);
  private readonly processService = inject(ProcessService);
  private readonly auditService = inject(AuditService);
  private readonly productionService = inject(ProductionService);

  protected readonly priceLabel = ILLUSTRATIVE_PRICE_LABEL;
  protected readonly demoPath = demoPath;
  protected readonly demo = activeDemo();
  protected readonly profile = this.demo.profile;
  /** Lower-case primary product name for captions, e.g. "cement" or "finished fabric". */
  protected readonly primaryLower = this.profile.primaryProduct.name.toLowerCase();
  protected readonly currencyCode = this.demo.currency.code;
  protected readonly variantNames = this.profile.productVariants.map((v) => v.name).join(' + ');
  protected readonly fmtCurrency = formatCurrency;
  protected readonly fmtEnergy = formatEnergy;
  protected readonly fmtPercent = formatPercent;

  // ---- data ----------------------------------------------------------------
  private readonly previousQuery = computed<PlantQuery | null>(() => {
    const q = this.ctx.query();
    if (!q) return null;
    const prev = previousPeriod(q.range);
    // Only compare when the full previous period has data.
    return prev.start >= this.ctx.period.coverage().start ? { ...q, range: prev } : null;
  });

  protected readonly energy = loadFor(this.ctx.query, (q) => this.energyService.getSummary(q));
  private readonly previous = loadFor(this.previousQuery, (q) => this.energyService.getSummary(q));
  private readonly year = loadFor(this.ctx.fullPeriodQuery, (q) => this.energyService.getSummary(q));
  private readonly production = loadFor(this.ctx.query, (q) => this.productionService.getSummary(q));
  private readonly processes = loadFor(this.ctx.query, (q) => this.processService.getPerformance(q));
  private readonly recommendations = loadFor(this.ctx.query, (q) => this.auditService.getRecommendations(q.facilityId));

  protected readonly target = computed(() => this.ctx.tenant.facility()?.targets.electricityIntensity ?? 0);
  protected readonly comparisonLabel = computed(() => (this.previousQuery() ? 'vs previous period' : ''));

  // ---- KPIs ----------------------------------------------------------------
  protected readonly kpi = computed(() => {
    const e = this.energy();
    if (!e) return null;
    const prev = this.previousQuery() ? this.previous() : undefined;
    const target = this.target();
    const allowanceKwh = e.primaryOutputT * target;
    const excessKwh = Math.max(0, e.electricityKwh - allowanceKwh);
    const intensity = e.electricityIntensity;
    const gap = intensity !== null && target > 0 ? (intensity - target) / target : null;
    const status: Tone = gap === null ? 'neutral' : gap <= 0 ? 'good' : gap <= 0.1 ? 'warning' : 'critical';
    const statusLabel =
      gap === null ? 'No production in period' : gap <= 0 ? 'On or below target' : `${formatPercent(gap)} above target`;
    const elec = energyParts(e.electricityKwh);
    const total = energyParts(e.totalKwh);
    return {
      electricity: elec,
      electricityDelta: prev ? percentChange(e.electricityKwh, prev.electricityKwh) : null,
      total,
      thermalShare: e.totalKwh > 0 ? e.thermalKwh / e.totalKwh : 0,
      totalDelta: prev ? percentChange(e.totalKwh, prev.totalKwh) : null,
      cost: formatCompact(e.cost),
      costDelta: prev ? percentChange(e.cost, prev.cost) : null,
      output: formatNumber(e.primaryOutputT),
      outputDelta: prev ? percentChange(e.primaryOutputT, prev.primaryOutputT) : null,
      intensity: formatNumber(intensity, 1),
      intensityValue: intensity,
      intensityDelta:
        prev && intensity !== null && prev.electricityIntensity !== null
          ? percentChange(intensity, prev.electricityIntensity)
          : null,
      status,
      statusLabel,
      excess: energyParts(excessKwh),
      excessCost: excessKwh * priceFor('electricity').pricePerUnit,
    };
  });

  protected readonly thermal = computed(() => {
    const p = this.production();
    const target = this.ctx.tenant.facility()?.targets.thermalIntensity;
    const profile = this.ctx.tenant.profile();
    if (!p || !target || !profile?.thermalIntensity) return null;
    const value = p.avgThermalIntensity;
    const gap = value === null ? null : (value - target) / target;
    const status: Tone = gap === null ? 'neutral' : gap <= 0 ? 'good' : gap <= 0.05 ? 'warning' : 'critical';
    return {
      label: profile.thermalIntensity.label,
      unit: profile.thermalIntensity.unit,
      value: formatNumber(value, 0),
      status,
      statusLabel: gap === null ? 'No production in period' : gap <= 0 ? 'On or below target' : `${formatPercent(gap)} above target ${target}`,
      caption: `Production-weighted, as recorded · indicative best practice ${profile.thermalIntensity.benchmark.join('–')}`,
    };
  });

  protected readonly openSavings = computed(() => {
    const recs = (this.recommendations() ?? []).filter((r) => r.status !== 'Completed');
    return {
      count: recs.length,
      cost: sumBy(recs, (r) => r.costSavings),
      electricityKwh: sumBy(recs, (r) => r.electricitySavingsKwh),
      top: [...recs].sort((a, b) => b.costSavings - a.costSavings).slice(0, 4),
    };
  });

  // ---- charts --------------------------------------------------------------
  private readonly window = computed(() => {
    const q = this.ctx.query();
    return q ? contextWindow(q.range, this.ctx.period.coverage()) : null;
  });

  private readonly windowDays = computed(() => {
    const y = this.year();
    const w = this.window();
    return y && w ? y.daily.filter((d) => inRange(d.date, w)) : [];
  });

  private readonly highlight = computed(() => {
    const q = this.ctx.query();
    return q ? highlightIndexes(this.windowDays().map((d) => d.date), q.range) : null;
  });

  protected readonly windowNote = computed(() =>
    this.highlight() ? 'Shaded area = selected period; surrounding days shown for context.' : '',
  );

  protected readonly dailyChart = computed(() => {
    const days = this.windowDays();
    const h = this.highlight();
    return timeSeriesChart({
      categories: dayLabels(days.map((d) => d.date)),
      series: [{ name: 'Electricity', data: days.map((d) => Math.round(d.electricityKwh / 1000)), color: SERIES.blue }],
      unit: 'MWh',
      highlight: h ? { ...h } : undefined,
    });
  });

  protected readonly monthlyChart = computed(() => {
    const y = this.year();
    const q = this.ctx.query();
    if (!y || !q) return null;
    const months = groupByMonth(y.daily);
    const selected = months
      .map((m, i) => ({ i, sel: m.items.some((d) => inRange(d.date, q.range)) }))
      .filter((m) => m.sel)
      .map((m) => m.i);
    const highlight =
      selected.length && selected.length < months.length
        ? { from: selected[0], to: selected[selected.length - 1] }
        : undefined;
    return timeSeriesChart({
      categories: months.map((m) => formatMonthShort(m.key)),
      series: [
        {
          name: 'Electricity',
          data: months.map((m) => Math.round(sumBy(m.items, (d) => d.electricityKwh) / 1000)),
          color: SERIES.blue,
        },
      ],
      unit: 'MWh',
      highlight,
    });
  });

  protected readonly trendChart = computed(() => {
    const days = this.windowDays();
    const h = this.highlight();
    return timeSeriesChart({
      categories: dayLabels(days.map((d) => d.date)),
      series: [
        {
          name: sourceById(this.demo.keyFuelId ?? 'electricity').name,
          type: 'line',
          area: true,
          stack: 'energy',
          data: days.map((d) => Math.round(d.thermalKwh / 1000)),
          color: SERIES.orange,
        },
        {
          name: 'Electricity',
          type: 'line',
          area: true,
          stack: 'energy',
          data: days.map((d) => Math.round(d.electricityKwh / 1000)),
          color: SERIES.blue,
        },
      ],
      unit: 'MWh',
      highlight: h ? { ...h } : undefined,
    });
  });

  protected readonly sourceSegments = computed<{ energy: Segment[]; cost: Segment[] }>(() => {
    const e = this.energy();
    if (!e) return { energy: [], cost: [] };
    const sources = e.bySource.map((s) => ({ ...s, def: sourceById(s.sourceId) }));
    return {
      energy: sources.map((s) => ({
        label: s.def.name,
        value: s.energyKwh,
        color: s.def.color,
        display: s.def.unit === 'kWh' ? formatEnergy(s.energyKwh) : `${formatEnergy(s.energyKwh)} · ${formatNumber(s.quantity)} ${s.def.unit}`,
      })),
      cost: sources.map((s) => ({
        label: s.def.name,
        value: s.cost,
        color: s.def.color,
        display: formatCurrency(s.cost),
      })),
    };
  });

  protected readonly scatter = computed(() => {
    const days = this.windowDays().filter((d) => d.primaryOutputT > 0);
    return scatterChart({
      points: days.map((d) => ({ x: d.primaryOutputT, y: Math.round(d.electricityKwh), label: formatDayShort(d.date) })),
      xUnit: 't',
      yUnit: 'kWh',
      color: SERIES.blue,
      seriesName: `Day (${this.primaryLower} output vs electricity)`,
      slope: { value: this.target(), label: `Target ${this.target()} kWh/t` },
    });
  });

  protected readonly intensity = computed(() => {
    const y = this.year();
    const w = this.window();
    if (!y || !w) return null;
    const s = intensitySeries(y.daily, w, (d) => d.electricityKwh, (d) => d.primaryOutputT);
    return {
      basis: s.basis,
      options: timeSeriesChart({
        categories: s.labels,
        series: [{ name: 'Electricity intensity', type: 'line', data: s.values, color: SERIES.blue }],
        unit: 'kWh/t',
        valueDigits: 1,
        target: { value: this.target(), label: `Target ${this.target()}` },
      }),
    };
  });

  protected readonly processChart = computed(() => {
    const perf = this.processes();
    const profile = this.ctx.tenant.profile();
    if (!perf || !profile) return null;
    const items = profile.processes
      .map((def) => {
        const p = perf.find((x) => x.processId === def.id);
        return { label: def.name, value: p?.share ?? 0, color: def.color, display: formatPercent(p?.share ?? 0) };
      })
      .sort((a, b) => b.value - a.value);
    return rankedBarChart({ items, unit: '%' });
  });

  protected processName(id: string): string {
    if (id === 'plant') return 'Plant-wide';
    return this.ctx.tenant.profile()?.processes.find((p) => p.id === id)?.name ?? id;
  }
}
