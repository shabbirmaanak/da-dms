import { fleet } from '@/da-module-gate.js';

/** "denied" and "could not check" are different words on screen (FLEET-APP Part D §4). */
export default async function Denied({ status = 'forbidden', what }) {
  if (status === 'unreadable') {
    return (
      <div className="panel stack" role="alert">
        <h2>Couldn't check your access</h2>
        <p>DA Core didn't answer, so Murasalaat can't tell what you may do. Nothing is wrong with your permissions. Try again in a minute.</p>
      </div>
    );
  }
  if (status === 'unauthenticated') {
    let login = '/';
    try { login = (await fleet()).login; } catch {}
    return (
      <div className="panel stack" role="alert">
        <h2>You're signed out</h2>
        <p>Your DA Core session has ended.</p>
        <p><a className="btn pri" href={login}>Sign in again</a></p>
      </div>
    );
  }
  return (
    <div className="panel stack" role="alert">
      <h2>You don't have access to {what || 'this page'}</h2>
      <p>Your DA Core account doesn't include this permission in Murasalaat. Ask your Module Admin or a Super Admin to grant it in DA Core.</p>
    </div>
  );
}
