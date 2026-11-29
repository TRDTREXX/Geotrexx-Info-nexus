'use client';

import React from 'react';
import { MARKET_INDICES } from '@/data/marketData';

export default function MarketBar() {
  if (!MARKET_INDICES || MARKET_INDICES.length === 0) return null;

  return (
    <div className="w-full border-y border-geotrexx-black bg-gray-50 mb-8 overflow-x-auto no-scrollbar">
      <div className="flex items-center divide-x divide-gray-300 min-w-max">
        <div className="px-3 py-2 bg-geotrexx-black text-white text-[10px] font-mono font-black uppercase tracking-widest shrink-0">
          MARKETS
        </div>
        {MARKET_INDICES.map((item) => (
          <div key={item.symbol} className="px-4 py-2 flex items-center gap-2 text-xs font-mono">
            <span className="font-bold text-geotrexx-black uppercase">{item.symbol}</span>
            <span className="text-gray-800">{item.value}</span>
            <span className={`font-bold ${item.isPositive ? 'text-emerald-700' : 'text-[#C8102E]'}`}>
              {item.change}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}