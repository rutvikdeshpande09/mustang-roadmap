-- Mustang Roadmap: accounts, saved plans and class-year forum.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run. Reads and writes are locked to signed-in users by row-level security.

create extension if not exists pgcrypto;

-- Text safety: no emails, links, or phone numbers in anything posted or in a handle.
create or replace function public.safe_text(t text) returns boolean
language sql immutable as $$
  select t !~* '(@|https?:|www\.|\.(com|net|org|io|gg|me|co|us)\y|[0-9]{3}[-. )]*[0-9]{3}[-. ]*[0-9]{4})'
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[A-Za-z0-9_]{3,20}$' and public.safe_text(handle)),
  class_year int not null check (class_year between 2027 and 2031),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  class_year int not null check (class_year between 2027 and 2031),
  category text not null check (category in ('advice','courses','clubs','sports','general')),
  title text not null check (char_length(title) between 3 and 120 and public.safe_text(title)),
  body text not null check (char_length(body) between 1 and 2000 and public.safe_text(body)),
  plan_summary text check (plan_summary is null or char_length(plan_summary) <= 1800),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1500 and public.safe_text(body)),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  reply_id uuid references public.replies(id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  check ((post_id is not null) <> (reply_id is not null))
);
create unique index if not exists reports_once_post on public.reports (reporter_id, post_id) where post_id is not null;
create unique index if not exists reports_once_reply on public.reports (reporter_id, reply_id) where reply_id is not null;
create index if not exists posts_room on public.posts (class_year, created_at desc);
create index if not exists replies_post on public.replies (post_id, created_at);

-- Create the profile automatically when someone signs up (handle, class year and the 13+ checkbox arrive as sign-up metadata).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'age13', '') <> 'true' then
    raise exception 'You must be 13 or older to create an account.';
  end if;
  insert into public.profiles (id, handle, class_year)
  values (new.id, new.raw_user_meta_data->>'handle', (new.raw_user_meta_data->>'class_year')::int);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Slow down spam: at most 5 posts or replies per 10 minutes per person.
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  execute format('select count(*) from public.%I where author_id = $1 and created_at > now() - interval ''10 minutes''', tg_table_name)
    into n using new.author_id;
  if n >= 5 then raise exception 'Slow down: you can post up to 5 times every 10 minutes.'; end if;
  return new;
end $$;
drop trigger if exists posts_rate on public.posts;
create trigger posts_rate before insert on public.posts for each row execute function public.rate_limit();
drop trigger if exists replies_rate on public.replies;
create trigger replies_rate before insert on public.replies for each row execute function public.rate_limit();

-- Three different people reporting something hides it until an admin looks at it.
create or replace function public.auto_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.post_id is not null and (select count(*) from public.reports where post_id = new.post_id) >= 3 then
    update public.posts set hidden = true where id = new.post_id;
  elsif new.reply_id is not null and (select count(*) from public.reports where reply_id = new.reply_id) >= 3 then
    update public.replies set hidden = true where id = new.reply_id;
  end if;
  return new;
end $$;
drop trigger if exists reports_hide on public.reports;
create trigger reports_hide after insert on public.reports for each row execute function public.auto_hide();

-- Row-level security: signed-in users only.
alter table public.profiles enable row level security;
alter table public.saved_plans enable row level security;
alter table public.posts enable row level security;
alter table public.replies enable row level security;
alter table public.reports enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (handle) on public.profiles to authenticated;

drop policy if exists plans_own on public.saved_plans;
create policy plans_own on public.saved_plans for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Anyone signed in can read every class-year room; you can only start a post in your own year.
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated using (not hidden or author_id = auth.uid());
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (author_id = auth.uid() and class_year = (select class_year from public.profiles where id = auth.uid()) and hidden = false);
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated using (author_id = auth.uid());

drop policy if exists replies_read on public.replies;
create policy replies_read on public.replies for select to authenticated using (not hidden or author_id = auth.uid());
drop policy if exists replies_insert on public.replies;
create policy replies_insert on public.replies for insert to authenticated with check (author_id = auth.uid() and hidden = false);
drop policy if exists replies_delete on public.replies;
create policy replies_delete on public.replies for delete to authenticated using (author_id = auth.uid());

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());
-- (Nobody can read reports from the app. Review them in the dashboard: Table Editor -> reports.)

-- Moderation, done in the dashboard Table Editor: set posts.hidden / replies.hidden to true to remove something from view.

-- Table access for signed-in users (newer Supabase projects don't grant this automatically).
-- Row-level security above still decides which rows each person can see or change.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.saved_plans to authenticated;
grant select, insert, delete on public.posts to authenticated;
grant select, insert, delete on public.replies to authenticated;
grant insert on public.reports to authenticated;
