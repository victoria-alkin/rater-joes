// Last-resort safety net: if a page crashes or can't load, show a friendly
// message with a Reload button instead of a blank screen.
import { Component } from "react";
import { RotateCw } from "lucide-react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page error:", error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    // Clear the error when navigating to another page
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="card p-8 max-w-sm w-full text-center">
          <h1 className="font-display text-2xl font-semibold mb-2">Something went wrong</h1>
          <p className="text-ink-muted mb-6">
            This page didn't load properly. Reloading usually fixes it, especially right after the site was updated.
          </p>
          <div className="flex flex-col gap-2">
            <button onClick={() => window.location.reload()} className="btn-primary h-11">
              <RotateCw className="w-4 h-4" /> Reload page
            </button>
            <a href="/" className="btn-secondary h-11">Go to home page</a>
          </div>
        </div>
      </div>
    );
  }
}
