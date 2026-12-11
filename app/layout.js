import './globals.css';
import './shell.css';
import './app.css';
import Link from 'next/link';
import { getAccess, can, DOC_TYPES } from '@/lib/access';
import { appsMenu } from '@/lib/apps';
import AppsMenu from '@/components/AppsMenu';
import { Inbox, DocPlus, Tracker, Scan, Archive, Settings } from '@/components/icons';

export const metadata = { title: 'Murasalaat', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }) {
  const access = await getAccess();
  const staging = /dawoodibohrawomen\.com/.test(process.env.DA_CORE_URL || '');
  const signedIn = access.status === 'ok' && access.who;
  const env = access.envelope;
  const anyType = (r, v, cap) => DOC_TYPES.some((t) => can(env, r, v, { cap, scope: { t: 'doc_type', id: t } }));
  const apps = signedIn ? await appsMenu(access.cookieHeader) : null;
  const nav = signedIn
    ? [
        ['/', 'Inbox', Inbox, true],
        ['/new', 'New draft', DocPlus, anyType('document', 'create')],
        ['/tracker', 'File tracker', Tracker, anyType('araz', 'view') || anyType('dms', 'view') || anyType('review', 'view') || anyType('signature', 'view')],
        ['/scan', 'Scan QR', Scan, anyType('araz', 'view')],
        ['/dms', 'Records', Archive, anyType('dms', 'view')],
        ['/admin', 'Templates and matrix', Settings, can(env, 'matrix', 'view') || can(env, 'template', 'view')],
      ].filter((n) => n[3])
    : [];

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=EB+Garamond:wght@700&family=Noto+Naskh+Arabic:wght@400;600&display=swap" />
      </head>
      <body>
        {staging && <div className="staging-band">Staging. Test data only; nothing here is real and no messages are sent.</div>}
        <header className="top no-print">
          <Link href="/" className="brand">Murasalaat</Link>
          {signedIn && <AppsMenu data={apps} moduleKey={process.env.MODULE_KEY} coreUrl={process.env.DA_CORE_URL} />}
          {signedIn && <span className="who">{access.who.name || access.who.itsId}</span>}
        </header>
        <div className={signedIn ? 'shell' : 'shell bare'}>
          {signedIn && (
            <nav className="side no-print" aria-label="Murasalaat">
              {nav.map(([href, label, Icon]) => (
                <Link key={href} href={href} className="nav-a"><Icon className="size-5" />{label}</Link>
              ))}
            </nav>
          )}
          <main className="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
