/**
 * Prueba del cliente de la pasarela con un servidor falso (sin MySQL ni PHP):
 *  - lecturas: reintenta ante HTML 200, 502 y cortes de red, con marca de tiempo nueva en cada intento
 *  - escrituras: UN solo intento ante timeout/502/HTML (nunca duplica un INSERT/UPDATE)
 *  - escrituras: reintenta solo errores que MySQL garantiza que no ejecutaron nada (1213 deadlock)
 *  - errores SQL reales (1062) no se reintentan
 * Uso: npx tsx scripts/gateway-retry-test.ts
 */
import http from 'node:http';
import assert from 'node:assert/strict';

type Handler = (n: number, headers: http.IncomingHttpHeaders, body: string, res: http.ServerResponse) => void;
let handler: Handler = () => {};
let calls = 0;
const stamps: string[] = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    calls++;
    stamps.push(String(req.headers['x-ct-timestamp']));
    handler(calls, req.headers, body, res);
  });
});
const json = (res: http.ServerResponse, status: number, data: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
};

async function main() {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  process.env.DB_DRIVER = 'gateway';
  process.env.DB_GATEWAY_URL = `http://127.0.0.1:${port}`;
  process.env.DB_GATEWAY_SECRET = 'test-secret';
  process.env.DB_GATEWAY_TIMEOUT_MS = '400';
  const { rawQuery, atomic, pingDb } = await import('../src/client');
  const reset = (h: Handler) => {
    calls = 0;
    stamps.length = 0;
    handler = h;
  };

  // 1) Lectura: HTML 200 dos veces y luego OK → 3 llamadas, resultado correcto, marcas de tiempo distintas
  reset((n, _h, _b, res) => (n < 3 ? (res.writeHead(200, { 'content-type': 'text/html' }), res.end('<!DOCTYPE html><html>challenge</html>')) : json(res, 200, { ok: true, rows: [{ a: 1 }] })));
  assert.deepEqual(await rawQuery('SELECT 1 a'), [{ a: 1 }]);
  assert.equal(calls, 3);
  assert.equal(new Set(stamps).size >= 2, true, 'cada intento firma una marca de tiempo nueva');
  console.log('ok 1: lectura con HTML transitorio se recupera (3 intentos)');

  // 2) Lectura: 502 persistente → falla tras 3 intentos
  reset((_n, _h, _b, res) => json(res, 502, { ok: false, error: 'Bad gateway' }));
  await assert.rejects(rawQuery('SELECT 1'));
  assert.equal(calls, 3);
  console.log('ok 2: lectura con 502 persistente falla tras 3 intentos');

  // 3) Escritura con timeout: UN solo intento (el INSERT pudo haberse aplicado)
  reset(() => {
    /* nunca responde */
  });
  await assert.rejects(rawQuery('INSERT INTO t (id) VALUES (?)', ['x']));
  assert.equal(calls, 1);
  console.log('ok 3: INSERT con timeout no se reintenta (sin duplicados)');

  // 4) Escritura con 502 / HTML: un solo intento
  reset((_n, _h, _b, res) => json(res, 502, { ok: false, error: 'Bad gateway' }));
  await assert.rejects(atomic([{ toSQL: () => ({ sql: 'UPDATE t SET n = n - 1', params: [] }) }]));
  assert.equal(calls, 1);
  console.log('ok 4: batch/UPDATE con 502 no se reintenta');

  // 5) Escritura con deadlock 1213 (transacción revertida): se reintenta una vez
  reset((n, _h, _b, res) => (n === 1 ? json(res, 400, { ok: false, error: 'Deadlock', sqlState: '40001', errno: 1213 }) : json(res, 200, { ok: true, rows: [{ insertId: 0, affectedRows: 1 }] })));
  await atomic([{ toSQL: () => ({ sql: 'UPDATE t SET n = n - 1', params: [] }) }]);
  assert.equal(calls, 2);
  console.log('ok 5: deadlock 1213 en escritura se reintenta una vez');

  // 6) Duplicado 1062: no se reintenta
  reset((_n, _h, _b, res) => json(res, 400, { ok: false, error: 'Duplicate entry', sqlState: '23000', errno: 1062 }));
  await assert.rejects(rawQuery('SELECT 1'));
  assert.equal(calls, 1);
  console.log('ok 6: errores SQL reales (1062) no se reintentan');

  // 7) Concurrencia limitada: 20 lecturas simultáneas nunca superan DB_GATEWAY_CONCURRENCY (6)
  let inflight = 0;
  let maxInflight = 0;
  reset((_n, _h, _b, res) => {
    inflight++;
    maxInflight = Math.max(maxInflight, inflight);
    setTimeout(() => {
      inflight--;
      json(res, 200, { ok: true, rows: [] });
    }, 30);
  });
  await Promise.all(Array.from({ length: 20 }, () => rawQuery('SELECT 1')));
  assert.equal(calls, 20);
  assert.equal(maxInflight <= 6, true, `máximo simultáneo ${maxInflight}`);
  console.log(`ok 7: 20 lecturas simultáneas, máximo en vuelo ${maxInflight} (límite 6)`);

  // 8) ping reintenta
  reset((n, _h, _b, res) => (n === 1 ? res.destroy() : json(res, 200, { ok: true, version: '8.0' })));
  assert.equal((await pingDb()).ok, true);
  console.log('ok 8: ping se recupera de un corte de red');

  server.close();
  console.log('TODAS LAS PRUEBAS DEL CLIENTE DE LA PASARELA PASARON');
}
main().catch((e) => {
  console.error('FALLÓ', e);
  process.exit(1);
});
