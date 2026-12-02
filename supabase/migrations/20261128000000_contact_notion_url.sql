-- Odkaz na stránku osoby / firmy (např. v Notionu), kde se o nich vedou podrobné informace.
alter table public.persons
  add column if not exists notion_url text
  check (notion_url is null or (notion_url ~* '^https?://\S+$' and char_length(notion_url) <= 500));
alter table public.organizations
  add column if not exists notion_url text
  check (notion_url is null or (notion_url ~* '^https?://\S+$' and char_length(notion_url) <= 500));
