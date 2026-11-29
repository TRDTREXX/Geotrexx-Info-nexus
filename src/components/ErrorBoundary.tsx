'use client';

import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: ErrorBoundaryProps;
  declare state: ErrorBoundaryState;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'An unexpected database error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = `${parsed.operationType?.toUpperCase() || 'DB'} ERROR (${parsed.path || 'firestore'}): ${parsed.error}`;
      }
    } catch {
      // Keep original message if not JSON
    }
    return { hasError: true, errorMessage: displayMessage };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ConsortiumStudio ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-3xl mx-auto my-12 border-2 border-geotrexx-black p-8 bg-white text-geotrexx-black">
          <div className="w-full h-2 bg-geotrexx-crimson mb-4" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block mb-1">
            GEOTREXX CONSORTIUM • DATABASE GUARD
          </span>
          <h2 className="text-xl font-black uppercase mb-3">Database Operation Interrupted</h2>
          <p className="text-xs font-mono border border-geotrexx-black p-3 mb-5 break-words">
            {this.state.errorMessage}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="px-5 py-2 bg-geotrexx-black text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-crimson transition-colors cursor-pointer"
          >
            Reset Studio View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
