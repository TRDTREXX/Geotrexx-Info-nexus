import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About Us | GEOTREXX Info Nexus',
  description:
    'Learn about GEOTREXX Info Nexus, our editorial mission, independent journalism, and electoral intelligence desk.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-12 text-neutral-900">
      <div className="border-b-4 border-red-600 pb-4 mb-8">
        <p className="text-xs font-mono font-bold uppercase tracking-widest text-red-600 mb-1">
          GEOTREXX MEDIA GROUP
        </p>
        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight">
          About GEOTREXX Info Nexus
        </h1>
      </div>

      <section className="space-y-5 text-base leading-relaxed text-neutral-800">
        <p>
          <strong>GEOTREXX Info Nexus</strong> (geotrexx.com) is an independent digital news,
          analysis, and data-journalism platform based in Accra, Ghana. Founded and led by
          Editor-in-Chief <strong>Orpheus Grant-Essilfie</strong>, GEOTREXX delivers timely,
          fact-checked reporting across General News, Football, Politics, Entertainment, and STEM.
        </p>

        <p>
          Through our dedicated <strong>GEOTREXX Consortium</strong> desk, we also publish
          structured electoral intelligence, polling synthesis, and public-policy analysis designed
          to make complex civic data accessible to everyday readers.
        </p>

        <h2 className="text-xl font-black uppercase tracking-wide pt-4">
          Editorial Standards
        </h2>
        <p>
          Our editorial team verifies primary sources before publication, clearly distinguishes
          between breaking news, data projections, and opinion, and updates articles transparently
          whenever new facts emerge.
        </p>

        <h2 className="text-xl font-black uppercase tracking-wide pt-4">
          Contact &amp; Newsroom
        </h2>
        <ul className="list-disc pl-6 space-y-1">
          <li><strong>Location:</strong> Ga East, Accra, Ghana</li>
          <li><strong>Email:</strong> <a href="mailto:Swissagem11@gmail.com" className="text-red-600 underline">Swissagem11@gmail.com</a></li>
          <li><strong>Website:</strong> <Link href="/" className="text-red-600 underline">https://geotrexx.com</Link></li>
        </ul>
      </section>
    </main>
  );
}
