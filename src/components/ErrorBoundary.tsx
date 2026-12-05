import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw, Database, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PixelWordmark } from "@/components/pixel/PixelWordmark";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { logError } from "@/utils/log";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  isConfirmingReset: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    isConfirmingReset: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logError("Uncaught error:", error, errorInfo);
  }

  private retry = () => {
    this.setState({ hasError: false, error: null, isConfirmingReset: false });
  };

  private resetData = () => {
    localStorage.clear();
    indexedDB.deleteDatabase("keyval-store");
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    const { isConfirmingReset, error } = this.state;

    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="flex w-full max-w-95 flex-col items-center">
          <div className="material-thick squircle flex w-full flex-col items-center rounded-panel px-6 pt-8 pb-6 text-center">
            <span
              className="squircle mb-5 grid h-14 w-14 place-items-center rounded-card bg-[color-mix(in_srgb,var(--color-destructive)_16%,transparent)]"
              style={{
                color: "var(--color-destructive)",
              }}
            >
              <PixelIcon name="alert" size={26} />
            </span>

            <h1 className="text-title-2 font-semibold tracking-[-0.02em] text-text">
              Something went wrong
            </h1>
            <p className="mt-2 text-subheadline leading-relaxed text-muted">
              {isConfirmingReset
                ? "This deletes every project, collection and preference stored in this browser. It cannot be undone."
                : "The app hit an unexpected error. Your projects and library are safe."}
            </p>

            {error?.message && !isConfirmingReset && (
              <details className="mt-4 w-full text-left">
                <summary className="cursor-pointer text-caption-1 text-faint transition-colors hover:text-muted">
                  Technical details
                </summary>
                <pre className="scrollbar-ios mt-2 max-h-32 overflow-auto rounded-control bg-surface-secondary p-3 text-caption-2 text-muted">
                  {error.message}
                </pre>
              </details>
            )}

            <div className="mt-7 flex w-full flex-col gap-2.5">
              {isConfirmingReset ? (
                <>
                  <Button
                    variant="danger"
                    size="lg"
                    fullWidth
                    shape="pill"
                    onClick={this.resetData}
                  >
                    Erase everything
                  </Button>
                  <Button
                    variant="gray"
                    size="lg"
                    fullWidth
                    shape="pill"
                    icon={<ChevronLeft size={16} />}
                    onClick={() => this.setState({ isConfirmingReset: false })}
                  >
                    Keep my data
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="filled"
                    size="lg"
                    fullWidth
                    shape="pill"
                    icon={<RotateCcw size={17} />}
                    onClick={this.retry}
                  >
                    Try again
                  </Button>
                  <Button
                    variant="gray"
                    size="lg"
                    fullWidth
                    shape="pill"
                    icon={<Database size={16} />}
                    onClick={() => this.setState({ isConfirmingReset: true })}
                  >
                    Reset local data
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="mt-6 text-faint">
            <PixelWordmark height={14} />
          </div>
        </div>
      </div>
    );
  }
}
