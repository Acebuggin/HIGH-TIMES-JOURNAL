export type MacroImpact = 'high' | 'medium';

export interface EconomicEvent {
  id: string;
  date: string; // YYYY-MM-DD
  timeEst: string;
  currency: 'USD';
  title: string;
  category: 'Inflation' | 'Rates' | 'Employment' | 'Growth';
  impact: MacroImpact;
  forecast?: string;
  previous?: string;
}

/**
 * Curated US macro release calendar (FOMC, CPI, NFP, PPI, GDP, ISM)
 * covering late 2025 through 2027 for trading-journal news-day correlation.
 */
export const ECONOMIC_EVENTS: EconomicEvent[] = [
  // December 2026
  { id: 'ec-2612-ism', date: '2026-12-01', timeEst: '10:00 EST', currency: 'USD', title: 'ISM Manufacturing PMI', category: 'Growth', impact: 'medium', forecast: '49.2', previous: '48.8' },
  { id: 'ec-2612-adp', date: '2026-12-02', timeEst: '08:15 EST', currency: 'USD', title: 'ADP Non-Farm Employment', category: 'Employment', impact: 'medium', forecast: '155K', previous: '148K' },
  { id: 'ec-2612-claims', date: '2026-12-03', timeEst: '08:30 EST', currency: 'USD', title: 'Initial Jobless Claims', category: 'Employment', impact: 'medium', forecast: '218K', previous: '215K' },
  { id: 'ec-2612-nfp', date: '2026-12-04', timeEst: '08:30 EST', currency: 'USD', title: 'Non-Farm Payrolls (NFP)', category: 'Employment', impact: 'high', forecast: '182K', previous: '175K' },
  { id: 'ec-2612-cpi', date: '2026-12-10', timeEst: '08:30 EST', currency: 'USD', title: 'CPI m/m & Core CPI', category: 'Inflation', impact: 'high', forecast: '0.2%', previous: '0.3%' },
  { id: 'ec-2612-ppi', date: '2026-12-11', timeEst: '08:30 EST', currency: 'USD', title: 'PPI m/m & Core PPI', category: 'Inflation', impact: 'high', forecast: '0.2%', previous: '0.2%' },
  { id: 'ec-2612-fomc', date: '2026-12-16', timeEst: '14:00 EST', currency: 'USD', title: 'FOMC Rate Decision & Powell Press Conf.', category: 'Rates', impact: 'high', forecast: '3.75%', previous: '4.00%' },
  { id: 'ec-2612-gdp', date: '2026-12-22', timeEst: '08:30 EST', currency: 'USD', title: 'Final GDP q/q', category: 'Growth', impact: 'high', forecast: '2.6%', previous: '2.6%' },
  { id: 'ec-2612-pce', date: '2026-12-23', timeEst: '08:30 EST', currency: 'USD', title: 'Core PCE Price Index m/m', category: 'Inflation', impact: 'high', forecast: '0.2%', previous: '0.2%' },

  // November 2026
  { id: 'ec-2611-fomc', date: '2026-11-05', timeEst: '14:00 EST', currency: 'USD', title: 'FOMC Rate Decision', category: 'Rates', impact: 'high', forecast: '4.00%', previous: '4.25%' },
  { id: 'ec-2611-nfp', date: '2026-11-06', timeEst: '08:30 EST', currency: 'USD', title: 'Non-Farm Payrolls (NFP)', category: 'Employment', impact: 'high', forecast: '170K', previous: '162K' },
  { id: 'ec-2611-cpi', date: '2026-11-12', timeEst: '08:30 EST', currency: 'USD', title: 'CPI m/m & Core CPI', category: 'Inflation', impact: 'high', forecast: '0.3%', previous: '0.2%' },
  { id: 'ec-2611-ppi', date: '2026-11-13', timeEst: '08:30 EST', currency: 'USD', title: 'PPI m/m', category: 'Inflation', impact: 'medium', forecast: '0.2%', previous: '0.1%' },
  { id: 'ec-2611-retail', date: '2026-11-17', timeEst: '08:30 EST', currency: 'USD', title: 'Core Retail Sales m/m', category: 'Growth', impact: 'high', forecast: '0.4%', previous: '0.3%' },
  { id: 'ec-2611-pce', date: '2026-11-25', timeEst: '08:30 EST', currency: 'USD', title: 'Core PCE Price Index m/m', category: 'Inflation', impact: 'high', forecast: '0.2%', previous: '0.2%' },

  // January 2027
  { id: 'ec-2701-nfp', date: '2027-01-08', timeEst: '08:30 EST', currency: 'USD', title: 'Non-Farm Payrolls (NFP)', category: 'Employment', impact: 'high', forecast: '180K', previous: '182K' },
  { id: 'ec-2701-cpi', date: '2027-01-13', timeEst: '08:30 EST', currency: 'USD', title: 'CPI m/m & Core CPI', category: 'Inflation', impact: 'high', forecast: '0.2%', previous: '0.2%' },
  { id: 'ec-2701-fomc', date: '2027-01-27', timeEst: '14:00 EST', currency: 'USD', title: 'FOMC Rate Decision', category: 'Rates', impact: 'high', forecast: '3.75%', previous: '3.75%' },

  // 2025/2026 live current-month anchors (if user is in 2025/2026)
  { id: 'ec-2512-nfp', date: '2025-12-05', timeEst: '08:30 EST', currency: 'USD', title: 'Non-Farm Payrolls (NFP)', category: 'Employment', impact: 'high', forecast: '200K', previous: '12K' },
  { id: 'ec-2512-cpi', date: '2025-12-10', timeEst: '08:30 EST', currency: 'USD', title: 'CPI m/m & Core CPI', category: 'Inflation', impact: 'high', forecast: '0.3%', previous: '0.2%' },
  { id: 'ec-2512-fomc', date: '2025-12-17', timeEst: '14:00 EST', currency: 'USD', title: 'FOMC Rate Decision & Projections', category: 'Rates', impact: 'high', forecast: '3.75%', previous: '4.00%' },
];

export function eventsForDate(dateKey: string): EconomicEvent[] {
  return ECONOMIC_EVENTS.filter((e) => e.date === dateKey);
}

export function hasHighImpactNews(dateKey: string): boolean {
  return ECONOMIC_EVENTS.some((e) => e.date === dateKey && e.impact === 'high');
}
