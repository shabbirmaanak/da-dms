// LOCAL TESTING ONLY. A tiny stand-in for DA Core so Murasalaat can be run on a laptop:
// it publishes da-fleet.json and JWKS, signs an RS256 session cookie for a chosen test
// person, and answers /api/access/me with that person's envelope in the real shape
// (mods.<key>.res.<resource> with v/c/e/d, rule, scopes, caps). Never deploy this.
//
//   node scripts/dev-dacore.mjs          # DA Core on http://localhost:4000
//   DA_CORE_URL=http://localhost:4000 MODULE_KEY=murasalaat npm run dev
import http from 'node:http';
import { generateKeyPair, exportJWK, SignJWT, jwtVerify, createLocalJWKSet } from 'jose';

const PORT = Number(process.env.PORT || 4000);
const BASE = `http://localhost:${PORT}`;
const KEY = process.env.MODULE_KEY || 'murasalaat';
const COOKIE = 'da_core_dev';

const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
const jwk = { ...(await exportJWK(publicKey)), kid: 'dev-1', alg: 'RS256', use: 'sig' };
const JWKS = createLocalJWKSet({ keys: [jwk] });

const all = (v, c, e, d, caps) => ({ v, c, e, d, rule: 'all', ...(caps ? { caps } : {}) });
const PEOPLE = {
  '30401122': { name: 'Initiator (test)', res: { document: all(true, true, true, false) } },
  '30402233': { name: 'HOD (test)', res: { review: all(true, false, false, false, ['clear_for_signing', 'return_with_notes']), document: all(true, false, false, false) } },
  '30403344': { name: 'Finance Signatory (test)', res: { signature: all(true, false, false, false, ['sign', 'request_edits']) } },
  '30404455': { name: 'Director (test)', res: { signature: all(true, false, false, false, ['sign', 'request_edits']) } },
  '30401212': { name: 'Executive Head (test)', res: { signature: all(true, false, false, false, ['sign', 'request_edits']) } },
  '30407788': { name: 'Araz Karnar Executive (test)', res: { araz: all(true, false, false, false, ['assign_print', 'send_office_note']) } },
  '30408899': { name: 'Operations (test)', res: { araz: all(true, false, false, false, ['mark_printed', 'send_office_note']), jawab: all(true, true, false, false) } },
  '30409900': { name: 'Araz Karnar (test)', res: { araz: all(true, false, false, false, ['record_custody']), jawab: all(true, true, false, false) } },
  '30401010': { name: 'Idarah contact, Outreach (test)', res: { referral: { v: true, rule: 'own', scopes: [{ t: 'idarah', id: 'outreach' }], caps: ['acknowledge', 'mark_done'] } } },
  '30405566': { name: 'Records (test)', res: { dms: all(true, false, false, false, ['file_record']) } },
  '30406677': { name: 'Module Admin (test)', res: { matrix: all(true, false, true, false), template: all(true, true, true, true), dms: all(true, false, false, false) } },
  '30400000': { name: 'No grants (test)', res: {} },
};

const fleet = {
  issuer: BASE, cookie: COOKIE, cookie_domain: 'localhost', login: `${BASE}/login`, login_return_param: 'redirect',
  logout: `${BASE}/logout`, jwks: `${BASE}/.well-known/jwks.json`, envelope: `${BASE}/api/access/me`,
  explain: `${BASE}/api/access/explain`, modules: `${BASE}/api/access/modules`,
};

const cookieOf = (req) => (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
async function who(req) {
  const c = cookieOf(req);
  if (!c) return null;
  try { return (await jwtVerify(decodeURIComponent(c), JWKS, { issuer: BASE })).payload; } catch { return null; }
}
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

http.createServer(async (req, res) => {
  const u = new URL(req.url, BASE);
  if (u.pathname === '/.well-known/da-fleet.json') return json(res, 200, fleet);
  if (u.pathname === '/.well-known/jwks.json') return json(res, 200, { keys: [jwk] });
  if (u.pathname === '/login') {
    const back = u.searchParams.get('redirect') || 'http://localhost:3000/';
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(`<!doctype html><meta name=viewport content="width=device-width"><title>Dev DA Core</title><body style="font:16px system-ui;max-width:560px;margin:40px auto;padding:0 16px"><h1>Dev DA Core: sign in as</h1><p>Local testing only.</p>${Object.entries(PEOPLE).map(([its, p]) => `<p><a href="/login/as?its=${its}&redirect=${encodeURIComponent(back)}">${esc(p.name)}</a> <small>${its}</small></p>`).join('')}</body>`);
  }
  if (u.pathname === '/login/as') {
    const its = u.searchParams.get('its');
    if (!PEOPLE[its]) return json(res, 400, { error: 'unknown person' });
    const token = await new SignJWT({ nm: PEOPLE[its].name }).setProtectedHeader({ alg: 'RS256', kid: 'dev-1' }).setSubject(its).setIssuer(BASE).setIssuedAt().setExpirationTime('12h').sign(privateKey);
    res.writeHead(302, { location: u.searchParams.get('redirect') || 'http://localhost:3000/', 'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax` });
    return res.end();
  }
  if (u.pathname === '/logout') { res.writeHead(302, { location: '/login', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0` }); return res.end(); }
  if (u.pathname === '/api/access/me') {
    const p = await who(req);
    if (!p) return json(res, 401, { error: 'not_authenticated', login: fleet.login, login_return_param: 'redirect' });
    const person = PEOPLE[p.sub] || { name: p.nm, res: {} };
    const has = Object.keys(person.res).length > 0;
    return json(res, 200, { its: p.sub, name: person.name, tier: has ? 'member' : 'recognised', mods: has ? { [KEY]: { res: person.res } } : {} });
  }
  if (u.pathname === '/api/access/modules') {
    const p = await who(req);
    if (!p) return json(res, 401, { error: 'not_authenticated' });
    return json(res, 200, [
      { key: 'core', name: 'DA Core', url: BASE + '/login', granted: true, status: 'Live' },
      { key: KEY, name: 'Murasalaat', url: 'http://localhost:3000/', granted: true, status: 'Beta' },
    ]);
  }
  json(res, 404, { error: 'not_found' });
}).listen(PORT, () => console.log(`dev DA Core on ${BASE}`));
