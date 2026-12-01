-- Uzavřená registrace (early access): nový účet (vlastní workspace) vznikne jen když
--   a) je registrace otevřená (app_settings.registration_open = true), nebo
--   b) je e-mail v signup_allowlist, nebo
--   c) jde o pozvánku do existujícího workspace (invite_token) – ta funguje vždy.
-- Kontrola je v databázi, takže ji nejde obejít přímým voláním Supabase Auth s veřejným klíčem.

create table public.app_settings (
  key    text primary key,
  value  jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings (key, value) values ('registration_open', 'false'::jsonb);

create table public.signup_allowlist (
  email       text primary key check (email = lower(btrim(email)) and position('@' in email) > 1),
  note        text,
  created_at  timestamptz not null default now(),
  used_at     timestamptz
);
alter table public.signup_allowlist enable row level security;
revoke all on public.signup_allowlist from anon, authenticated;

-- jen boolean (veřejné): úvodní stránka a registrace podle něj ukážou, jestli je registrace otevřená
create function public.registration_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select value = 'true'::jsonb from public.app_settings where key = 'registration_open'), false);
$$;
revoke all on function public.registration_open() from public;
grant execute on function public.registration_open() to anon, authenticated;

-- interní: smí se pod tímto e-mailem vytvořit nový účet?
create function public.can_create_account(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.registration_open()
      or exists (select 1 from public.signup_allowlist a where a.email = lower(btrim(coalesce(p_email, ''))));
$$;
revoke all on function public.can_create_account(text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tok uuid;
  inv public.invitations%rowtype;
begin
  begin
    tok := nullif(new.raw_user_meta_data ->> 'invite_token', '')::uuid;
  exception when others then
    tok := null;
  end;

  if tok is not null then
    select * into inv from public.invitations
    where token = tok and accepted_at is null and expires_at > now() and lower(email) = lower(new.email)
    for update;
    if not found then
      raise exception 'Pozvánka je neplatná, vypršela nebo patří jinému e-mailu' using errcode = 'P0001';
    end if;
    insert into public.profiles (id, workspace_id, full_name, email, role)
    values (
      new.id, inv.workspace_id,
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
      new.email, inv.role
    );
    update public.invitations set accepted_at = now() where id = inv.id;
    return new;
  end if;

  if not public.can_create_account(new.email) then
    raise exception 'Registrace je zatím jen na pozvánku' using errcode = 'P0001';
  end if;

  perform public.bootstrap_workspace(
    new.id, new.email, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'workspace_name'
  );
  update public.signup_allowlist set used_at = now() where email = lower(btrim(coalesce(new.email, ''))) and used_at is null;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- stejná brána pro doplnění workspace přihlášenému uživateli bez profilu (onboarding)
create or replace function public.ensure_workspace(p_workspace_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid     uuid := auth.uid();
  u       auth.users%rowtype;
  ws_id   uuid;
begin
  if uid is null then
    raise exception 'Nepřihlášený uživatel' using errcode = '28000';
  end if;

  select workspace_id into ws_id from public.profiles where id = uid;
  if ws_id is not null then
    return ws_id;
  end if;

  select * into u from auth.users where id = uid;
  if not public.can_create_account(u.email) then
    raise exception 'Registrace je zatím jen na pozvánku' using errcode = 'P0001';
  end if;
  return public.bootstrap_workspace(
    uid, u.email, u.raw_user_meta_data ->> 'full_name', p_workspace_name
  );
end;
$$;
revoke all on function public.ensure_workspace(text) from public, anon;
grant execute on function public.ensure_workspace(text) to authenticated;

-- majitel může zakládat nový účet pod svým e-mailem
insert into public.signup_allowlist (email, note) values ('lukaskondelik@nexari.cz', 'vlastník') on conflict do nothing;
