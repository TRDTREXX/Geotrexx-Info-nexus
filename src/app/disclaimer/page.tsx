import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Editorial Disclaimer | GEOTREXX',
  description: 'Editorial standards, disclaimers, and publishing policies for GEOTREXX.',
};

export default function DisclaimerPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 bg-white text-geotrexx-black font-serif">
      <div className="border-b-4 border-geotrexx-black pb-4 mb-8">
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block mb-1">
          PUBLISHING GOVERNANCE
        </span>
        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight font-sans">
          Editorial Disclaimer
        </h1>
      </div>

      <div className="space-y-6 text-base leading-relaxed mb-12">
        <p>
          GEOTREXX (www.geotrexx.com) is an independent digital news and intelligence platform. The views, analyses, and opinions expressed in opinion columns and specialized analytical desks (including GEOTREXX Consortium electoral intelligence models) belong to the respective authors and analysts and do not necessarily reflect the official position of GEOTREXX Media Group.
        </p>

        <h2 className="text-xl font-black uppercase font-sans pt-4 border-t border-geotrexx-black">
          Accuracy & Verification
        </h2>
        <p>
          We strive to publish verified, factual reporting across General News, Politics, Business, Technology, and Sports (TREXXfield). Where forecasts, analytical projections, or preliminary intelligence models are published, they are explicitly labeled as independent simulations and are distinct from certified official election results. For corrections, email{' '}
          <a href="mailto:contact@geotrexx.com" className="text-geotrexx-crimson underline font-mono text-sm">
            contact@geotrexx.com
          </a>.
        </p>

        <h2 className="text-xl font-black uppercase font-sans pt-4 border-t border-geotrexx-black">
          External Links & Advertisements
        </h2>
        <p>
          GEOTREXX contains links to external websites and displays programmatic advertising (including Google AdSense). We assume no responsibility for the privacy practices or editorial content of external third-party sites.
        </p>
      </div>

      <div className="border-t-2 border-geotrexx-black pt-6">
        <Link href="/" className="text-base font-mono font-bold uppercase text-geotrexx-crimson no-underline hover:underline">
          &larr; Return to GEOTREXX Homepage
        </Link>
      </div>
    </main>
  );
}