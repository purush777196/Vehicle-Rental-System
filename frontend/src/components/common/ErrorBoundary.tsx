import React from 'react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <Card className="max-w-md w-full text-center space-y-4">
            <h2 className="text-lg font-bold text-[#DC2626]">Something went wrong</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{this.state.message}</p>
            <Button onClick={() => window.location.reload()}>Reload Page</Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
