import React from 'react';
import { Button } from '@/components/ui/button';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected rendering error occurred.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ShopSphere UI ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            ShopSphere
          </p>
          <h1 className="mt-2 font-editorial text-4xl font-semibold text-foreground">
            Something went wrong
          </h1>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            {this.state.message}
          </p>
          <div className="mt-6 flex gap-3">
            <Button onClick={() => window.location.reload()}>Reload Page</Button>
            <Button
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
            >
              Return Home
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
