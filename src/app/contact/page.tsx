import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Contact Us | GEOTREXX',
  description: 'Contact the GEOTREXX news desk, editorial board, and executive team in Accra, Ghana.',
};

export default function ContactPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 bg-white text-geotrexx-black font-serif">
      <div className="border-b-4 border-geotrexx-black pb-4 mb-8">
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block mb-1">
          GEOTREXX MEDIA GROUP | OFFICIAL CHANNELS
        </span>
        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight font-sans">
          Contact the News Desk
        </h1>
      </div>

      <div className="space-y-6 text-base leading-relaxed mb-12">
        <p>
          GEOTREXX is an independent multilingual digital news platform operating from Accra, Ghana, covering General News, Football, Politics, Entertainment, and STEM. We welcome news tips, press releases, editorial feedback, corrections, and institutional inquiries.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-8">
          <div className="border-2 border-geotrexx-black p-6 bg-gray-50 font-mono">
            <span className="text-[10px] font-bold uppercase text-geotrexx-crimson block mb-1">
              Official News Desk & Inquiries
            </span>
            <a
              href="mailto:contact@geotrexx.com"
              className="text-sm font-bold text-geotrexx-black hover:text-geotrexx-crimson underline block mb-2"
            >
              contact@geotrexx.com
            </a>
            <p className="text-[11px] text-gray-600">
              For breaking news tips, press releases, corrections, advertising, and partnerships.
            </p>
          </div>

          <div className="border-2 border-geotrexx-black p-6 bg-gray-50 font-mono">
            <span className="text-[10px] font-bold uppercase text-geotrexx-crimson block mb-1">
              Direct Telephone & WhatsApp Desk
            </span>
            <p className="text-sm font-bold text-geotrexx-black mb-2">+233 53 553 1860 / +233 50 988 7878</p>
            <p className="text-[11px] text-gray-600">
              Monday - Saturday, 08:00 - 18:00 GMT (Accra).
            </p>
          </div>
        </div>

        <h2 className="text-xl font-black uppercase font-sans pt-4 border-t border-geotrexx-black">
          Headquarters & Editorial Leadership
        </h2>
        <p className="font-mono text-xs uppercase leading-relaxed">
          GEOTREXX Media Group<br />
          Ga East Municipal, Accra, Greater Accra Region, Ghana<br />
          Email: contact@geotrexx.com<br />
          Editor-in-Chief: Orpheus Grant-Essilfie
        </p>
      </div>

      <div className="border-t-2 border-geotrexx-black pt-6">
        <Link href="/" className="text-xs font-mono font-bold uppercase text-geotrexx-crimson no-underline hover:underline">
          &larr; Return to GEOTREXX Homepage
        </Link>
      </div>
    </main>
  );
}