import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuotaError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Unexpected application error';
    const isQuotaError = raw.toLowerCase().includes('quota exceeded');
    return {
      hasError: true,
      message: raw,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-8 shadow-[0_8px_28px_rgba(20,23,32,0.06)] dark:shadow-none">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-4">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="text-lg font-bold text-[#141720] dark:text-[#F5F3EE]">
              {this.state.isQuotaError ? 'Daily Database Quota Reached' : 'Something went wrong'}
            </h2>
          </div>

          <p className="text-sm text-[#646873] dark:text-[#9499A6] leading-relaxed mb-5">
            {this.state.isQuotaError
              ? 'The free-tier daily Firestore quota has been reached. Quotas reset daily at midnight Pacific Time, or you can upgrade your database plan in Firebase Console.'
              : 'An unexpected error interrupted this screen. Reloading usually resolves transient issues.'}
          </p>

          {this.state.isQuotaError && (
            <a
              href={upgradeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-sm font-semibold text-amber-600 dark:text-amber-400 underline underline-offset-4 mb-6"
            >
              Open Firebase Console Database Settings
            </a>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
