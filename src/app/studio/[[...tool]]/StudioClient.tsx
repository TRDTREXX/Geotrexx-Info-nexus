'use client';

import { useEffect, useState } from 'react';
import { NextStudio } from 'next-sanity/studio';
import config from '../../../../sanity.config';

export default function StudioClient() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="fixed inset-0 z-[9999] bg-white flex items-center justify-center font-mono text-xs uppercase tracking-widest text-black">
        Loading GEOTREXX Studio...
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] bg-white overflow-auto">
      <NextStudio config={config} />
    </div>
  );
}