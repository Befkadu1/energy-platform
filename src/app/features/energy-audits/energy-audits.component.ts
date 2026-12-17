import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { activeCurrency, activeDemo, ILLUSTRATIVE_PRICE_LABEL, sourceById } from '../../demos/demo-context';
import { SERIES } from '../../config/chart-palette';
import { loadFor, PlantContext } from '../../core/context/plant-context';
import { ActionStatus, Audit, AuditStatus, Recommendation, Severity } from '../../models/audit.model';
import { AuditService } from '../../services/audit.service';
import { EnergyService } from '../../services/energy.service';
import { rankedBarChart } from '../../shared/charts/chart-options';
import { ChartComponent } from '../../shared/charts/chart.component';
import { ChartCardComponent } from '../../shared/components/chart-card.component';
import { KpiCardComponent, Tone } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { Segment, SegmentedBarComponent } from '../../shared/components/segmented-bar.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { safeRatio, sumBy } from '../../shared/utils/aggregate.utils';
import { formatDay } from '../../shared/utils/date.utils';
import { formatCurrency, formatEnergy, formatNumber, formatPercent } from '../../shared/utils/format.utils';

type StatusFilter = 'All' | ActionStatus;

@Component({
  selector: 'app-energy-audits',
  imports: [
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
    PageHeaderComponent,
    KpiCardComponent,
    ChartCardComponent,
    ChartComponent,
    SegmentedBarComponent,
    StatusChipComponent,
  ],
  templateUrl: './energy-audits.component.html',
  styleUrl: './energy-audits.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnergyAuditsComponent {
  protected readonly ctx = inject(PlantContext);
  private readonly auditService = inject(AuditService);
  private readonly energyService = inject(EnergyService);

  protected readonly priceLabel = ILLUSTRATIVE_PRICE_LABEL;
  protected readonly currency = activeCurrency().code;
  private readonly demo = activeDemo();
  /** Main thermal fuel of the active demo, used for the fuel-saving labels. */
  protected readonly keyFuel = sourceById(this.demo.keyFuelId ?? 'electricity');
  protected readonly thermalFuelLabel = this.demo.thermalFuelLabel;
  protected readonly fuelHeading = capitalise(this.demo.thermalFuelLabel);
  protected readonly fmt = formatNumber;
  protected readonly fmtCurrency = formatCurrency;
  protected readonly fmtEnergy = formatEnergy;
  protected readonly fmtDay = formatDay;
  protected readonly actionStatuses: ActionStatus[] = ['Pending', 'In Progress', 'Completed'];

  private readonly facilityId = computed(() => this.ctx.tenant.facility()?.id ?? null);
  protected readonly audits = loadFor(this.facilityId, (id) => this.auditService.getAudits(id));
  private readonly loadedRecs = loadFor(this.facilityId, (id) => this.auditService.getRecommendations(id));
  private readonly updatedRecs = signal<Recommendation[] | null>(null);
  protected readonly recommendations = computed(() => this.updatedRecs() ?? this.loadedRecs() ?? []);
  /** Annual baseline (full data period) to express savings as a share of consumption. */
  private readonly baseline = loadFor(this.ctx.fullPeriodQuery, (q) => this.energyService.getSummary(q));

  protected readonly selectedAuditId = signal<string | null>(null);
  protected readonly statusFilter = signal<StatusFilter>('All');
  protected readonly processFilter = signal<string>('all');

  // ---- KPIs ----------------------------------------------------------------
  protected readonly kpi = computed(() => {
    const recs = this.recommendations();
    const audits = this.audits() ?? [];
    const base = this.baseline();
    // Heat recovery generates electricity rather than saving it – reported separately.
    const isGeneration = (r: Recommendation) => r.category === 'Heat recovery';
    const elec = sumBy(recs.filter((r) => !isGeneration(r)), (r) => r.electricitySavingsKwh);
    const generation = sumBy(recs.filter(isGeneration), (r) => r.electricitySavingsKwh);
    const thermal = sumBy(recs, (r) => r.thermalSavingsKwh);
    const coal = sumBy(recs, (r) => r.fuelSavings?.quantity ?? 0);
    const cost = sumBy(recs, (r) => r.costSavings);
    const completed = recs.filter((r) => r.status === 'Completed');
    // Payback excludes large strategic projects (> ETB 100M) which are studies only.
    const quickWins = recs.filter((r) => r.investment < 100_000_000);
    return {
      auditsText: `${audits.filter((a) => a.status === 'Completed').length} completed · ${audits.filter((a) => a.status === 'In progress').length} in progress · ${audits.filter((a) => a.status === 'Planned').length} planned`,
      auditCount: audits.length,
      elec: formatEnergy(elec),
      elecShare: base ? formatPercent(safeRatio(elec, base.electricityKwh)) : '–',
      generation: formatEnergy(generation),
      thermal: formatEnergy(thermal),
      coal: formatNumber(coal),
      thermalShare: base ? formatPercent(safeRatio(thermal, base.thermalKwh)) : '–',
      cost: formatCurrency(cost),
      implemented: formatCurrency(sumBy(completed, (r) => r.costSavings)),
      implementedCount: completed.length,
      count: recs.length,
      payback: formatNumber(safeRatio(sumBy(quickWins, (r) => r.investment), sumBy(quickWins, (r) => r.costSavings)), 1),
    };
  });

  // ---- Audits --------------------------------------------------------------
  protected readonly selectedAudit = computed<Audit | null>(() => {
    const audits = this.audits() ?? [];
    return audits.find((a) => a.id === this.selectedAuditId()) ?? audits[0] ?? null;
  });

  protected auditTone(status: AuditStatus): Tone {
    return status === 'Completed' ? 'good' : status === 'In progress' ? 'info' : 'neutral';
  }

  protected auditIcon(status: AuditStatus): string {
    return status === 'Completed' ? 'task_alt' : status === 'In progress' ? 'pending' : 'event';
  }

  protected severityTone(s: Severity): Tone {
    return s === 'High' ? 'critical' : s === 'Medium' ? 'warning' : 'neutral';
  }

  protected actionTone(s: ActionStatus): Tone {
    return s === 'Completed' ? 'good' : s === 'In Progress' ? 'info' : 'neutral';
  }

  protected actionIcon(s: ActionStatus): string {
    return s === 'Completed' ? 'check_circle' : s === 'In Progress' ? 'autorenew' : 'schedule';
  }

  protected auditSavings(audit: Audit): number {
    return sumBy(
      this.recommendations().filter((r) => r.auditId === audit.id),
      (r) => r.costSavings,
    );
  }

  protected auditRecs(audit: Audit): Recommendation[] {
    return this.recommendations().filter((r) => r.auditId === audit.id);
  }

  protected processName(id: string): string {
    if (id === 'plant') return 'Plant-wide';
    return this.ctx.tenant.profile()?.processes.find((p) => p.id === id)?.name ?? id;
  }

  protected scopeText(audit: Audit): string {
    return audit.scope.map((s) => this.processName(s)).join(', ');
  }

  // ---- Recommendations table ----------------------------------------------
  protected readonly processOptions = computed(() => {
    const ids = [...new Set(this.recommendations().map((r) => r.processId))];
    return ids.map((id) => ({ id, name: this.processName(id) }));
  });

  protected readonly filtered = computed(() =>
    this.recommendations()
      .filter((r) => this.statusFilter() === 'All' || r.status === this.statusFilter())
      .filter((r) => this.processFilter() === 'all' || r.processId === this.processFilter())
      .sort((a, b) => b.costSavings - a.costSavings),
  );

  protected readonly columns = ['title', 'process', 'electricity', 'thermal', 'cost', 'investment', 'payback', 'priority', 'status'];

  protected payback(r: Recommendation): string {
    const years = safeRatio(r.investment, r.costSavings);
    if (years === null) return '–';
    return years < 1 ? `${formatNumber(years * 12, 0)} mo` : `${formatNumber(years, 1)} yr`;
  }

  protected async setStatus(r: Recommendation, status: ActionStatus): Promise<void> {
    const facilityId = this.facilityId();
    if (!facilityId) return;
    this.updatedRecs.set(await firstValueFrom(this.auditService.updateRecommendationStatus(facilityId, r.id, status)));
  }

  protected statusCount(s: StatusFilter): number {
    return s === 'All' ? this.recommendations().length : this.recommendations().filter((r) => r.status === s).length;
  }

  // ---- Charts --------------------------------------------------------------
  protected readonly savingsByProcess = computed(() => {
    const profile = this.ctx.tenant.profile();
    const byProcess = this.processOptions().map((p) => {
      const recs = this.recommendations().filter((r) => r.processId === p.id);
      const value = sumBy(recs, (r) => r.costSavings);
      return {
        label: p.name,
        value,
        color: profile?.processes.find((x) => x.id === p.id)?.color ?? SERIES.neutral,
        display: `${formatCurrency(value)}/yr`,
      };
    });
    return rankedBarChart({ items: byProcess.sort((a, b) => b.value - a.value), unit: this.currency });
  });

  protected readonly statusSegments = computed<Segment[]>(() => {
    const colors: Record<ActionStatus, string> = {
      Completed: SERIES.green,
      'In Progress': SERIES.blue,
      Pending: SERIES.neutral,
    };
    return this.actionStatuses.map((s) => {
      const value = sumBy(
        this.recommendations().filter((r) => r.status === s),
        (r) => r.costSavings,
      );
      return { label: s, value, color: colors[s], display: `${formatCurrency(value)}/yr` };
    });
  });
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
