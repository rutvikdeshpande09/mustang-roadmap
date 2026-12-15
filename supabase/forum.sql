-- Mustang Roadmap: anonymous advice board.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Nothing here records who wrote anything: there is no author column, no account link, no IP address.
-- The site's server checks every post with AI first, then saves it using the service key.
-- Browsers (the public "anon" key) get NO direct access to these tables.

create extension if not exists pgcrypto;

create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('courses','clubs','sports','college','schedule','newtohs')),
  body text not null check (char_length(body) between 10 and 500),
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);

create table if not exists public.forum_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts(id) on delete cascade,
  body text not null check (char_length(body) between 3 and 500),
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);

create table if not exists public.forum_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.forum_posts(id) on delete cascade,
  reply_id uuid references public.forum_replies(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((post_id is not null) <> (reply_id is not null))
);

create index if not exists forum_posts_recent on public.forum_posts (status, created_at desc);
create index if not exists forum_replies_post on public.forum_replies (post_id, created_at);

-- Three reports hide a post or reply automatically (reports are anonymous too, so this is a simple count).
create or replace function public.forum_auto_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.post_id is not null and (select count(*) from public.forum_reports where post_id = new.post_id) >= 3 then
    update public.forum_posts set status = 'hidden' where id = new.post_id;
  elsif new.reply_id is not null and (select count(*) from public.forum_reports where reply_id = new.reply_id) >= 3 then
    update public.forum_replies set status = 'hidden' where id = new.reply_id;
  end if;
  return new;
end $$;
drop trigger if exists forum_reports_hide on public.forum_reports;
create trigger forum_reports_hide after insert on public.forum_reports for each row execute function public.forum_auto_hide();

-- Lock the tables: row-level security on with no policies means the public key can't read or write them.
alter table public.forum_posts enable row level security;
alter table public.forum_replies enable row level security;
alter table public.forum_reports enable row level security;

-- The service key (server only) is allowed in.
grant usage on schema public to service_role;
grant all on public.forum_posts, public.forum_replies, public.forum_reports to service_role;

-- To remove something yourself: Table Editor -> forum_posts / forum_replies -> set status to 'hidden' (or delete the row).
