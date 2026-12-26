import "server-only";

/**
 * Načte všechny řádky po stránkách. Supabase (PostgREST) vrací nejvýš 1000 řádků na dotaz, i když je `.limit()` větší,
 * takže delší seznamy by se tiše ořízly. Dotaz musí mít stabilní řazení (např. `.order("id")` jako poslední), jinak se
 * řádky mezi stránkami mohou opakovat nebo chybět.
 */
export async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>,
  max = 50_000,
): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}
