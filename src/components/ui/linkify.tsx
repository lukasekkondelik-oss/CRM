import { Fragment } from "react";

const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
const TRAIL = /[.,;:!?)\]}]+$/;

/** Text s klikacími odkazy (jen http/https). Zbytek zůstává prostým textem, takže nehrozí vložení HTML. */
export function Linkify({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const start = m.index ?? 0;
    let url = m[0];
    const trail = url.match(TRAIL)?.[0] ?? "";
    if (trail) url = url.slice(0, -trail.length);
    if (!url) continue;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <a key={start} href={url} target="_blank" rel="noopener noreferrer" className="text-accent-foreground underline underline-offset-2 hover:opacity-80">{url}</a>,
    );
    last = start + url.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}
