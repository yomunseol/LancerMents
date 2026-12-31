"use client";

import { useEffect } from "react";

const COPY = {
  code: "500",
  title: "Something went wrong",
  body: "An unexpected error prevented the page from loading.",
  retry: "Try again",
  home: "Back to home",
};

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app/global-error]", error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 16px",
          backgroundColor: "#120d11",
          color: "#f8f4f7",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        <main
          style={{
            width: "100%",
            maxWidth: "28rem",
            backgroundColor: "#1a1318",
            border: "1px solid rgba(226, 180, 204, 0.16)",
            borderRadius: "14px",
            padding: "32px",
            textAlign: "center",
            boxSizing: "border-box",
          }}
        >
          <p
            style={{
              margin: 0,
              fontFamily: "ui-monospace, SFMono-Regular, monospace",
              fontSize: "14px",
              fontVariantNumeric: "tabular-nums",
              color: "#dfd8dd",
            }}
          >
            {COPY.code}
          </p>

          <h1
            style={{
              margin: "12px 0 0 0",
              fontSize: "24px",
              fontWeight: 300,
              letterSpacing: "-0.025em",
              color: "#f8f4f7",
            }}
          >
            {COPY.title}
          </h1>

          <p
            style={{
              margin: "12px 0 0 0",
              fontSize: "14px",
              lineHeight: 1.6,
              color: "#dfd8dd",
            }}
          >
            {COPY.body}
          </p>

          {error.digest && (
            <p
              style={{
                margin: "12px 0 0 0",
                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                fontSize: "12px",
                fontVariantNumeric: "tabular-nums",
                color: "#dfd8dd",
              }}
            >
              {error.digest}
            </p>
          )}

          <div
            style={{
              marginTop: "32px",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: "44px",
                padding: "10px 24px",
                border: "none",
                borderRadius: "6px",
                backgroundColor: "#d8a8d3",
                color: "#151115",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {COPY.retry}
            </button>

            <a
              href="/"
              style={{
                display: "inline-flex",
                minHeight: "44px",
                alignItems: "center",
                justifyContent: "center",
                padding: "10px 24px",
                border: "1px solid rgba(226, 180, 204, 0.16)",
                borderRadius: "6px",
                backgroundColor: "transparent",
                color: "#f8f4f7",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "none",
                boxSizing: "border-box",
              }}
            >
              {COPY.home}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
