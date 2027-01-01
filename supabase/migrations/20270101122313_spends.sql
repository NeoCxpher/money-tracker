create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  position smallint not null,
  unique (user_id, name),
  unique (id, user_id)
);

-- The phone makes the id, so the same spend sent twice is saved once.
create table public.spends (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id uuid not null,
  amount_paise integer not null check (amount_paise between 1 and 99999999),
  note text not null default '' check (char_length(note) <= 80),
  spent_on date not null check (spent_on >= '2000-01-01'),
  created_at timestamptz not null default now(),
  -- Both columns, so a spend can only use its own person's category.
  foreign key (category_id, user_id) references public.categories (id, user_id)
);

create index spends_newest on public.spends (user_id, spent_on desc, created_at desc);
create index spends_category on public.spends (category_id, user_id);

alter table public.categories enable row level security;
alter table public.spends enable row level security;

revoke all on public.categories, public.spends from anon, authenticated;
grant select on public.categories to authenticated;
grant select, delete,
  insert (id, category_id, amount_paise, note, spent_on, created_at),
  update (category_id, amount_paise, note, spent_on)
  on public.spends to authenticated;

create policy "People see their own categories" on public.categories
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "People see their own spends" on public.spends
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "People add their own spends" on public.spends
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "People change their own spends" on public.spends
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "People delete their own spends" on public.spends
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.add_default_categories(person uuid) returns void
  language sql
  security definer set search_path = ''
as $$
  insert into public.categories (user_id, name, position)
  values (person, 'Food', 1), (person, 'Bills', 2), (person, 'Groceries', 3),
         (person, 'Shopping', 4), (person, 'Travel', 5), (person, 'Other', 6);
$$;

revoke execute on function public.add_default_categories(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user() returns trigger
  language plpgsql
  security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  perform public.add_default_categories(new.id);
  return new;
end;
$$;

-- People who signed up before this existed.
select public.add_default_categories(id) from public.profiles;

create function public.spent_by_category(first_day date, last_day date)
  returns table (category_id uuid, paise bigint)
  language sql stable security invoker set search_path = ''
as $$
  select s.category_id, sum(s.amount_paise)::bigint
  from public.spends s
  where s.spent_on between first_day and last_day
  group by s.category_id;
$$;

-- Returns whole days, so that each day's total is right: every match on or after the day of
-- the last one asked for. "more" says whether there are older matches.
create function public.find_spends(search text, in_category uuid, at_least integer)
  returns table (
    id uuid, category_id uuid, amount_paise integer, note text,
    spent_on date, created_at timestamptz, more boolean
  )
  language sql stable security invoker set search_path = ''
as $$
  with matches as (
    select s.id, s.category_id, s.amount_paise, s.note, s.spent_on, s.created_at
    from public.spends s
    join public.categories c on c.id = s.category_id
    where (in_category is null or s.category_id = in_category)
      and (position(lower(search) in lower(s.note)) > 0
        or position(lower(search) in lower(c.name)) > 0)
  ),
  oldest as (
    select min(d.spent_on) as day
    from (select m.spent_on from matches m order by m.spent_on desc limit at_least) d
  )
  select m.*, exists (select 1 from matches e, oldest where e.spent_on < oldest.day)
  from matches m, oldest
  where m.spent_on >= oldest.day
  order by m.spent_on desc, m.created_at desc, m.id;
$$;

revoke execute on function public.spent_by_category(date, date) from public, anon;
revoke execute on function public.find_spends(text, uuid, integer) from public, anon;
grant execute on function public.spent_by_category(date, date) to authenticated;
grant execute on function public.find_spends(text, uuid, integer) to authenticated;
