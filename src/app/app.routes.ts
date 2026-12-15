import { Routes } from '@angular/router';
import { ShellComponent } from './core/layout/shell/shell.component';

const suffix = ' · Industrial Energy Platform (demo)';

export const routes: Routes = [
  {
    path: 'tv',
    title: 'Factory TV display' + suffix,
    loadComponent: () => import('./features/factory-display/factory-display.component').then((m) => m.FactoryDisplayComponent),
  },
  {
    path: '',
    component: ShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        title: 'Energy overview' + suffix,
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'energy',
        title: 'Energy consumption' + suffix,
        loadComponent: () =>
          import('./features/energy-consumption/energy-consumption.component').then((m) => m.EnergyConsumptionComponent),
      },
      {
        path: 'production',
        title: 'Production analytics' + suffix,
        loadComponent: () => import('./features/production/production.component').then((m) => m.ProductionComponent),
      },
      {
        path: 'processes',
        title: 'Process monitoring' + suffix,
        loadComponent: () => import('./features/processes/processes.component').then((m) => m.ProcessesComponent),
      },
      {
        path: 'audits',
        title: 'Energy audits' + suffix,
        loadComponent: () => import('./features/energy-audits/energy-audits.component').then((m) => m.EnergyAuditsComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
