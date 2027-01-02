"use client";

/** Last-resort boundary (errors in the root layout). Must render its own <html>. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#f7f7f7", fontFamily: "system-ui, sans-serif", color: "#0b0b0d" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 30, letterSpacing: "-0.03em", margin: 0 }}>Let&apos;s try that again</h1>
          <p style={{ color: "#8b8a87" }}>Something failed to load.</p>
          <button onClick={() => (reset(), location.reload())} style={{ height: 46, padding: "0 22px", borderRadius: 999, border: 0, background: "#0b0b0d", color: "#fff", fontSize: 14, cursor: "pointer" }}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
