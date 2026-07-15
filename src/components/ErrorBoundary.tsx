import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("EnglishOS render error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="fatal-error">
        <div className="brand-mark">E</div>
        <p className="eyebrow">Recovery mode</p>
        <h1>Something interrupted this screen.</h1>
        <p>{this.state.error.message}</p>
        <button className="button button-primary" onClick={() => window.location.reload()}>
          Reload EnglishOS
        </button>
      </main>
    );
  }
}
