import React, { useState } from 'react';

interface ImageResourceLocatorProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
}

export function ImageResourceLocator({
  label,
  value,
  onChange,
  placeholder = 'Paste image link (https://...)',
}: ImageResourceLocatorProps) {
  const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
        setStatus('ok');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="border border-neutral-300 bg-white p-3 space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold uppercase tracking-wide text-black">
          {label}
        </label>
        {value && status === 'ok' && (
          <span className="text-[10px] font-bold uppercase text-green-700">
            Image Loaded
          </span>
        )}
        {value && status === 'error' && (
          <span className="text-[10px] font-bold uppercase text-red-700">
            Broken Link
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 border border-neutral-300 bg-neutral-50 flex items-center justify-center overflow-hidden">
          {value ? (
            <img
              src={value}
              alt={label}
              crossOrigin="anonymous"
              onLoad={() => setStatus('ok')}
              onError={() => setStatus('error')}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-[10px] font-semibold text-neutral-400">NONE</span>
          )}
        </div>

        <div className="flex-1 space-y-1.5">
          <input
            type="text"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setStatus('idle');
            }}
            placeholder={placeholder}
            className="w-full border border-neutral-300 px-2.5 py-1.5 text-xs text-black"
          />

          <div className="flex items-center gap-3">
            <label className="cursor-pointer bg-black text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
              Upload From PC
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setStatus('idle');
                }}
                className="text-[10px] font-bold uppercase text-red-700 underline"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
