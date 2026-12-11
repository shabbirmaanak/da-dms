// Migration 002: starter templates, signing slots, matrix rules and sample Idarahs.
// All values are placeholders until DA supplies its authority matrix; edit them in Admin.
export const name = '002_seed';
export const sql = /* sql */ `
insert into idarahs (id, name) values
  ('buildings', 'Buildings and Maintenance (sample)'),
  ('accounts', 'Accounts (sample)'),
  ('taalim', 'Taalim (sample)'),
  ('outreach', 'Mumenaat Outreach (sample)')
on conflict (id) do nothing;

insert into signing_slots (id, label, sort) values
  ('finance', 'Finance Signatory', 10),
  ('director', 'Director', 20),
  ('executive_head', 'Executive Head', 99)
on conflict (id) do nothing;

insert into templates (id, doc_type, name, fields, body_html) values
  ('mnz-event', 'MNZ', 'Programme / Event', '["Programme","Mauze","Date","Expected attendees","Amount"]',
   '<p>Respectfully, we seek Manzoori for the {Programme} at {Mauze} on {Date}, for about {Expected attendees} mumenaat. The estimated cost is ₹{Amount}, detailed in the attached budget.</p>'),
  ('mnz-budget', 'MNZ', 'Budget / Expense', '["Purpose","Department","Amount"]',
   '<p>We seek Manzoori for an expense of ₹{Amount} towards {Purpose} for {Department}. Quotations are attached.</p>'),
  ('mnz-appoint', 'MNZ', 'Appointment', '["Name","Position","Initiative","From date"]',
   '<p>We seek Manzoori to appoint {Name} as {Position} in {Initiative} from {From date}.</p>'),
  ('ist-guidance', 'IST', 'General Guidance', '["Matter","Department"]',
   '<p>We respectfully seek Istirshad on the following matter concerning {Department}: {Matter}. Your guidance on how to proceed is humbly requested.</p>'),
  ('ist-policy', 'IST', 'Policy', '["Policy area","Proposal"]',
   '<p>We seek Istirshad on {Policy area}. The proposed approach: {Proposal}.</p>'),
  ('rpt-programme', 'RPT', 'Programme Report', '["Programme","Mauze","Date held","Attendance"]',
   '<p>Report of the {Programme} held at {Mauze} on {Date held}. Attendance: {Attendance}.</p>'),
  ('rpt-monthly', 'RPT', 'Monthly Report', '["Month","Initiative","Highlights"]',
   '<p>Monthly report of {Initiative} for {Month}: {Highlights}.</p>'),
  ('on-info', 'ON', 'For Information', '["Summary"]', '<p>For information: {Summary}</p>'),
  ('on-action', 'ON', 'For Action', '["Action required","By date"]', '<p>Action required: {Action required}, to be completed by {By date}.</p>')
on conflict (id) do nothing;

insert into matrix_rules (doc_type, template_id, min_amount, max_amount, slots, sort)
select * from (values
  ('MNZ', 'mnz-budget', null::numeric, 50000::numeric, array['director'], 10),
  ('MNZ', 'mnz-budget', 50000.01::numeric, null::numeric, array['finance','director'], 20),
  ('MNZ', 'mnz-event', null::numeric, null::numeric, array['finance','director'], 30),
  ('MNZ', null, null::numeric, null::numeric, array['director'], 90),
  ('IST', null, null::numeric, null::numeric, array['director'], 90),
  ('RPT', null, null::numeric, null::numeric, array['director'], 90),
  ('ON', 'on-info', null::numeric, null::numeric, array[]::text[], 10),
  ('ON', null, null::numeric, null::numeric, array['director'], 90)
) as v(doc_type, template_id, min_amount, max_amount, slots, sort)
where not exists (select 1 from matrix_rules);
`;
