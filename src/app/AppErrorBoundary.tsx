import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props { children: ReactNode }
interface State { error: Error | null }

export class AppErrorBoundary extends Component<Props, State> {
  public override state: State = { error: null };

  public static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('BankerBres UI error', error, info.componentStack);
  }

  public override render(): ReactNode {
    if (this.state.error === null) return this.props.children;
    return (
      <main className="fatal-screen" role="alert">
        <p>BankerBres konnte diese Ansicht nicht laden.</p>
        <h1>Etwas ist aus dem Takt geraten.</h1>
        <pre>{this.state.error.message}</pre>
        <button type="button" onClick={() => window.location.reload()}>Seite neu laden</button>
      </main>
    );
  }
}
