import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CinemaStageShell } from './components/CinemaStageShell';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class StageErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message).slice(0, 220) : '',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Prevent unhandled render crash from blanking the stage permanently
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#0b0912] px-6 text-center text-[#efe7fa]">
          <p className="text-sm tracking-[0.14em] uppercase opacity-75">
            Stage interrupted
          </p>
          {this.state.errorMessage ? (
            <p className="max-w-md text-xs text-[#d4a6f4]/85 break-words">
              {this.state.errorMessage}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md border border-[#d4a6f4]/40 bg-[#1a1428] px-4 py-2 text-xs tracking-[0.16em] uppercase text-[#f6eeff] transition hover:border-[#d4a6f4]/80 hover:bg-[#241b38]"
          >
            Reload stage
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <StageErrorBoundary>
      <CinemaStageShell />
    </StageErrorBoundary>
  );
}
