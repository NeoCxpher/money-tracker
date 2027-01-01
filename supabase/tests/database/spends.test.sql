begin;
select plan(27);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@example.com');

-- Fixed ids, so the tests can name other people's rows.
create temporary table ids on commit drop as
  select user_id, name, id from public.categories;
grant select on ids to authenticated;
create function pg_temp.category(person text, named text) returns uuid language sql as $$
  select id from ids where name = named and user_id = case person
    when 'asha' then '11111111-1111-1111-1111-111111111111'::uuid
    else '22222222-2222-2222-2222-222222222222'::uuid end
$$;

insert into public.spends (id, user_id, category_id, amount_paise, note, spent_on) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   pg_temp.category('ravi', 'Food'), 99900, 'Ravi dinner', '2027-01-02');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  'select name from public.categories order by position',
  array['Food', 'Bills', 'Groceries', 'Shopping', 'Travel', 'Other'],
  'a new account starts with six categories, and sees only its own'
);
select throws_ok(
  $$insert into public.categories (user_id, name, position)
    values ('11111111-1111-1111-1111-111111111111', 'Rent', 7)$$,
  '42501', null, 'categories cannot be changed yet'
);

select lives_ok(
  $$insert into public.spends (id, category_id, amount_paise, note, spent_on, created_at) values
    ('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.category('asha', 'Travel'), 12000, 'Auto to the station', '2027-01-02', '2027-01-02 10:00+05:30'),
    ('aaaaaaaa-0000-0000-0000-000000000002', pg_temp.category('asha', 'Food'), 6000, 'Chai', '2027-01-02', '2027-01-02 11:00+05:30'),
    ('aaaaaaaa-0000-0000-0000-000000000003', pg_temp.category('asha', 'Shopping'), 50000, '50% off shoes', '2027-01-02', '2027-01-02 12:00+05:30'),
    ('aaaaaaaa-0000-0000-0000-000000000004', pg_temp.category('asha', 'Shopping'), 20000, 'a_b cables', '2026-12-31', '2026-12-31 12:00+05:30'),
    ('aaaaaaaa-0000-0000-0000-000000000005', pg_temp.category('asha', 'Shopping'), 10000, 'aXb cables', '2026-12-30', '2026-12-30 12:00+05:30')$$,
  'Asha can add her own spends'
);
select results_eq(
  'select distinct user_id from public.spends',
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'Asha sees only her own spends'
);

-- The phone may send the same spend twice when a reply is lost.
insert into public.spends (id, category_id, amount_paise, note, spent_on)
  values ('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.category('asha', 'Travel'), 12000, 'Auto to the station', '2027-01-02')
  on conflict (id) do nothing;
select is((select count(*) from public.spends where note = 'Auto to the station'), 1::bigint,
  'the same spend sent twice counts once');

select throws_ok(
  $$insert into public.spends (id, category_id, amount_paise, spent_on)
    values (gen_random_uuid(), pg_temp.category('ravi', 'Food'), 12000, '2027-01-02')$$,
  '23503', null, 'a spend cannot use someone else''s category'
);
select throws_ok(
  $$insert into public.spends (id, user_id, category_id, amount_paise, spent_on)
    values (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', pg_temp.category('asha', 'Food'), 12000, '2027-01-02')$$,
  '42501', null, 'a spend cannot be added for someone else'
);
select throws_ok(
  $$insert into public.spends (id, category_id, amount_paise, spent_on)
    values (gen_random_uuid(), pg_temp.category('asha', 'Food'), 0, '2027-01-02')$$,
  '23514', null, 'a spend needs an amount'
);
select throws_ok(
  $$insert into public.spends (id, category_id, amount_paise, note, spent_on)
    values (gen_random_uuid(), pg_temp.category('asha', 'Food'), 100, repeat('x', 81), '2027-01-02')$$,
  '23514', null, 'a note has at most 80 characters'
);
select is_empty(
  $$update public.spends set note = 'mine' where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id$$,
  'Asha cannot change Ravi''s spend'
);
select is_empty(
  $$delete from public.spends where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id$$,
  'Asha cannot delete Ravi''s spend'
);
select throws_ok(
  $$update public.spends set user_id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'a spend cannot be given to someone else'
);

select results_eq(
  $$select note from public.find_spends('50%', null, 50)$$,
  array['50% off shoes'], 'a percent sign is an ordinary character'
);
select results_eq(
  $$select note from public.find_spends('a_b', null, 50)$$,
  array['a_b cables'], 'an underscore is an ordinary character'
);
select results_eq(
  $$select note from public.find_spends('FOOD', null, 50)$$,
  array['Chai'], 'search matches the category name, whatever the capitals'
);
select results_eq(
  $$select note from public.find_spends('', pg_temp.category('asha', 'Travel'), 50)$$,
  array['Auto to the station'], 'a category filter shows only that category'
);
select results_eq(
  $$select note from public.find_spends('', null, 2)$$,
  array['50% off shoes', 'Chai', 'Auto to the station'], 'results are whole days, newest first'
);
select results_eq(
  $$select distinct more from public.find_spends('', null, 2)$$,
  array[true], 'it says when older spends exist'
);
select results_eq(
  $$select count(*), bool_or(more) from public.find_spends('', null, 50)$$,
  $$values (5::bigint, false)$$, 'it says when there is nothing older'
);
select is_empty($$select 1 from public.find_spends('ravi', null, 50)$$, 'search never reaches another person');

select results_eq(
  $$select c.name, t.paise from public.spent_by_category('2027-01-01', '2027-01-31') t
    join public.categories c on c.id = t.category_id order by t.paise desc$$,
  $$values ('Shopping'::text, 50000::bigint), ('Travel', 12000::bigint), ('Food', 6000::bigint)$$,
  'totals cover only the days asked for, and only Asha'
);

select results_eq(
  $$delete from public.spends where id = 'aaaaaaaa-0000-0000-0000-000000000002' returning note$$,
  array['Chai'], 'Asha can delete her own spend'
);

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok('select * from public.categories', '42501', null, 'a signed-out visitor sees no categories');
select throws_ok('select * from public.spends', '42501', null, 'a signed-out visitor sees no spends');
select throws_ok($$select public.find_spends('', null, 50)$$, '42501', null, 'a signed-out visitor cannot search');
select throws_ok(
  $$select public.spent_by_category('2027-01-01', '2027-01-31')$$,
  '42501', null, 'a signed-out visitor cannot read totals'
);

reset role;
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select is(
  (select count(*) from public.spends where user_id = '11111111-1111-1111-1111-111111111111')
    + (select count(*) from public.categories where user_id = '11111111-1111-1111-1111-111111111111'),
  0::bigint, 'deleting an account removes its categories and spends'
);

select * from finish();
rollback;
