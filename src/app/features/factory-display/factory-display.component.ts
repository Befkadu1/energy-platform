import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { activeDemo, demoPath } from '../../demos/demo-context';
import { SERIES } from '../../config/chart-palette';
import { loadFor } from '../../core/context/plant-context';
import { TenantContextService } from '../../core/context/tenant-context.service';
import { PlantQuery } from '../../models/tenant.model';
import { EnergyService } from '../../services/energy.service';
import { ProcessService } from '../../services/process.service';
import { ProductionService } from '../../services/production.service';
import { rankedBarChart, timeSeriesChart } from '../../shared/charts/chart-options';
import { ChartComponent } from '../../shared/charts/chart.component';
import { Tone } from '../../shared/components/kpi-card.component';
import { TargetMeterComponent } from '../../shared/components/target-meter.component';
import { safeRatio } from '../../shared/utils/aggregate.utils';
import { intensitySeries } from '../../shared/utils/chart-window.utils';
import {
  addDays,
  clampRange,
  formatDayLong,
  formatDayShort,
  formatMonth,
  startOfMonth,
} from '../../shared/utils/date.utils';
import { formatNumber, formatPercent } from '../../shared/utils/format.utils';

type ViewId = 'overview' | 'processes' | 'trends';

const VIEWS: { id: ViewId; label: string }[] = [
  { id: 'overview', label: 'Report day overview' },
  { id: 'processes', label: 'Process consumption' },
  { id: 'trends', label: '30-day trends' },
];

/**
 * Full-screen display for factory TVs. Uses the latest available day of the
 * demonstration data – it never claims to show live meter readings.
 * Query params: ?view=overview|processes|trends · ?rotate=<seconds|0> · ?date=yyyy-mm-dd
 */
@Component({
  selector: 'app-factory-display',
  imports: [RouterLink, MatIconModule, MatTooltipModule, ChartComponent, TargetMeterComponent],
  templateUrl: './factory-display.component.html',
  styleUrl: './factory-display.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FactoryDisplayComponent {
  private readonly tenant = inject(TenantContextService);
  private readonly energyService = inject(EnergyService);
  private readonly productionService = inject(ProductionService);
  private readonly processService = inject(ProcessService);

  /** Route query params (component input binding). */
  readonly view = input<string>();
  readonly rotate = input<string>();
  readonly date = input<string>();

  protected readonly views = VIEWS;
  protected readonly demo = activeDemo();
  protected readonly demoPath = demoPath;
  protected readonly intermediateLower = (this.demo.profile.intermediateProduct?.name ?? '').toLowerCase();
  protected readonly primaryLower = this.demo.profile.primaryProduct.name.toLowerCase();
  protected readonly fmt = formatNumber;
  protected readonly fmtPct = formatPercent;

  private readonly manualView = signal<ViewId | null>(null);
  private readonly tick = signal(0);
  protected readonly paused = signal(false);
  protected readonly now = signal(new Date());
  protected readonly isFullscreen = signal(false);

  protected readonly rotateSeconds = computed(() => {
    const v = Number(this.rotate() ?? 25);
    return Number.isFinite(v) && v >= 5 ? v : 0;
  });

  protected readonly activeIndex = computed(() => {
    const manual = this.manualView();
    if (manual) return VIEWS.findIndex((v) => v.id === manual);
    const fromParam = VIEWS.findIndex((v) => v.id === this.view());
    return (Math.max(0, fromParam) + this.tick()) % VIEWS.length;
  });
  protected readonly active = computed(() => VIEWS[this.activeIndex()]);

  // ---- data scope ------------------------------------------------------------
  protected readonly reportDay = computed(() => {
    const d = this.date();
    const { start, end } = this.demo.coverage;
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= start && d <= end ? d : this.demo.referenceDate;
  });

  private scoped(range: { start: string; end: string }): PlantQuery | null {
    const f = this.tenant.facility();
    return f ? { companyId: f.companyId, facilityId: f.id, range: clampRange(range, this.demo.coverage) } : null;
  }

  private readonly dayQuery = computed(() => this.scoped({ start: this.reportDay(), end: this.reportDay() }));
  private readonly mtdQuery = computed(() => this.scoped({ start: startOfMonth(this.reportDay()), end: this.reportDay() }));
  private readonly trendQuery = computed(() =>
    this.scoped({ start: addDays(this.reportDay(), -36), end: this.reportDay() }),
  );

  private readonly dayEnergy = loadFor(this.dayQuery, (q) => this.energyService.getSummary(q));
  private readonly mtdEnergy = loadFor(this.mtdQuery, (q) => this.energyService.getSummary(q));
  private readonly mtdProduction = loadFor(this.mtdQuery, (q) => this.productionService.getSummary(q));
  private readonly dayProduction = loadFor(this.dayQuery, (q) => this.productionService.getSummary(q));
  private readonly dayProcesses = loadFor(this.dayQuery, (q) => this.processService.getPerformance(q));
  private readonly trendEnergy = loadFor(this.trendQuery, (q) => this.energyService.getSummary(q));
  private readonly hourly = loadFor(this.dayQuery, (q) => this.energyService.getHourlyProfile(q.facilityId, q.range.end));

  protected readonly facility = this.tenant.facility;
  protected readonly company = this.tenant.company;
  protected readonly target = computed(() => this.facility()?.targets.electricityIntensity ?? 0);
  protected readonly reportDayLabel = computed(() => formatDayLong(this.reportDay()));
  protected readonly monthLabel = computed(() => formatMonth(this.reportDay()));

  // ---- KPIs --------------------------------------------------------------------
  protected readonly kpi = computed(() => {
    const day = this.dayEnergy();
    const mtd = this.mtdEnergy();
    const prod = this.mtdProduction();
    const dayProd = this.dayProduction();
    const facility = this.facility();
    if (!day || !mtd || !prod || !facility) return null;
    const target = facility.targets.electricityIntensity;
    const tone = (v: number | null): Tone =>
      v === null ? 'neutral' : v <= target ? 'good' : v <= target * 1.1 ? 'warning' : 'critical';
    const plan = facility.targets.plannedDailyOutput * prod.days;
    return {
      dayMwh: formatNumber(day.electricityKwh / 1000, 0),
      dayIntensity: day.electricityIntensity,
      dayIntensityTone: tone(day.electricityIntensity),
      mtdIntensity: mtd.electricityIntensity,
      mtdIntensityTone: tone(mtd.electricityIntensity),
      dayCement: formatNumber(day.primaryOutputT),
      mtdCement: formatNumber(prod.primaryOutputT),
      mtdClinker: formatNumber(prod.intermediateOutputT),
      planPct: safeRatio(prod.primaryOutputT, plan),
      plan: formatNumber(plan),
      thermal: dayProd?.avgThermalIntensity ?? null,
      thermalTarget: facility.targets.thermalIntensity ?? null,
      mtdMwh: formatNumber(mtd.electricityKwh / 1000, 0),
    };
  });

  protected toneLabel(tone: Tone): string {
    return tone === 'good' ? 'On target' : tone === 'warning' ? 'Slightly above target' : tone === 'critical' ? 'Above target' : 'No output';
  }

  protected toneIcon(tone: Tone): string {
    return tone === 'good' ? 'check_circle' : tone === 'warning' ? 'warning' : tone === 'critical' ? 'error' : 'remove';
  }

  // ---- charts -------------------------------------------------------------------
  protected readonly hourlyChart = computed(() => {
    const h = this.hourly();
    if (!h) return null;
    return timeSeriesChart({
      mode: 'dark',
      fontSize: 15,
      categories: h.hours.map((p) => `${String(p.hour).padStart(2, '0')}:00`),
      series: [{ name: 'Electricity (simulated)', color: SERIES.blue, data: h.hours.map((p) => p.kwh) }],
      unit: 'kWh',
      legend: false,
    });
  });

  protected readonly processRows = computed(() => {
    const perf = this.dayProcesses() ?? [];
    return (this.tenant.profile()?.processes ?? []).map((def) => {
      const p = perf.find((x) => x.processId === def.id);
      return {
        def,
        mwh: (p?.electricityKwh ?? 0) / 1000,
        share: p?.share ?? 0,
        output: p?.output ?? 0,
        intensity: p?.intensity ?? null,
        running: (p?.runHours ?? 0) > 0,
      };
    });
  });

  protected readonly processChart = computed(() =>
    rankedBarChart({
      mode: 'dark',
      fontSize: 15,
      items: [...this.processRows()]
        .sort((a, b) => b.mwh - a.mwh)
        .map((r) => ({
          label: r.def.name,
          value: Math.round(r.mwh * 10) / 10,
          color: r.def.color,
          display: `${formatNumber(r.mwh, 1)} MWh · ${formatPercent(r.share, 0)}`,
        })),
      unit: 'MWh',
    }),
  );

  private readonly trendDays = computed(() => {
    const t = this.trendEnergy();
    return t ? t.daily.slice(-30) : [];
  });

  protected readonly trendChart = computed(() =>
    timeSeriesChart({
      mode: 'dark',
      fontSize: 14,
      categories: this.trendDays().map((d) => formatDayShort(d.date)),
      series: [{ name: 'Electricity', color: SERIES.blue, data: this.trendDays().map((d) => Math.round(d.electricityKwh / 1000)) }],
      unit: 'MWh',
      legend: false,
      zoom: false,
    }),
  );

  protected readonly intensityChart = computed(() => {
    const t = this.trendEnergy();
    const days = this.trendDays();
    if (!t || !days.length) return null;
    const s = intensitySeries(
      t.daily,
      { start: days[0].date, end: days[days.length - 1].date },
      (d) => d.electricityKwh,
      (d) => d.primaryOutputT,
    );
    return timeSeriesChart({
      mode: 'dark',
      fontSize: 14,
      categories: s.labels,
      series: [{ name: `Intensity (${s.basis})`, type: 'line', color: SERIES.blue, data: s.values }],
      unit: 'kWh/t',
      valueDigits: 1,
      legend: false,
      zoom: false,
      target: { value: this.target(), label: `Target ${this.target()}` },
    });
  });

  // ---- controls -------------------------------------------------------------------
  constructor() {
    const destroyRef = inject(DestroyRef);
    let elapsed = 0;
    const timer = setInterval(() => {
      this.now.set(new Date());
      const seconds = this.rotateSeconds();
      if (!this.paused() && seconds > 0 && !this.manualView()) {
        elapsed += 1;
        this.progress.set(Math.min(1, elapsed / seconds));
        if (elapsed >= seconds) {
          elapsed = 0;
          this.tick.update((t) => t + 1);
        }
      }
    }, 1000);
    const onFs = () => this.isFullscreen.set(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    destroyRef.onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('fullscreenchange', onFs);
    });
  }

  protected readonly progress = signal(0);

  protected show(index: number): void {
    this.manualView.set(null);
    const base = Math.max(0, VIEWS.findIndex((v) => v.id === this.view()));
    // Align the rotation counter so the chosen view is shown now and rotation continues from it.
    this.tick.set((index - base + VIEWS.length) % VIEWS.length);
    this.progress.set(0);
  }

  protected next(step: number): void {
    this.show((this.activeIndex() + step + VIEWS.length) % VIEWS.length);
  }

  protected togglePause(): void {
    this.paused.update((p) => !p);
  }

  protected toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  }

  protected clock(): string {
    return this.now().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
}
