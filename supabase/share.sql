-- Mustang Roadmap: read-only shared plan links.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- A link stores only the course list (no name, no email, no student ID, no account, no IP address).
-- The link id is random (144 bits). The student's browser keeps a separate secret "off switch" key;
-- only a hash of it is stored, so nobody else can turn a link off, and we can't see who made it.
-- Browsers (the public "anon" key) get NO direct access: the site's server reads and writes with the service key.

create table if not exists public.shared_plans (
  token text primary key check (char_length(token) between 20 and 64),
  snapshot jsonb not null check (pg_column_size(snapshot) < 20000),
  revoke_hash text not null,
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 days')
);

alter table public.shared_plans enable row level security;

grant usage on schema public to service_role;
grant all on public.shared_plans to service_role;

-- To remove a link yourself: Table Editor -> shared_plans -> set revoked to true (or delete the row).
