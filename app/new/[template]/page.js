import { notFound } from 'next/navigation';
import { getAccess, can } from '@/lib/access';
import { db } from '@/lib/db';
import { idarahList } from '@/lib/queries';
import { TYPES, ON_CATS } from '@/lib/workflow';
import Denied from '@/components/Denied';
import NewDraftForm from '@/components/NewDraftForm';
import { createDocument } from './actions';

export const dynamic = 'force-dynamic';

export default async function NewFromTemplate({ params }) {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const { template } = await params;
  const [tpl] = await db()`select * from templates where id = ${template} and active`;
  if (!tpl) notFound();
  if (!can(access.envelope, 'document', 'create', { scope: { t: 'doc_type', id: tpl.doc_type } })) return <Denied what={`drafting a ${TYPES[tpl.doc_type]}`} />;
  const idarahs = await idarahList();
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <div className="head"><div><h1>{TYPES[tpl.doc_type]}: {tpl.name}</h1><p className="note">Fill the basics. They start the text on the letterhead, where you then type the whole document.</p></div></div>
      <NewDraftForm tpl={{ id: tpl.id, doc_type: tpl.doc_type, fields: tpl.fields }} idarahs={idarahs} onCats={ON_CATS} create={createDocument} />
    </div>
  );
}
