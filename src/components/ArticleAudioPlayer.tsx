'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

interface ArticleAudioPlayerProps {
  text: string;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2, 0.75];

function splitIntoChunks(raw: string): string[] {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
  const chunks: string[] = [];
  let current = '';
  for (const s of sentences) {
    if ((current + ' ' + s).trim().length > 220 && current) {
      chunks.push(current.trim());
      current = s.trim();
    } else {
      current = (current + ' ' + s).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function ArticleAudioPlayer({ text }: ArticleAudioPlayerProps) {
  const [supported, setSupported] = useState(true);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [speedIndex, setSpeedIndex] = useState(0);

  const chunks = useMemo(() => splitIntoChunks(text), [text]);
  const estimatedMinutes = useMemo(() => {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 165));
  }, [text]);

  const chunkIdxRef = useRef(0);
  const rateRef = useRef(1);
  const playingRef = useRef(false);

  const currentRate = SPEED_OPTIONS[speedIndex];
  rateRef.current = currentRate;

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    return () => {
      playingRef.current = false;
      window.speechSynthesis.cancel();
    };
  }, []);

  const speakFrom = (index: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (index >= chunks.length) {
      playingRef.current = false;
      chunkIdxRef.current = 0;
      setStatus('idle');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = 'en-GB';
    utterance.rate = rateRef.current;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => /en-(GB|US)/i.test(v.lang) && /natural|google|samantha|daniel|libby/i.test(v.name)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (preferredVoice) utterance.voice = preferredVoice;

    utterance.onend = () => {
      if (!playingRef.current) return;
      chunkIdxRef.current = index + 1;
      speakFrom(index + 1);
    };

    utterance.onerror = () => {
      if (!playingRef.current) return;
      playingRef.current = false;
      setStatus('idle');
    };

    window.speechSynthesis.speak(utterance);
  };

  const handleTogglePlay = () => {
    if (!supported || chunks.length === 0) return;

    if (status === 'playing') {
      playingRef.current = false;
      window.speechSynthesis.cancel();
      setStatus('paused');
      return;
    }

    playingRef.current = true;
    setStatus('playing');
    speakFrom(chunkIdxRef.current);
  };

  const handleCycleSpeed = () => {
    const nextIdx = (speedIndex + 1) % SPEED_OPTIONS.length;
    setSpeedIndex(nextIdx);
    rateRef.current = SPEED_OPTIONS[nextIdx];

    if (status === 'playing') {
      speakFrom(chunkIdxRef.current);
    }
  };

  if (!supported || chunks.length === 0) return null;

  return (
    <div className="my-6 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={handleTogglePlay}
        aria-label={status === 'playing' ? 'Pause audio story' : 'Listen to this story'}
        className="inline-flex items-center gap-3 rounded-full border border-gray-300 bg-white pl-2 pr-5 py-1.5 hover:border-gray-400 transition-colors cursor-pointer"
      >
        <span className="w-10 h-10 rounded-full bg-[#C8102E] text-white flex items-center justify-center shrink-0">
          {status === 'playing' ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4 translate-x-[1px]" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </span>
        <span className="font-serif text-lg sm:text-xl text-black leading-none">
          {status === 'playing'
            ? 'Pause story'
            : status === 'paused'
            ? 'Resume story'
            : 'Listen to this story'}
        </span>
        <span className="font-serif text-base text-gray-500 leading-none">
          {estimatedMinutes} min
        </span>
      </button>

      <button
        type="button"
        onClick={handleCycleSpeed}
        aria-label="Change playback speed"
        title="Change playback speed"
        className="h-[54px] min-w-[60px] px-4 rounded-full border border-gray-300 bg-white hover:border-gray-400 font-serif text-lg text-black flex items-center justify-center transition-colors cursor-pointer"
      >
        {currentRate}x
      </button>
    </div>
  );
}

export default ArticleAudioPlayer;
