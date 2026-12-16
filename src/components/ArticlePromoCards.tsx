import Link from 'next/link';

export function ArticlePromoCards() {
  const email = 'contact@geotrexx.com';

  return (
    <section
      aria-label="Follow GEOTREXX and Submit News Tips"
      className="my-8 grid grid-cols-1 md:grid-cols-2 gap-5"
    >
      {/* Left Card: GEOTREXX Dark Slate Broadcast Card */}
      <div className="bg-[#0D0D0D] text-white border-l-4 border-[#C8102E] p-6 flex flex-col justify-between">
        <div>
          <span className="inline-block bg-[#C8102E] text-white text-[10px] font-mono font-bold uppercase tracking-widest px-2 py-0.5 mb-3">
            Real-Time Alerts
          </span>
          <h3 className="text-xl font-sans font-black tracking-tight text-white mb-2">
            Get Breaking News on WhatsApp
          </h3>
          <p className="text-sm font-serif text-gray-300 leading-relaxed mb-6">
            Join the official GEOTREXX broadcast channel for verified Ghana updates, sports breakdowns, and major headlines as they drop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <a
            href="https://whatsapp.com/channel/0029Vb8pufeI7BeGrtBtUU0c"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-white hover:bg-[#C8102E] text-[#0D0D0D] hover:text-white text-xs font-mono font-bold uppercase tracking-wider px-4 py-2.5 no-underline transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
              <path d="M12.031 2C6.502 2 2 6.502 2 12.031c0 1.766.462 3.49 1.339 5.01L2 22l5.093-1.335a9.99 9.99 0 0 0 4.938 1.298h.004C17.562 21.963 22 17.46 22 11.934 22 6.405 17.562 2 12.031 2zm0 18.273h-.003a8.29 8.29 0 0 1-4.228-1.158l-.303-.18-3.022.792.807-2.946-.198-.314a8.268 8.268 0 0 1-1.269-4.436c0-4.566 3.715-8.28 8.285-8.28 2.212 0 4.29.862 5.853 2.426a8.23 8.23 0 0 1 2.424 5.858c-.002 4.567-3.718 8.238-8.346 8.238zm4.544-6.197c-.249-.125-1.473-.727-1.701-.81-.228-.083-.395-.125-.561.125s-.644.81-.79.976c-.145.166-.291.187-.54.062-.249-.124-1.052-.388-2.004-1.237-.741-.661-1.241-1.478-1.387-1.727-.145-.249-.015-.384.11-.508.112-.111.249-.291.374-.436.124-.146.166-.25.249-.416.083-.166.041-.312-.021-.436-.062-.125-.561-1.351-.769-1.85-.202-.486-.408-.42-.561-.428-.145-.007-.311-.009-.478-.009s-.436.062-.665.312c-.228.249-.872.852-.872 2.078s.893 2.411 1.018 2.577c.125.166 1.757 2.683 4.257 3.762.595.257 1.059.41 1.421.525.597.19 1.141.163 1.571.099.479-.071 1.473-.602 1.681-1.184.208-.582.208-1.08.145-1.184-.062-.104-.228-.166-.477-.291z" />
            </svg>
            <span>Join Channel</span>
          </a>
        </div>
      </div>

      {/* Right Card: Crisp White & Black Editorial Desk Card */}
      <div className="bg-white text-[#0D0D0D] border-2 border-[#0D0D0D] p-6 flex flex-col justify-between">
        <div>
          <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] mb-3">
            Editorial Desk
          </span>
          <h3 className="text-xl font-sans font-black tracking-tight text-[#0D0D0D] mb-2">
            Send a News Tip
          </h3>
          <p className="text-sm font-serif text-gray-700 leading-relaxed mb-6">
            Have a verified lead, press release, or eyewitness report? Share it directly with the GEOTREXX newsroom.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/contact"
            className="inline-flex items-center justify-center bg-[#C8102E] hover:bg-[#0D0D0D] text-white text-xs font-mono font-bold uppercase tracking-wider px-5 py-2.5 no-underline transition-colors"
          >
            Submit a Tip
          </Link>
          <a
            href={'mailto:' + email}
            className="text-xs font-mono font-semibold text-[#0D0D0D] underline underline-offset-4 hover:text-[#C8102E] transition-colors"
          >
            {email}
          </a>
        </div>
      </div>
    </section>
  );
}

export default ArticlePromoCards;
