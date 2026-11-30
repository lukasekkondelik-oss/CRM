\set ON_ERROR_STOP on
\pset pager off
insert into auth.users (id,email,raw_user_meta_data) values
 ('a7a7a7a7-0000-0000-0000-000000000001','ga@x.cz','{"full_name":"GA","workspace_name":"Google A"}'),
 ('b8b8b8b8-0000-0000-0000-000000000002','gb@x.cz','{"full_name":"GB","workspace_name":"Google B"}');
-- server (service role / superuser) založí připojení a e-mail pro A
insert into google_connections (workspace_id, user_id, google_email, scopes, access_token_enc, refresh_token_enc, access_expires_at)
  select workspace_id, id, 'a@nexari.cz', array['gmail.readonly'], 'v1.enc', 'v1.enc', now() + interval '1 hour' from profiles where email = 'ga@x.cz';
insert into persons (workspace_id, first_name, last_name, email) select workspace_id, 'Klient', 'Test', 'klient@firma.cz' from profiles where email = 'ga@x.cz';
insert into emails (workspace_id, user_id, gmail_message_id, direction, from_email, to_emails, subject, sent_at, person_id)
  select p.workspace_id, p.id, 'm1', 'out', 'a@nexari.cz', array['klient@firma.cz'], 'Nabídka', now(), (select id from persons where email = 'klient@firma.cz')
  from profiles p where p.email = 'ga@x.cz';

set role authenticated; select set_config('request.jwt.claim.sub','a7a7a7a7-0000-0000-0000-000000000001',false);
select '1) A vidí své připojení (bez tokenů) a e-mail' as test;
select google_email, scopes from google_connections;
select subject, direction from emails;
\set ON_ERROR_STOP off
select '2) tokeny nejdou přečíst klientem (očekávaná chyba permission denied)' as test;
select access_token_enc from google_connections;
select refresh_token_enc from google_connections;
select '3) klient nemůže zapisovat připojení ani e-maily (očekávané chyby)' as test;
insert into google_connections (workspace_id, user_id, google_email, access_token_enc, refresh_token_enc, access_expires_at) values ((select current_workspace_id()), auth.uid(), 'x@y.cz', 'a', 'b', now());
insert into emails (workspace_id, user_id, gmail_message_id, direction, from_email, sent_at) values ((select current_workspace_id()), auth.uid(), 'fake', 'in', 'x@y.cz', now());
update emails set subject = 'podvrh';
\set ON_ERROR_STOP on
select '4) B nevidí nic z workspace A' as test;
select set_config('request.jwt.claim.sub','b8b8b8b8-0000-0000-0000-000000000002',false);
select (select count(*) from google_connections) as b_vidi_pripojeni, (select count(*) from emails) as b_vidi_emaily;
delete from emails; delete from google_connections;
reset role;
select (select count(*) from emails) as emaily_prezily, (select count(*) from google_connections) as pripojeni_prezilo;
select '5) A smaže svůj e-mail z CRM a odpojí účet' as test;
set role authenticated; select set_config('request.jwt.claim.sub','a7a7a7a7-0000-0000-0000-000000000001',false);
delete from emails; delete from google_connections;
reset role;
select (select count(*) from emails) as emaily_po_smazani, (select count(*) from google_connections) as pripojeni_po_smazani;
set role anon; do $$ begin perform 1 from emails; raise exception 'MELO SELHAT'; exception when insufficient_privilege then raise notice 'OK: anon nemá přístup'; end $$;
reset role;
