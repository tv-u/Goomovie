import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred while loading the page.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('GOOGOO MOVIES runtime error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.sessionStorage.clear();
    } catch {
      // Ignore cleanup failures
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070B14] px-4 py-12 text-white">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#00A8FF]/30 bg-[#0D1422] p-6 text-center shadow-2xl">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
            GOOGOO MOVIES
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB6C8]">
            Something interrupted loading this page. Reload below or clear the cached copy to start fresh.
          </p>
          {this.state.errorMessage && (
            <p className="rounded-lg bg-[#141F32] px-3 py-2 font-mono text-xs text-[#F044A4] break-words">
              {this.state.errorMessage}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary h-10 px-5 text-sm"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={() => void this.handleResetAndReload()}
              className="btn-secondary h-10 px-5 text-sm"
            >
              Clear Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
