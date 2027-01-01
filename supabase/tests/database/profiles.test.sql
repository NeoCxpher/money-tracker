begin;
select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  'select id from public.profiles',
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'Asha sees only her own profile'
);
select results_eq(
  'select time_zone from public.profiles',
  array['Asia/Kolkata'],
  'a new profile starts on Indian time'
);
select results_eq(
  $$update public.profiles set time_zone = 'Asia/Dubai' returning id$$,
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'Asha can change her own time zone'
);
select is_empty(
  $$update public.profiles set time_zone = 'UTC'
    where id = '22222222-2222-2222-2222-222222222222' returning id$$,
  'Asha cannot change Ravi''s profile'
);
select throws_ok(
  $$insert into public.profiles (id) values ('22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'Asha cannot create a profile for someone else'
);
select throws_ok(
  'delete from public.profiles',
  '42501', null, 'Asha cannot delete profiles directly'
);

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok(
  'select * from public.profiles',
  '42501', null, 'a signed-out visitor sees no profiles'
);

select * from finish();
rollback;
