"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-CO">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0, textAlign: 'center' }}>
        <div role="alert" style={{ maxWidth: 420, padding: 24 }}>
          <h2>No pudimos cargar la página</h2>
          <p style={{ opacity: 0.7 }}>Fue un fallo momentáneo. Inténtalo de nuevo en unos segundos.</p>
          <button type="button" onClick={() => reset()} style={{ padding: '8px 16px', borderRadius: 8, border: 0, background: '#000', color: '#fff' }}>
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
