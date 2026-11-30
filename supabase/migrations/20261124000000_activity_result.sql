-- Výsledek dokončené aktivity (hovor / schůzka): co se řeklo, jak to dopadlo.
alter table public.activities add column if not exists result text;
