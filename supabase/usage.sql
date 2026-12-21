-- Mustang Roadmap: anonymous feature counters for the admin dashboard.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Stores ONLY totals per day and feature name (like "print_balanced": 7). No ids, no names, no IP, no plan contents.

create table if not exists public.usage_counts (
  day date not null default current_date,
  kind text not null,
  n bigint not null default 0,
  primary key (day, kind)
);
alter table public.usage_counts enable row level security;

-- The website calls this to add one to a counter. Only the listed names are accepted.
create or replace function public.bump_usage(k text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if k not in ('print_basic','print_balanced','print_rigor','print_mine','print_all',
               'share_basic','share_balanced','share_rigor','share_mine','gpa_opened') then return; end if;
  insert into public.usage_counts (day, kind, n) values (current_date, k, 1)
  on conflict (day, kind) do update set n = public.usage_counts.n + 1;
end $$;
revoke all on function public.bump_usage(text) from public;
grant execute on function public.bump_usage(text) to anon, authenticated, service_role;

grant usage on schema public to service_role;
grant all on public.usage_counts to service_role;
