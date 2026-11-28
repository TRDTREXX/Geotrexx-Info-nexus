import type { Metadata } from 'next';
import StudioClient from './StudioClient';

export const dynamic = 'force-dynamic';

export { viewport } from 'next-sanity/studio';

export const metadata: Metadata = {
  title: 'GEOTREXX Studio',
  robots: {
    index: false,
    follow: false,
  },
};

export default function StudioPage() {
  return <StudioClient />;
}