'use server';
import { revalidatePath } from 'next/cache';
import { getAccess } from '@/lib/access';
import { runAction, saveDraft, addAnnotation, resolveAnnotation, referralAction } from '@/lib/workflow';

// Every Server Action re-checks identity and rights with DA Core; none trusts the page.
async function guarded(fn) {
  const access = await getAccess();
  if (access.status === 'unauthenticated') return { error: 'You are signed out. Sign in again from DA Core.', code: 'unauthenticated' };
  if (access.status !== 'ok') return { error: "Couldn't check your access with DA Core. Try again in a minute.", code: 'unreadable' };
  try {
    return (await fn(access)) || { ok: true };
  } catch (e) {
    if (e?.code) return { error: e.message, code: e.code };
    console.error(e);
    return { error: 'Something went wrong. Nothing was changed.', code: 'error' };
  }
}

export async function act(id, key, input) {
  const r = await guarded((a) => runAction(a, id, key, input || {}));
  revalidatePath(`/d/${id}`);
  return r;
}

export async function save(id, input) {
  return guarded((a) => saveDraft(a, id, input || {}));
}

export async function annotate(id, input) {
  const r = await guarded((a) => addAnnotation(a, id, input || {}));
  revalidatePath(`/d/${id}`);
  return r;
}

export async function resolveNote(id, noteId) {
  const r = await guarded((a) => resolveAnnotation(a, id, Number(noteId)));
  revalidatePath(`/d/${id}`);
  return r;
}

export async function referralStep(id, referralId, step) {
  const r = await guarded((a) => referralAction(a, Number(referralId), step === 'done' ? 'done' : 'ack'));
  revalidatePath(`/d/${id}`);
  return r;
}
