import { Component, type ErrorInfo, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Alert } from './Alert';
import { Button } from './Button';

export interface ErrorBoundaryProps {
  children: ReactNode;
  /** Custom fallback. Receives the error and a `reset` callback that re-mounts the children. */
  fallback?: (error: Error, reset: () => void) => ReactNode;
  /**
   * Called when a descendant throws. Pipe this into LogConsole entries so the crash is recorded
   * without restarting the resident driver.
   */
  onError?: (error: Error, info: ErrorInfo) => void;
  title?: string;
  className?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * React failure containment for the config window. Catches render errors in its subtree, reports them
 * through `onError`, and offers a Retry that remounts only the crashed section — the driver process
 * keeps running untouched.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info);
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    const { children, fallback, title, className } = this.props;

    if (error) {
      if (fallback) return fallback(error, this.reset);
      return (
        <div className={cn('nori-errorboundary', className)}>
          <Alert tone="danger" title={title ?? 'This section crashed'}>
            <div className="nori-errorboundary__body">
              <p className="nori-errorboundary__message">{error.message || 'Unexpected interface error'}</p>
              <p className="nori-errorboundary__hint">
                The driver keeps running in its own process. Retry reloads only this section.
              </p>
              <div className="nori-errorboundary__actions">
                <Button size="sm" variant="primary" onClick={this.reset}>
                  Retry
                </Button>
              </div>
            </div>
          </Alert>
        </div>
      );
    }

    return children;
  }
}
