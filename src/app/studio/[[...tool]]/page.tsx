import { NextStudio } from 'next-sanity/studio';
import type { Metadata } from 'next';
import config from '../../../../sanity.config';

export const dynamic = 'force-static';

export { viewport } from 'next-sanity/studio';

export const metadata: Metadata = {
  title: 'GEOTREXX Studio',
  robots: {
    index: false,
    follow: false,
  },
};

export default function StudioPage() {
  return <NextStudio config={config} />;
}