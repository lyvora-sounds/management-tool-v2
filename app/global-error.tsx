"use client";

// The last resort: the root layout itself failed, so there is no theme, no translations and no providers here.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, textAlign: "center" }}>
        <div role="alert" style={{ maxWidth: 420, padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Something went wrong / Algo salió mal</h1>
          <p style={{ color: "#555" }}>What you saved is safe. Try again. / Lo que guardaste está a salvo. Inténtalo de nuevo.</p>
          {error.digest && <p style={{ fontFamily: "monospace", fontSize: 12, color: "#555" }}>{error.digest}</p>}
          <button type="button" onClick={reset} style={{ padding: "8px 16px", fontSize: 14, cursor: "pointer" }}>
            Try again / Intentar de nuevo
          </button>
        </div>
      </body>
    </html>
  );
}
