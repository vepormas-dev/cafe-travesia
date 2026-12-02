import { connection } from 'next/server';
import { isDbConfigured, pingDb, rawQuery } from '@/lib/db';

/**
 * GET /api/health → chequeo público para monitores externos (UptimeRobot, Better Stack…).
 * 200 si el sitio y la base de datos responden; 503 si la base de datos falla.
 * Incluye `cron`: "ok" si las tareas programadas corrieron hace menos de 45 min, "stale" si no
 * (señal de que el cron dejó de llamar), "unknown" si no se pudo saber. No afecta el código HTTP.
 * No expone versiones, errores ni datos internos (el detalle está en /admin/monitor).
 */
export async function GET() {
  await connection();
  const t0 = Date.now();
  const db = isDbConfigured() ? await pingDb() : { ok: false, ms: 0 };
  let cron: 'ok' | 'stale' | 'unknown' = 'unknown';
  if (db.ok) {
    try {
      const [r] = await rawQuery<{ mins: number | string | null }>(`SELECT TIMESTAMPDIFF(MINUTE, MAX(created_at), UTC_TIMESTAMP()) AS mins FROM integration_events WHERE source = 'cron' AND event = 'run'`);
      const mins = r?.mins === null || r?.mins === undefined ? null : Number(r.mins);
      cron = mins === null ? 'stale' : mins <= 45 ? 'ok' : 'stale';
    } catch {
      cron = 'unknown';
    }
  }
  const body = { ok: db.ok, db: db.ok ? 'ok' : 'error', dbMs: db.ms, cron, ms: Date.now() - t0, ts: new Date().toISOString() };
  return Response.json(body, { status: db.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
