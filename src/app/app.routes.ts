import { Routes } from '@angular/router';
import { ShellComponent } from './core/layout/shell/shell.component';
import { demoResolver, knownDemoMatch } from './demos/demo.resolver';

const suffix = ' · Industrial Energy Platform (demo)';

/**
 * Hash routing (see app.config.ts). Every customer lives under its own slug:
 * /#/<slug>/overview, /#/<slug>/tv … Unknown slugs fall through to NotFound.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Demo index' + suffix,
    loadComponent: () => import('./features/demo-index/demo-index.component').then((m) => m.DemoIndexComponent),
  },
  // Links from before the customer routes existed go to the original demo.
  { path: 'overview', redirectTo: 'demo-cement/overview', pathMatch: 'full' },
  { path: 'energy', redirectTo: 'demo-cement/energy', pathMatch: 'full' },
  { path: 'production', redirectTo: 'demo-cement/production', pathMatch: 'full' },
  { path: 'processes', redirectTo: 'demo-cement/processes', pathMatch: 'full' },
  { path: 'audits', redirectTo: 'demo-cement/audits', pathMatch: 'full' },
  { path: 'tv', redirectTo: 'demo-cement/tv', pathMatch: 'full' },
  {
    path: ':customer',
    canMatch: [knownDemoMatch],
    resolve: { demo: demoResolver },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'tv',
        title: 'Factory TV display' + suffix,
        loadComponent: () =>
          import('./features/factory-display/factory-display.component').then((m) => m.FactoryDisplayComponent),
      },
      {
        path: '',
        component: ShellComponent,
        children: [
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
            loadComponent: () =>
              import('./features/energy-audits/energy-audits.component').then((m) => m.EnergyAuditsComponent),
          },
        ],
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found' + suffix,
    loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
