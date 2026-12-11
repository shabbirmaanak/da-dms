import 'server-only';
import { fleet } from '@/da-module-gate.js';

/** The Apps menu list from DA Core, with the person's own cookie. null = couldn't load. */
export async function appsMenu(cookieHeader) {
  try {
    const f = await fleet();
    if (!f.modules) return null;
    const r = await fetch(f.modules, { headers: { cookie: cookieHeader || '' }, redirect: 'manual', cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    const list = Array.isArray(j) ? j : Array.isArray(j?.modules) ? j.modules : null;
    if (!list) return null;
    const apps = list
      .filter((m) => m && m.granted === true && m.url)
      .map((m) => ({ key: String(m.key || m.module || ''), name: String(m.name?.en || m.name || m.key), url: String(m.url), status: m.status || null }));
    apps.sort((a, b) => (a.key === 'core' ? -1 : b.key === 'core' ? 1 : 0));
    return { apps, core: f.issuer };
  } catch {
    return null;
  }
}
