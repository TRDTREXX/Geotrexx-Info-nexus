import type { Metadata } from 'next';
import ConsortiumClient from './ConsortiumClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Consortium Studio | GEOTREXX',
  description: 'GEOTREXX Election Collation, Forecasting, and Research Intelligence Desk.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ConsortiumPage() {
  return <ConsortiumClient />;
}