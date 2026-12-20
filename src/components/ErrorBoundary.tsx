import React from "react";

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
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: unknown): void {
    console.error("Application render error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            backgroundColor: "#F6F2EA",
            color: "#1E1B18",
            fontFamily: "Georgia, serif",
            textAlign: "center",
          }}
        >
          <div
            style={{
              maxWidth: "520px",
              border: "1px solid #D5CBB8",
              backgroundColor: "#EFE9DC",
              padding: "32px 28px",
            }}
          >
            <h1 style={{ fontSize: "28px", margin: "0 0 12px", fontWeight: 500 }}>
              Folio &amp; Voice
            </h1>
            <p style={{ fontSize: "17px", lineHeight: 1.5, margin: "0 0 20px", color: "#5A5248" }}>
              Something went wrong while opening this page. Please reload to try again.
            </p>
            {this.state.message && (
              <p
                style={{
                  fontSize: "13px",
                  fontFamily: "monospace",
                  color: "#7A7267",
                  margin: "0 0 22px",
                  wordBreak: "break-word",
                }}
              >
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                backgroundColor: "#4A6B53",
                color: "#F6F2EA",
                border: "none",
                padding: "10px 22px",
                fontSize: "13px",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
