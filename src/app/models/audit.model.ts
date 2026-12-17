export type AuditStatus = 'Planned' | 'In progress' | 'Completed';
export type ActionStatus = 'Pending' | 'In Progress' | 'Completed';
export type Severity = 'High' | 'Medium' | 'Low';

export interface Audit {
  id: string;
  facilityId: string;
  title: string;
  type: 'Detailed energy audit' | 'Walk-through audit' | 'Thermal assessment' | 'Verification audit';
  status: AuditStatus;
  auditor: string;
  leadAuditor: string;
  startDate: string;
  endDate: string;
  /** Process ids in scope (or 'plant' for whole plant). */
  scope: string[];
  summary: string;
  findings: AuditFinding[];
  recommendationIds: string[];
}

export interface AuditFinding {
  id: string;
  title: string;
  processId: string;
  severity: Severity;
  observation: string;
  /** Evidence derived from the plant data, e.g. "47.7 vs 42.2 kWh/t". */
  evidence: string;
}

export interface Recommendation {
  id: string;
  auditId: string;
  title: string;
  description: string;
  processId: string;
  category: 'Equipment upgrade' | 'Operational practice' | 'Controls & drives' | 'Heat recovery' | 'Utilities' | 'Maintenance';
  /** Estimated annual electricity savings, kWh. */
  electricitySavingsKwh: number;
  /** Estimated annual thermal savings, kWh (fuel energy). */
  thermalSavingsKwh: number;
  /** Fuel quantity saved per year in the fuel's unit (e.g. t coal). */
  fuelSavings?: { sourceId: string; quantity: number };
  /** Illustrative annual cost savings, currency. */
  costSavings: number;
  /** Illustrative investment estimate, currency. */
  investment: number;
  priority: Severity;
  status: ActionStatus;
  owner: string;
  dueDate: string;
}

export interface AuditDataset {
  audits: Audit[];
  recommendations: Recommendation[];
}
