-- Google integrace: propojený účet (Gmail + Kalendář/Meet), synchronizované e-maily, vazba aktivity na událost v kalendáři.

-- ---------------------------------------------------------------------------
-- Propojený Google účet (jeden na uživatele). Tokeny jsou ŠIFROVANÉ aplikací a klient je nikdy nevidí:
-- sloupce s tokeny nemají GRANT pro authenticated, čte a zapisuje je jen server (service role).
-- ---------------------------------------------------------------------------
create table public.google_connections (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces (id) on delete cascade,
  user_id           uuid not null unique references public.profiles (id) on delete cascade,
  google_email      text not null,
  scopes            text[] not null default '{}',
  access_token_enc  text not null,
  refresh_token_enc text not null,
  access_expires_at timestamptz not null,
  gmail_history_id  text,
  last_sync_at      timestamptz,
  sync_error        text,
  created_at        timestamptz not null default now()
);
create index google_connections_workspace_idx on public.google_connections (workspace_id);

alter table public.google_connections enable row level security;
create policy google_connections_select on public.google_connections for select to authenticated
  using (user_id = (select auth.uid()) and workspace_id = (select public.current_workspace_id()));
create policy google_connections_delete on public.google_connections for delete to authenticated
  using (user_id = (select auth.uid()) and workspace_id = (select public.current_workspace_id()));

revoke all on public.google_connections from anon, authenticated;
grant select (id, workspace_id, user_id, google_email, scopes, last_sync_at, sync_error, created_at) on public.google_connections to authenticated;
grant delete on public.google_connections to authenticated;

-- ---------------------------------------------------------------------------
-- E-maily napojené na kontakty (ukládají se jen zprávy, kde je v hlavičce některá osoba z CRM)
-- ---------------------------------------------------------------------------
create table public.emails (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces (id) on delete cascade,
  user_id           uuid not null references public.profiles (id) on delete cascade,  -- čí je to schránka
  gmail_message_id  text not null,
  thread_id         text,
  direction         text not null check (direction in ('in', 'out')),
  from_email        text not null,
  from_name         text,
  to_emails         text[] not null default '{}',
  cc_emails         text[] not null default '{}',
  subject           text not null default '',
  snippet           text not null default '',
  body_text         text not null default '',
  sent_at           timestamptz not null,
  person_id         uuid,
  organization_id   uuid,
  deal_id           uuid,
  created_at        timestamptz not null default now(),
  unique (user_id, gmail_message_id),
  foreign key (workspace_id, person_id) references public.persons (workspace_id, id) on delete set null (person_id),
  foreign key (workspace_id, organization_id) references public.organizations (workspace_id, id) on delete set null (organization_id),
  foreign key (workspace_id, deal_id) references public.deals (workspace_id, id) on delete set null (deal_id)
);
create index emails_person_idx on public.emails (workspace_id, person_id, sent_at desc);
create index emails_org_idx    on public.emails (workspace_id, organization_id, sent_at desc);
create index emails_deal_idx   on public.emails (workspace_id, deal_id, sent_at desc);

alter table public.emails enable row level security;
create policy emails_select on public.emails for select to authenticated
  using (workspace_id = (select public.current_workspace_id()));
-- smazat si e-mail z CRM může jen člen, jehož schránka to je (zprávy v Gmailu zůstávají)
create policy emails_delete_own on public.emails for delete to authenticated
  using (workspace_id = (select public.current_workspace_id()) and user_id = (select auth.uid()));

revoke all on public.emails from anon, authenticated;
grant select on public.emails to authenticated;
grant delete on public.emails to authenticated;

-- ---------------------------------------------------------------------------
-- Aktivita ↔ událost v Google kalendáři (online call)
-- ---------------------------------------------------------------------------
alter table public.activities
  add column if not exists google_event_id text,
  add column if not exists meet_url text,
  add column if not exists attendee_email text;
