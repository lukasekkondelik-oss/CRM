\set ON_ERROR_STOP on
\pset pager off
select '1) výchozí stav: registrace zavřená' as test; select registration_open() as otevrena;
\set ON_ERROR_STOP off
select '2) cizí e-mail se nezaregistruje (očekávaná chyba)' as test;
insert into auth.users (id,email,raw_user_meta_data) values ('c1c1c1c1-0000-0000-0000-000000000001','cizi@x.cz','{"full_name":"Cizí","workspace_name":"Cizí s.r.o."}');
select count(*) as cizi_uzivatelu, (select count(*) from public.workspaces where name = 'Cizí s.r.o.') as cizi_workspaces from auth.users where email = 'cizi@x.cz';
\set ON_ERROR_STOP on
select '3) e-mail z allowlistu se zaregistruje a použití se zapíše' as test;
insert into public.signup_allowlist (email, note) values ('klient@firma.cz', 'pilot');
insert into auth.users (id,email,raw_user_meta_data) values ('c2c2c2c2-0000-0000-0000-000000000002','Klient@Firma.cz','{"full_name":"Klient","workspace_name":"Klient s.r.o."}');
select (select count(*) from public.workspaces where name = 'Klient s.r.o.') as workspace_vznikl, (select used_at is not null from public.signup_allowlist where email = 'klient@firma.cz') as pouzito;
select '4) pozvánka do existujícího workspace funguje i při zavřené registraci' as test;
set role authenticated; select set_config('request.jwt.claim.sub','c2c2c2c2-0000-0000-0000-000000000002',false);
insert into invitations (email, role) values ('kolega@firma.cz', 'member');
reset role;
insert into auth.users (id,email,raw_user_meta_data) select 'c3c3c3c3-0000-0000-0000-000000000003','kolega@firma.cz', jsonb_build_object('full_name','Kolega','invite_token', token::text) from invitations where email = 'kolega@firma.cz';
select p.role, w.name as workspace from profiles p join workspaces w on w.id = p.workspace_id where p.email = 'kolega@firma.cz';
select '5) onboarding (ensure_workspace) pro nepovolený e-mail je odmítnut' as test;
\set ON_ERROR_STOP off
-- uživatel bez profilu (trigger vypnut jen pro přípravu)
alter table auth.users disable trigger user;
insert into auth.users (id,email,raw_user_meta_data) values ('c4c4c4c4-0000-0000-0000-000000000004','bezprofilu@x.cz','{}');
alter table auth.users enable trigger user;
set role authenticated; select set_config('request.jwt.claim.sub','c4c4c4c4-0000-0000-0000-000000000004',false);
select ensure_workspace('Obejití');
reset role;
\set ON_ERROR_STOP on
select '6) po otevření registrace projde kdokoli' as test;
update public.app_settings set value = 'true'::jsonb where key = 'registration_open';
select registration_open() as otevrena;
insert into auth.users (id,email,raw_user_meta_data) values ('c5c5c5c5-0000-0000-0000-000000000005','kdokoli@x.cz','{"full_name":"Kdokoli","workspace_name":"Otevřená s.r.o."}');
select count(*) as vznikl from public.workspaces where name = 'Otevřená s.r.o.';
update public.app_settings set value = 'false'::jsonb where key = 'registration_open';
select '7) anon vidí jen boolean, tabulky nečte' as test;
set role anon; select registration_open() as anon_vidi;
\set ON_ERROR_STOP off
select * from public.signup_allowlist;
select * from public.app_settings;
reset role;
