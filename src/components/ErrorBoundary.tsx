import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Errore imprevisto dell’applicazione.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060A14] text-[#F1F6FF] flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl obsidian-panel border-[#EF4444]/40 p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#EF4444]">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold">
                Si è verificato un problema tecnico
              </h2>
            </div>
            <p className="text-xs text-[#8EA2BF] leading-relaxed">
              Ricarica la pagina per ripristinare la sessione. Se il problema
              persiste, verifica la connessione di rete.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-semibold"
            >
              Ricarica pagina
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
