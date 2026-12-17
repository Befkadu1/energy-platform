import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { activeCurrency, activeDemo, ILLUSTRATIVE_PRICE_LABEL, sourceById } from '../../demos/demo-context';
import { SERIES } from '../../config/chart-palette';
import { loadFor, PlantContext } from '../../core/context/plant-context';
import { DailyEnergyPoint, FacilityEnergySource } from '../../models/energy.model';
import { EnergyService } from '../../services/energy.service';
import { timeSeriesChart } from '../../shared/charts/chart-options';
import { ChartComponent } from '../../shared/charts/chart.component';
import { ChartCardComponent } from '../../shared/components/chart-card.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { groupByMonth, safeRatio, sumBy } from '../../shared/utils/aggregate.utils';
import { contextWindow, dayLabels, highlightIndexes } from '../../shared/utils/chart-window.utils';
import { formatDay, formatMonth, formatMonthShort, inRange } from '../../shared/utils/date.utils';
import { energyParts, formatCurrency, formatEnergy, formatNumber, formatPercent } from '../../shared/utils/format.utils';

interface HistoryRow {
  key: string;
  label: string;
  electricityKwh: number;
  coalT: number;
  coalMwh: number;
  totalMwh: number;
  cost: number;
  outputT: number;
  intensity: number | null;
}

@Component({
  selector: 'app-energy-consumption',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    PageHeaderComponent,
    KpiCardComponent,
    ChartCardComponent,
    ChartComponent,
    StatusChipComponent,
  ],
  templateUrl: './energy-consumption.component.html',
  styleUrl: './energy-consumption.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnergyConsumptionComponent {
  protected readonly ctx = inject(PlantContext);
  private readonly energyService = inject(EnergyService);

  protected readonly priceLabel = ILLUSTRATIVE_PRICE_LABEL;
  protected readonly currency = activeCurrency().code;
  private readonly demo = activeDemo();
  /** Main thermal fuel of the active demo (catalogue id, unit and short name drive the labels). */
  protected readonly keyFuelId = this.demo.keyFuelId ?? '';
  protected readonly keyFuel = sourceById(this.keyFuelId || 'electricity');
  protected readonly fuelHeading = capitalise(this.demo.thermalFuelLabel);
  protected readonly primaryName = this.demo.profile.primaryProduct.name;
  protected readonly primaryLower = this.primaryName.toLowerCase();
  protected readonly fmt = formatNumber;
  protected readonly fmtEnergy = formatEnergy;
  protected readonly fmtCurrency = formatCurrency;

  protected readonly summary = loadFor(this.ctx.query, (q) => this.energyService.getSummary(q));
  private readonly year = loadFor(this.ctx.fullPeriodQuery, (q) => this.energyService.getSummary(q));
  private readonly sources = loadFor(this.ctx.query, (q) => this.energyService.getSources(q.facilityId));

  // ---- KPIs ----------------------------------------------------------------
  protected readonly kpi = computed(() => {
    const s = this.summary();
    if (!s) return null;
    const coal = s.bySource.find((b) => b.sourceId === this.keyFuelId);
    return {
      electricity: energyParts(s.electricityKwh),
      avgDaily: energyParts(s.days ? s.electricityKwh / s.days : 0),
      coalT: formatNumber(coal?.quantity ?? 0),
      coalEnergy: formatEnergy(coal?.energyKwh ?? 0),
      total: energyParts(s.totalKwh),
      cost: formatCurrency(s.cost),
      costPerT: formatNumber(safeRatio(s.cost, s.primaryOutputT), 0),
    };
  });

  // ---- Catalogue -----------------------------------------------------------
  protected readonly catalogue = computed(() => {
    const s = this.summary();
    return (this.sources() ?? []).map((fs: FacilityEnergySource) => {
      const consumption = s?.bySource.find((b) => b.sourceId === fs.source.id);
      return { ...fs, consumption };
    });
  });
  protected readonly meteredCount = computed(() => this.catalogue().filter((c) => c.status === 'metered').length);

  // ---- Charts --------------------------------------------------------------
  private readonly meteredIds = computed(() => this.summary()?.bySource.map((b) => b.sourceId) ?? []);

  private readonly months = computed(() => (this.year() ? groupByMonth(this.year()!.daily) : []));
  private readonly monthHighlight = computed(() => {
    const q = this.ctx.query();
    const months = this.months();
    if (!q) return undefined;
    const idx = months.map((m, i) => (m.items.some((d) => inRange(d.date, q.range)) ? i : -1)).filter((i) => i >= 0);
    return idx.length && idx.length < months.length ? { from: idx[0], to: idx[idx.length - 1] } : undefined;
  });

  protected readonly monthlyCostChart = computed(() =>
    timeSeriesChart({
      categories: this.months().map((m) => formatMonthShort(m.key)),
      series: this.meteredIds().map((id) => {
        const def = sourceById(id);
        const price = this.sources()?.find((s) => s.source.id === id)?.price.pricePerUnit ?? 0;
        return {
          name: def.name,
          stack: 'cost',
          color: def.color,
          data: this.months().map((m) => Math.round((sumBy(m.items, (d) => d.bySource[id] ?? 0) * price) / 1e6 * 10) / 10),
        };
      }),
      unit: `M ${this.currency}`,
      valueDigits: 1,
      highlight: this.monthHighlight(),
    }),
  );

  protected readonly monthlyEnergyChart = computed(() =>
    timeSeriesChart({
      categories: this.months().map((m) => formatMonthShort(m.key)),
      series: this.meteredIds().map((id) => {
        const def = sourceById(id);
        return {
          name: def.name,
          stack: 'energy',
          color: def.color,
          data: this.months().map((m) => Math.round((sumBy(m.items, (d) => d.bySource[id] ?? 0) * def.kwhPerUnit) / 1000)),
        };
      }),
      unit: 'MWh',
      highlight: this.monthHighlight(),
    }),
  );

  private readonly windowDays = computed<DailyEnergyPoint[]>(() => {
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

  /** One small chart per metered source, each in its own physical unit. */
  protected readonly dailyCharts = computed(() =>
    this.meteredIds().map((id) => {
      const def = sourceById(id);
      const isKwh = def.unit === 'kWh';
      return {
        id,
        title: def.name,
        unit: isKwh ? 'MWh/day' : `${def.unit}/day`,
        options: timeSeriesChart({
          categories: dayLabels(this.windowDays().map((d) => d.date)),
          series: [
            {
              name: def.name,
              color: def.color,
              data: this.windowDays().map((d) =>
                isKwh ? Math.round((d.bySource[id] ?? 0) / 1000) : Math.round((d.bySource[id] ?? 0) * 10) / 10,
              ),
            },
          ],
          unit: isKwh ? 'MWh' : def.unit,
          valueDigits: isKwh ? 0 : 1,
          highlight: this.dayHighlight(),
        }),
      };
    }),
  );

  protected readonly comparisonChart = computed(() => {
    const s = this.summary();
    if (!s) return null;
    const ids = s.bySource.map((b) => b.sourceId);
    return timeSeriesChart({
      categories: ids.map((id) => sourceById(id).name),
      series: [
        {
          name: 'Share of final energy',
          color: SERIES.blue,
          data: s.bySource.map((b) => Math.round((b.energyKwh / (s.totalKwh || 1)) * 1000) / 10),
        },
        {
          name: 'Share of energy cost',
          color: SERIES.violet,
          data: s.bySource.map((b) => Math.round((b.cost / (s.cost || 1)) * 1000) / 10),
        },
      ],
      unit: '%',
      valueDigits: 1,
      legend: true,
    });
  });

  protected readonly costPerUnitEnergy = computed(() => {
    const s = this.summary();
    return (s?.bySource ?? []).map((b) => ({
      name: sourceById(b.sourceId).name,
      etbPerMwh: safeRatio(b.cost, b.energyKwh / 1000),
    }));
  });

  // ---- History table -------------------------------------------------------
  protected readonly granularity = signal<'daily' | 'monthly'>('daily');
  protected readonly sort = signal<Sort>({ active: 'key', direction: 'desc' });
  protected readonly page = signal({ index: 0, size: 10 });
  protected readonly columns = ['key', 'electricityKwh', 'coalT', 'coalMwh', 'totalMwh', 'cost', 'outputT', 'intensity'];

  private readonly historyRows = computed<HistoryRow[]>(() => {
    const s = this.summary();
    if (!s) return [];
    const toRow = (key: string, label: string, items: DailyEnergyPoint[]): HistoryRow => {
      const electricityKwh = sumBy(items, (d) => d.electricityKwh);
      const coalT = sumBy(items, (d) => d.bySource[this.keyFuelId] ?? 0);
      const outputT = sumBy(items, (d) => d.primaryOutputT);
      return {
        key,
        label,
        electricityKwh,
        coalT,
        coalMwh: sumBy(items, (d) => d.thermalKwh) / 1000,
        totalMwh: sumBy(items, (d) => d.totalKwh) / 1000,
        cost: sumBy(items, (d) => d.cost),
        outputT,
        intensity: safeRatio(electricityKwh, outputT),
      };
    };
    return this.granularity() === 'daily'
      ? s.daily.map((d) => toRow(d.date, formatDay(d.date), [d]))
      : groupByMonth(s.daily).map((m) => toRow(m.key, formatMonth(m.key), m.items));
  });

  protected readonly sortedRows = computed(() => {
    const { active, direction } = this.sort();
    const rows = [...this.historyRows()];
    if (!direction) return rows;
    const key = active as keyof HistoryRow;
    rows.sort((a, b) => {
      const av = a[key] ?? -1;
      const bv = b[key] ?? -1;
      return (av < bv ? -1 : av > bv ? 1 : 0) * (direction === 'asc' ? 1 : -1);
    });
    return rows;
  });

  protected readonly pageRows = computed(() => {
    const { index, size } = this.page();
    return this.sortedRows().slice(index * size, index * size + size);
  });

  protected readonly totalRows = computed(() => this.historyRows().length);

  protected onSort(sort: Sort): void {
    this.sort.set(sort);
    this.page.update((p) => ({ ...p, index: 0 }));
  }

  protected onPage(e: PageEvent): void {
    this.page.set({ index: e.pageIndex, size: e.pageSize });
  }

  protected setGranularity(value: 'daily' | 'monthly'): void {
    this.granularity.set(value);
    this.page.update((p) => ({ ...p, index: 0 }));
  }

  protected exportCsv(): void {
    const header = [
      'Period',
      'Electricity (kWh)',
      `${this.fuelHeading} (${this.keyFuel.unit})`,
      `${this.fuelHeading} energy (MWh)`,
      'Total final energy (MWh)',
      `Illustrative cost (${this.currency})`,
      `${this.primaryName} (t)`,
      'Electricity intensity (kWh/t)',
    ];
    const lines = this.sortedRows().map((r) =>
      [
        r.key,
        Math.round(r.electricityKwh),
        r.coalT.toFixed(1),
        r.coalMwh.toFixed(1),
        r.totalMwh.toFixed(1),
        Math.round(r.cost),
        Math.round(r.outputT),
        r.intensity === null ? '' : r.intensity.toFixed(1),
      ].join(','),
    );
    const csv = [
      '# Demonstration data - mock values; costs use illustrative prices (not actual purchase prices)',
      header.join(','),
      ...lines,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `energy-consumption-${this.granularity()}-demo.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  protected percent(v: number): string {
    return formatPercent(v);
  }
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
