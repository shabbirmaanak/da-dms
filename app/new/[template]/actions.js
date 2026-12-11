'use server';
import { redirect } from 'next/navigation';
import { getAccess } from '@/lib/access';
import { createDraft } from '@/lib/workflow';

export async function createDocument(input) {
  const access = await getAccess();
  if (access.status === 'unauthenticated') return { error: 'You are signed out. Sign in again from DA Core.' };
  if (access.status !== 'ok') return { error: "Couldn't check your access with DA Core. Try again in a minute." };
  let doc;
  try {
    doc = await createDraft(access, input || {});
  } catch (e) {
    return { error: e?.code ? e.message : 'Something went wrong. Nothing was saved.' };
  }
  redirect(`/d/${doc.id}`);
}
