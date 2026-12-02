-- Odkaz na stránku klienta (např. v Notionu), kde se vede dodání / předplatné.
alter table public.deals
  add column if not exists notion_url text
  check (notion_url is null or (notion_url ~* '^https?://\S+$' and char_length(notion_url) <= 500));
