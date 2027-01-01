create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  time_zone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select, update (time_zone) on public.profiles to authenticated;

create policy "People see their own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "People change their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function public.handle_new_user() returns trigger
  language plpgsql
  security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
