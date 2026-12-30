import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About Us & Contact | GEOTREXX',
  description:
    'GEOTREXX is a digital media and information platform covering news, politics, football, entertainment, science, technology, and electoral intelligence.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-12 text-neutral-900">
      {/* Header */}
      <div className="border-b-4 border-red-600 pb-5 mb-8">
        <p className="text-xs font-mono font-bold uppercase tracking-widest text-red-600 mb-2">
          Information. Perspective. Intelligence.
        </p>
        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight">
          About GEOTREXX
        </h1>
      </div>

      {/* Intro */}
      <section className="space-y-4 text-base leading-relaxed text-neutral-800 mb-10">
        <p>
          <strong>GEOTREXX</strong> is a digital media and information platform that keeps people
          informed about the stories, events and ideas shaping the world around them.
        </p>
        <p>
          We cover news, politics, football, entertainment, science and technology. Our goal is
          simple: to make information easy to understand, relevant and accessible to everyone.
        </p>
      </section>

      {/* What We Do */}
      <section className="space-y-4 text-base leading-relaxed text-neutral-800 mb-10">
        <h2 className="text-2xl font-black uppercase tracking-wide border-l-4 border-red-600 pl-3">
          What We Do
        </h2>
        <p>
          We bring together news, updates, analysis and useful information from different fields.
          We focus on what matters, explain important developments and give our audience a clearer
          understanding of the issues behind the headlines.
        </p>
        <p className="font-semibold">Our coverage includes:</p>
        <ul className="list-disc pl-6 space-y-2">
          <li>
            <strong>General News:</strong> Important local and international developments.
          </li>
          <li>
            <strong>Politics:</strong> Political news, elections, public policy and governance.
          </li>
          <li>
            <strong>Football:</strong> Breaking news, transfers, match updates and analysis.
          </li>
          <li>
            <strong>Entertainment:</strong> Stories from the world of music, film, culture and
            popular entertainment.
          </li>
          <li>
            <strong>Science and Technology:</strong> New ideas, discoveries, digital trends and
            technological developments.
          </li>
        </ul>
      </section>

      {/* GEOTREXX Consortium */}
      <section className="space-y-4 text-base leading-relaxed text-neutral-800 mb-10 bg-neutral-50 border border-neutral-200 p-6">
        <h2 className="text-2xl font-black uppercase tracking-wide text-red-600">
          GEOTREXX CONSORTIUM
        </h2>
        <p>
          <strong>GEOTREXX CONSORTIUM</strong> is our research and intelligence division.
        </p>
        <p>
          It focuses on research, data analysis and evidence-based insights. Its work includes
          election research, candidate assessments, public sentiment analysis, electoral trends and
          predictive modelling.
        </p>
        <p>
          The Consortium is designed to support informed decisions through research that goes
          beyond headlines. It covers elections and leadership contests across political parties,
          public institutions, universities, student organisations, religious groups and other
          organisations.
        </p>
      </section>

      {/* Our Approach */}
      <section className="space-y-4 text-base leading-relaxed text-neutral-800 mb-10">
        <h2 className="text-2xl font-black uppercase tracking-wide border-l-4 border-red-600 pl-3">
          Our Approach
        </h2>
        <p>
          We believe good information should be clear, useful and responsible. That is why we
          value:
        </p>
        <ul className="list-disc pl-6 space-y-2">
          <li>
            <strong>Accuracy:</strong> Getting the facts right matters.
          </li>
          <li>
            <strong>Clarity:</strong> Making complex issues easier to understand.
          </li>
          <li>
            <strong>Independence:</strong> Giving information room to speak for itself.
          </li>
          <li>
            <strong>Innovation:</strong> Using technology and research to improve how information
            is delivered.
          </li>
          <li>
            <strong>Responsibility:</strong> Treating stories, data and public trust with care.
          </li>
        </ul>
      </section>

      {/* Our Vision */}
      <section className="space-y-4 text-base leading-relaxed text-neutral-800 mb-10">
        <h2 className="text-2xl font-black uppercase tracking-wide border-l-4 border-red-600 pl-3">
          Our Vision
        </h2>
        <p>
          We want to build a trusted media and information platform that connects people to the
          stories, knowledge and research that matter.
        </p>
        <p>
          Through journalism, technology and data-driven research, GEOTREXX aims to make
          information more accessible and useful.
        </p>
        <p className="font-mono font-bold uppercase tracking-wider text-sm text-red-600 pt-2">
          GEOTREXX. Information. Perspective. Intelligence.
        </p>
      </section>

      {/* Merged Contact Us Section */}
      <section
        id="contact"
        className="border-t-2 border-neutral-900 pt-8 mt-10 space-y-4 text-base leading-relaxed text-neutral-800"
      >
        <h2 className="text-2xl font-black uppercase tracking-wide">
          Contact Us
        </h2>
        <p>
          For inquiries, news tips, partnerships, research requests, or general feedback, you can
          contact us via the channels below:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="border border-neutral-300 p-4 bg-white">
            <p className="text-xs font-mono font-bold uppercase tracking-widest text-red-600 mb-1">
              Email
            </p>
            <a
              href="mailto:contact@geotrexx.com"
              className="text-lg font-bold text-neutral-900 hover:text-red-600 underline"
            >
              contact@geotrexx.com
            </a>
          </div>
          <div className="border border-neutral-300 p-4 bg-white">
            <p className="text-xs font-mono font-bold uppercase tracking-widest text-red-600 mb-1">
              Phone
            </p>
            <a
              href="tel:+233509887878"
              className="text-lg font-bold text-neutral-900 hover:text-red-600 underline"
            >
              +233 53 553 1860 / +233 50 988 7878
            </a>
          </div>
        </div>
        <p className="text-sm text-neutral-600 pt-2">
          Website:{' '}
          <Link href="/" className="text-red-600 font-semibold underline">
            https://www.geotrexx.com
          </Link>
        </p>
      </section>
    </main>
  );
}
