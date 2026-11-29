'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const ConsortiumStudio = dynamic(
  () => import('@/components/ConsortiumStudio').then((mod) => mod.ConsortiumStudio),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-white flex items-center justify-center font-mono text-xs uppercase tracking-widest text-geotrexx-black">
        Loading GEOTREXX Consortium Studio & Election Engine...
      </div>
    ),
  }
);

export default function ConsortiumClient() {
  const router = useRouter();

  return (
    <div className="fixed inset-0 z-[9999] bg-white overflow-auto">
      <ErrorBoundary>
        <ConsortiumStudio onBackToHome={() => router.push('/')} />
      </ErrorBoundary>
    </div>
  );
}