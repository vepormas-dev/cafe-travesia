"use client";

import { useEffect } from 'react';

/**
 * Límite de error: si una consulta a la base de datos o a la pasarela falla en el servidor, se muestra
 * este mensaje con un botón para reintentar en vez de la pantalla genérica «This page couldn't load».
 */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[ui] error de página', error.digest ?? '', error.message);
  }, [error]);
  return (
    <div role="alert" className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 p-8 text-center">
      <h2 className="text-lg font-semibold">No pudimos cargar esta sección</h2>
      <p className="text-sm opacity-70">Fue un fallo momentáneo de conexión. Inténtalo de nuevo; si sigue pasando, avísanos.</p>
      <button type="button" onClick={() => reset()} className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white">
        Reintentar
      </button>
      {error.digest ? <p className="text-xs opacity-40">Referencia: {error.digest}</p> : null}
    </div>
  );
}
