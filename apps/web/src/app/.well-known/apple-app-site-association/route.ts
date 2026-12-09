/**
 * Universal Links de iOS. APPLE_TEAM_ID = Team ID de Apple Developer › Membership.
 * Admite varios separados por coma: durante una transferencia de la app se publican el equipo
 * anterior y el nuevo, así los enlaces funcionan en las dos versiones instaladas.
 * La app declara ios.associatedDomains = ["applinks:cafetravesia.com"].
 */
export function GET() {
  const teams = (process.env.APPLE_TEAM_ID ?? '8KLQR9X7ML').split(',').map((s) => s.trim()).filter(Boolean);
  const appIDs = (teams.length ? teams : ['8KLQR9X7ML']).map((team) => `${team}.co.cafetravesia.app`);
  const body = {
    applinks: { details: [{ appIDs, components: ['/tienda/*', '/academia/*', '/cuenta/*', '/suscripciones/*'].map((p) => ({ '/': p })) }] },
    webcredentials: { apps: appIDs },
  };
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
