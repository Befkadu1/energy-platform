import { energySourceById } from '../config/energy-sources.config';
import { priceFor } from '../config/energy-prices.config';
import { Audit, Recommendation, Severity, ActionStatus } from '../models/audit.model';
import { PlantDay } from '../models/plant.model';
import { sumBy } from '../shared/utils/aggregate.utils';
import { formatNumber } from '../shared/utils/format.utils';

/**
 * Sample audits and recommendations for the demonstration plant.
 * Savings are estimated against the FY 2017/18 mock baseline so that every
 * figure is consistent with the dashboards. Costs use illustrative prices.
 */
export interface AuditDataset {
  audits: Audit[];
  recommendations: Recommendation[];
}

const KWH_PER_KCAL = 0.001163;

interface RecSpec {
  id: string;
  auditId: string;
  title: string;
  description: string;
  processId: string;
  category: Recommendation['category'];
  /** Fraction of the process (or plant) electricity saved per year. */
  electricityFraction?: number;
  /** Fixed electricity offset, kWh per tonne intermediate product (e.g. WHR). */
  electricityPerClinkerT?: number;
  /** Thermal saving, kcal per kg clinker. */
  thermalKcalPerKg?: number;
  investment: number;
  priority: Severity;
  status: ActionStatus;
  owner: string;
  dueDate: string;
}

const SPECS: RecSpec[] = [
  {
    id: 'REC-01',
    auditId: 'AUD-2018-01',
    title: 'High-efficiency separator retrofit – Cement Mill 2',
    description:
      'Replace the first-generation separator on Cement Mill 2 with a high-efficiency cage-rotor separator and re-grade the ball charge to close the specific-consumption gap with Cement Mill 1.',
    processId: 'cement-mill',
    category: 'Equipment upgrade',
    electricityFraction: 0.05,
    investment: 18_000_000,
    priority: 'High',
    status: 'In Progress',
    owner: 'Process engineering',
    dueDate: '2018-12-31',
  },
  {
    id: 'REC-02',
    auditId: 'AUD-2018-01',
    title: 'Variable-speed drive on raw mill fan',
    description:
      'Replace damper throttling on the raw mill fan with a variable-speed drive and closed-loop pressure control.',
    processId: 'raw-mill',
    category: 'Controls & drives',
    electricityFraction: 0.06,
    investment: 9_500_000,
    priority: 'High',
    status: 'Pending',
    owner: 'Electrical maintenance',
    dueDate: '2019-03-31',
  },
  {
    id: 'REC-03',
    auditId: 'AUD-2018-01',
    title: 'Variable-speed drives on kiln ID fan and cooler fans',
    description: 'Fit drives to the kiln ID fan and cooler fans to match airflow to production rate.',
    processId: 'kiln',
    category: 'Controls & drives',
    electricityFraction: 0.04,
    investment: 9_000_000,
    priority: 'Medium',
    status: 'Pending',
    owner: 'Electrical maintenance',
    dueDate: '2019-06-30',
  },
  {
    id: 'REC-04',
    auditId: 'AUD-2018-01',
    title: 'Compressed-air leak survey and repair programme',
    description:
      'Quarterly ultrasonic leak survey, tagging and repair; lower header pressure by 0.5 bar; isolate idle branches.',
    processId: 'plant',
    category: 'Utilities',
    electricityFraction: 0.01,
    investment: 800_000,
    priority: 'Medium',
    status: 'Completed',
    owner: 'Utilities supervisor',
    dueDate: '2018-05-31',
  },
  {
    id: 'REC-05',
    auditId: 'AUD-2018-01',
    title: 'Optimise coal fineness and separator setting',
    description:
      'Align coal fineness (residue on 90 µm sieve) with kiln requirements to avoid over-grinding; adjust separator speed.',
    processId: 'coal-mill',
    category: 'Operational practice',
    electricityFraction: 0.07,
    investment: 1_500_000,
    priority: 'Medium',
    status: 'In Progress',
    owner: 'Production manager',
    dueDate: '2018-09-30',
  },
  {
    id: 'REC-06',
    auditId: 'AUD-2018-01',
    title: 'Interlock packers and conveyors to stop idle running',
    description: 'Automatic stop of packers, bucket elevator and belt conveyors when no truck is loading.',
    processId: 'packing',
    category: 'Controls & drives',
    electricityFraction: 0.1,
    investment: 400_000,
    priority: 'Low',
    status: 'Completed',
    owner: 'Packing supervisor',
    dueDate: '2018-04-30',
  },
  {
    id: 'REC-07',
    auditId: 'AUD-2018-01',
    title: 'LED lighting retrofit – plant and yard',
    description: 'Replace high-pressure sodium and fluorescent fittings with LED and add daylight/occupancy controls.',
    processId: 'plant',
    category: 'Equipment upgrade',
    electricityFraction: 0.003,
    investment: 2_100_000,
    priority: 'Low',
    status: 'Completed',
    owner: 'Electrical maintenance',
    dueDate: '2018-06-15',
  },
  {
    id: 'REC-08',
    auditId: 'AUD-2018-02',
    title: 'Reduce false air at kiln inlet and preheater',
    description:
      'Replace kiln inlet and outlet seals, repair preheater inspection doors and monitor O₂ at kiln inlet daily.',
    processId: 'kiln',
    category: 'Maintenance',
    thermalKcalPerKg: 15,
    investment: 3_200_000,
    priority: 'High',
    status: 'In Progress',
    owner: 'Mechanical maintenance',
    dueDate: '2018-10-31',
  },
  {
    id: 'REC-09',
    auditId: 'AUD-2018-02',
    title: 'Clinker cooler optimisation',
    description: 'Re-adjust grate speed and cooling-air distribution to improve secondary-air recuperation.',
    processId: 'kiln',
    category: 'Operational practice',
    thermalKcalPerKg: 10,
    investment: 6_000_000,
    priority: 'Medium',
    status: 'Pending',
    owner: 'Process engineering',
    dueDate: '2019-03-31',
  },
  {
    id: 'REC-10',
    auditId: 'AUD-2018-02',
    title: 'Waste-heat recovery power – feasibility study',
    description:
      'Study a waste-heat recovery power plant using preheater and cooler exhaust gases. Indicative generation ≈ 20 kWh per tonne clinker.',
    processId: 'kiln',
    category: 'Heat recovery',
    electricityPerClinkerT: 20,
    investment: 1_100_000_000,
    priority: 'Medium',
    status: 'Pending',
    owner: 'Plant management',
    dueDate: '2019-06-30',
  },
];

export function buildDemoAudits(facilityId: string, days: PlantDay[]): AuditDataset {
  const processKwh = (id: string) => sumBy(days, (d) => d.processes[id]?.electricityKwh ?? 0);
  const plantKwh = sumBy(days, (d) => Object.values(d.processes).reduce((a, p) => a + p.electricityKwh, 0));
  const clinkerT = sumBy(days, (d) => d.intermediateOutputT);
  const coal = energySourceById('coal-imported');
  const electricityPrice = priceFor('electricity').pricePerUnit;
  const coalPrice = priceFor('coal-imported').pricePerUnit;

  const recommendations: Recommendation[] = SPECS.map((spec) => {
    const baseKwh = spec.processId === 'plant' ? plantKwh : processKwh(spec.processId);
    const electricitySavingsKwh = Math.round(
      (spec.electricityFraction ?? 0) * baseKwh + (spec.electricityPerClinkerT ?? 0) * clinkerT,
    );
    const thermalSavingsKwh = Math.round((spec.thermalKcalPerKg ?? 0) * 1000 * clinkerT * KWH_PER_KCAL);
    const coalTonnes = thermalSavingsKwh / coal.kwhPerUnit;
    return {
      id: spec.id,
      auditId: spec.auditId,
      title: spec.title,
      description: spec.description,
      processId: spec.processId,
      category: spec.category,
      electricitySavingsKwh,
      thermalSavingsKwh,
      fuelSavings: coalTonnes > 0 ? { sourceId: coal.id, quantity: Math.round(coalTonnes) } : undefined,
      costSavings: Math.round(electricitySavingsKwh * electricityPrice + coalTonnes * coalPrice),
      investment: spec.investment,
      priority: spec.priority,
      status: spec.status,
      owner: spec.owner,
      dueDate: spec.dueDate,
    };
  });

  // Data-derived evidence for findings.
  const kilnStopDays = days.filter((d) => d.intermediateOutputT === 0).length;
  const kilnStandbyKwh = sumBy(
    days.filter((d) => d.intermediateOutputT === 0),
    (d) => d.processes['kiln']?.electricityKwh ?? 0,
  );
  const heatDays = days.filter((d) => d.thermalIntensity !== null);
  const avgHeat = heatDays.length ? sumBy(heatDays, (d) => d.thermalIntensity ?? 0) / heatDays.length : 0;
  const rawMillShare = processKwh('raw-mill') / plantKwh;
  const cementMillShare = processKwh('cement-mill') / plantKwh;
  const recIds = (auditId: string) => recommendations.filter((r) => r.auditId === auditId).map((r) => r.id);

  const audits: Audit[] = [
    {
      id: 'AUD-2018-01',
      facilityId,
      title: 'Detailed energy audit – whole plant',
      type: 'Detailed energy audit',
      status: 'Completed',
      auditor: 'Partner energy auditing team (demo)',
      leadAuditor: 'Lead energy auditor',
      startDate: '2018-02-05',
      endDate: '2018-03-16',
      scope: ['plant'],
      summary:
        'Electrical systems audit of all production sections, compressed air and lighting. Baseline: FY 2017/18 demonstration data.',
      findings: [
        {
          id: 'F-01',
          title: 'Cement Mill 2 uses more electricity per tonne than Cement Mill 1',
          processId: 'cement-mill',
          severity: 'High',
          observation: 'Mill 2 specific consumption is about 13% higher than Mill 1 for comparable product mix.',
          evidence: '47.7 vs 42.2 kWh/t cement (daily report, section kWh)',
        },
        {
          id: 'F-02',
          title: 'Grinding dominates plant electricity',
          processId: 'raw-mill',
          severity: 'Medium',
          observation: 'Raw and cement grinding together account for most of the electricity demand.',
          evidence: `Raw mill ${formatNumber(rawMillShare * 100, 0)}% + cement mills ${formatNumber(cementMillShare * 100, 0)}% of plant kWh`,
        },
        {
          id: 'F-03',
          title: 'Fan flow controlled by dampers',
          processId: 'raw-mill',
          severity: 'Medium',
          observation: 'Raw mill fan runs at fixed speed with the damper partly closed during normal operation.',
          evidence: 'Damper position 55–65 % during site visit',
        },
        {
          id: 'F-04',
          title: 'Compressed-air leaks during non-production periods',
          processId: 'plant',
          severity: 'Low',
          observation: 'Compressors loaded while production sections were stopped; audible leaks on bag filters.',
          evidence: '42 leak points tagged during survey',
        },
      ],
      recommendationIds: recIds('AUD-2018-01'),
    },
    {
      id: 'AUD-2018-02',
      facilityId,
      title: 'Kiln thermal performance assessment',
      type: 'Thermal assessment',
      status: 'Completed',
      auditor: 'Partner energy auditing team (demo)',
      leadAuditor: 'Thermal process specialist',
      startDate: '2018-04-09',
      endDate: '2018-04-27',
      scope: ['kiln', 'coal-mill'],
      summary: 'Heat balance of preheater, kiln and cooler; fuel quality and false-air assessment.',
      findings: [
        {
          id: 'F-05',
          title: 'Specific heat consumption above indicative best practice',
          processId: 'kiln',
          severity: 'High',
          observation: 'Average kiln heat consumption is above the indicative 690–740 kcal/kg clinker range.',
          evidence: `Average ${formatNumber(avgHeat, 0)} kcal/kg clinker on ${heatDays.length} operating days`,
        },
        {
          id: 'F-06',
          title: 'Kiln stoppages increase standby electricity',
          processId: 'kiln',
          severity: 'Medium',
          observation: 'Days without clinker production still draw auxiliary load in the kiln section.',
          evidence: `${kilnStopDays} days without clinker · ${formatNumber(kilnStandbyKwh / 1000, 0)} MWh kiln standby electricity`,
        },
        {
          id: 'F-07',
          title: 'False air at kiln inlet',
          processId: 'kiln',
          severity: 'Medium',
          observation: 'Worn kiln inlet seal and open inspection doors raise exhaust volume and fan load.',
          evidence: 'O₂ rise of 2–3 % between kiln inlet and preheater outlet',
        },
      ],
      recommendationIds: recIds('AUD-2018-02'),
    },
    {
      id: 'AUD-2018-03',
      facilityId,
      title: 'Compressed air & utilities walk-through',
      type: 'Walk-through audit',
      status: 'In progress',
      auditor: 'Partner energy auditing team (demo)',
      leadAuditor: 'Utilities auditor',
      startDate: '2018-06-18',
      endDate: '2018-07-06',
      scope: ['plant', 'packing'],
      summary: 'Follow-up on compressed air, pumps and lighting after the detailed audit.',
      findings: [
        {
          id: 'F-08',
          title: 'Packing plant conveyors run without load',
          processId: 'packing',
          severity: 'Low',
          observation: 'Conveyors and elevators keep running between truck loadings.',
          evidence: 'Observed idle running 25–35 % of shift time',
        },
      ],
      recommendationIds: [],
    },
    {
      id: 'AUD-2018-04',
      facilityId,
      title: 'Implementation verification audit',
      type: 'Verification audit',
      status: 'Planned',
      auditor: 'Partner energy auditing team (demo)',
      leadAuditor: 'Lead energy auditor',
      startDate: '2018-09-10',
      endDate: '2018-09-21',
      scope: ['plant'],
      summary: 'Measurement and verification of savings from completed actions.',
      findings: [],
      recommendationIds: [],
    },
  ];

  return { audits, recommendations };
}
