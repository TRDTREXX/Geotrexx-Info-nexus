import { MarketItem } from '../types';

export const MARKET_INDICES: MarketItem[] = [
  { symbol: 'S&P 500', name: 'S&P 500', value: '5,842.10', change: '+0.48%', isPositive: true },
  { symbol: 'NASDAQ', name: 'Nasdaq Comp', value: '18,415.60', change: '+0.72%', isPositive: true },
  { symbol: 'FTSE 100', name: 'FTSE 100 London', value: '8,374.20', change: '-0.14%', isPositive: false },
  { symbol: 'NIKKEI 225', name: 'Nikkei 225 Tokyo', value: '38,920.00', change: '+1.15%', isPositive: true },
  { symbol: 'BRENT CRUDE', name: 'Brent Crude Oil', value: '$78.42/bbl', change: '+1.02%', isPositive: true },
  { symbol: '10Y TREASURY', name: 'US 10-Yr Yield', value: '4.182%', change: '-0.035', isPositive: false },
  { symbol: 'GOLD', name: 'Spot Gold', value: '$2,540.80/oz', change: '+0.65%', isPositive: true },
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', value: '1.0894', change: '-0.08%', isPositive: false }
];

export const EDITION_OPTIONS = [
  { id: 'global', name: 'Global Edition (UTC)' },
  { id: 'americas', name: 'Americas Edition (EST)' },
  { id: 'europe', name: 'Europe & Africa (GMT/CET)' },
  { id: 'apac', name: 'Asia-Pacific (HKT/SGT)' }
];
