export interface NavItem {
  path: string;
  label: string;
  icon: string;
  description: string;
}

export interface NavSection {
  heading: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    heading: 'Monitor',
    items: [
      { path: '/overview', label: 'Energy overview', icon: 'space_dashboard', description: 'Plant KPIs and trends' },
      { path: '/energy', label: 'Energy consumption', icon: 'bolt', description: 'Consumption by energy source' },
      { path: '/production', label: 'Production analytics', icon: 'factory', description: 'Output and energy intensity' },
      { path: '/processes', label: 'Process monitoring', icon: 'account_tree', description: 'Energy by process' },
    ],
  },
  {
    heading: 'Improve',
    items: [
      { path: '/audits', label: 'Energy audits', icon: 'fact_check', description: 'Findings and actions' },
    ],
  },
];
