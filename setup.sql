-- Только для нового сезона. Выполняется один раз владельцем проекта.
begin;
create table public.nis_entries (
  season integer not null,
  player text not null check (length(trim(player)) between 1 and 80),
  email text not null check (length(email)<=150 and position('@' in email)>1),
  grade smallint not null check (grade between 7 and 12),
  category text not null check (category in ('boys','girls')),
  level text not null check (level in ('Начинающий','Любитель','Продвинутый')),
  racket boolean not null,
  created_at timestamptz not null default now()
);
create unique index nis_entries_unique on public.nis_entries(season,lower(trim(email)));
alter table public.nis_entries enable row level security;
revoke all on public.nis_entries from public,anon,authenticated;
grant insert(season,player,email,grade,category,level,racket) on public.nis_entries to anon;
create policy applications on public.nis_entries for insert to anon with check (season=2027);
commit;
