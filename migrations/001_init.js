// Migration 001: core tables. Backwards compatible by construction (new tables only).
export const name = '001_init';
export const sql = /* sql */ `
create extension if not exists pgcrypto;

create table if not exists idarahs (
  id text primary key,
  name text not null,
  active boolean not null default true,
  updated_by text, updated_at timestamptz not null default now()
);

create table if not exists templates (
  id text primary key,
  doc_type text not null check (doc_type in ('IST','MNZ','RPT','ON')),
  name text not null,
  version int not null default 1,
  fields jsonb not null default '[]',
  body_html text not null default '',
  active boolean not null default true,
  created_by text, created_at timestamptz not null default now(),
  updated_by text, updated_at timestamptz not null default now()
);

-- A signing slot is a seat in the signing order (Finance, Director, Executive Head...).
-- its_ids lists who may sign in that seat; they must also hold signature/sign in DA Core.
create table if not exists signing_slots (
  id text primary key,
  label text not null,
  its_ids text[] not null default '{}',
  sort int not null default 0,
  updated_by text, updated_at timestamptz not null default now()
);

-- Authority matrix: which slots sign which document, in order. The Executive Head
-- slot is always appended last by the workflow, so it is not listed here.
create table if not exists matrix_rules (
  id serial primary key,
  doc_type text not null check (doc_type in ('IST','MNZ','RPT','ON')),
  template_id text references templates(id),
  min_amount numeric,
  max_amount numeric,
  slots text[] not null default '{}',
  sort int not null default 0,
  updated_by text, updated_at timestamptz not null default now()
);

create table if not exists serials (
  doc_type text not null,
  hijri_year int not null,
  last int not null default 0,
  primary key (doc_type, hijri_year)
);

create sequence if not exists draft_no_seq start 1001;

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  temp_no text not null unique,
  ref_no text unique,
  doc_type text not null check (doc_type in ('IST','MNZ','RPT','ON')),
  template_id text references templates(id),
  template_version int,
  form text check (form in ('sajadaat','taslimaat')),
  on_category text check (on_category in ('sk','idarah','person','internal')),
  on_target text,
  subject text not null default '',
  dept_code text not null default 'HQ',
  amount numeric,
  fields jsonb not null default '{}',
  body_html text not null default '',
  version int not null default 1,
  status text not null default 'draft',
  signers text[] not null default '{}',
  sign_index int not null default 0,
  araz_targets text[] not null default '{}',
  araz_index int not null default 0,
  print_by text,
  returned_by text,
  initiator_its text not null,
  initiator_initials text,
  physical jsonb,
  sent jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  submitted_at timestamptz,
  filed_at timestamptz,
  last_moved_at timestamptz not null default now()
);
create index if not exists documents_status_idx on documents(status);
create index if not exists documents_initiator_idx on documents(initiator_its);

create table if not exists document_versions (
  id bigserial primary key,
  document_id uuid not null references documents(id) on delete cascade,
  version int not null,
  subject text,
  body_html text,
  body_hash text,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists signatures (
  id bigserial primary key,
  document_id uuid not null references documents(id) on delete cascade,
  version int not null,
  slot_id text not null,
  slot_label text,
  signer_its text not null,
  signer_name text,
  body_hash text not null,
  code text not null,
  voided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists annotations (
  id bigserial primary key,
  document_id uuid not null references documents(id) on delete cascade,
  version int not null,
  quote text,
  body text not null,
  visibility text not null default 'internal',
  status text not null default 'open',
  author_its text not null,
  author_name text,
  created_at timestamptz not null default now(),
  resolved_by text,
  resolved_at timestamptz
);

create table if not exists custody_events (
  id bigserial primary key,
  document_id uuid not null references documents(id) on delete cascade,
  action text not null,
  actor_its text not null,
  created_at timestamptz not null default now()
);

create table if not exists jawabs (
  id bigserial primary key,
  document_id uuid not null unique references documents(id) on delete cascade,
  jawab_type text not null,
  summary text not null,
  authority text,
  file_key text,
  file_type text,
  file_size int,
  recorded_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists referrals (
  id bigserial primary key,
  document_id uuid not null references documents(id) on delete cascade,
  idarah_id text not null references idarahs(id),
  extract text,
  status text not null default 'open',
  acknowledged_by text, acknowledged_at timestamptz,
  done_by text, done_at timestamptz,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists attachments (
  id bigserial primary key,
  document_id uuid not null references documents(id) on delete cascade,
  version int not null,
  file_key text not null,
  name text not null,
  file_type text,
  file_size int,
  created_by text not null,
  created_at timestamptz not null default now()
);

-- Append-only, hash-chained per document. Nothing updates or deletes rows here.
create table if not exists audit_log (
  id bigserial primary key,
  document_id uuid,
  version int,
  event text not null,
  actor_its text,
  actor_name text,
  remark text,
  payload jsonb,
  prev_hash text,
  hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists audit_doc_idx on audit_log(document_id, id);

create or replace function audit_log_no_change() returns trigger language plpgsql as $$
begin raise exception 'audit_log is append-only'; end $$;
drop trigger if exists audit_log_append_only on audit_log;
create trigger audit_log_append_only before update or delete on audit_log
  for each row execute function audit_log_no_change();
`;
