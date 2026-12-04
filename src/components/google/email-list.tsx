"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ExternalLink, Mail, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/format";
import type { CrmEmail } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Linkify } from "@/components/ui/linkify";

/** E-maily s kontaktem (odeslané i přijaté) synchronizované z Gmailu; rozbalí se do celého textu. */
export function EmailList({ emails: initial, userId, title = "E-maily" }: { emails: CrmEmail[]; userId: string; title?: string }) {
  const router = useRouter();
  const [emails, setEmails] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const shown = all ? emails : emails.slice(0, 5);

  async function remove(e: CrmEmail) {
    const { error } = await createClient().from("emails").delete().eq("id", e.id);
    if (error) return void toast.error("E-mail se nepodařilo odebrat z CRM.");
    setEmails((l) => l.filter((x) => x.id !== e.id));
    toast.success("E-mail odebrán z CRM (v Gmailu zůstává)");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2"><Mail className="size-4" /> {title} <Badge variant="muted">{emails.length}</Badge></CardTitle></CardHeader>
      <CardContent>
        {emails.length === 0 ? (
          <p className="text-sm text-muted-foreground">Zatím žádné e-maily. Po připojení Google účtu (Nastavení → Google) se tu objeví komunikace s tímto kontaktem.</p>
        ) : (
          <>
            <ul className="divide-y">
              {shown.map((e) => {
                const isOpen = open === e.id;
                const Icon = e.direction === "out" ? ArrowUpRight : ArrowDownLeft;
                return (
                  <li key={e.id} className="py-2.5">
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)} className="flex w-full items-start gap-3 text-left">
                      <Icon className={cn("mt-0.5 size-4 shrink-0", e.direction === "out" ? "text-accent-foreground" : "text-success")} aria-label={e.direction === "out" ? "Odeslaný" : "Přijatý"} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{e.subject || "(bez předmětu)"}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {e.direction === "out" ? `Komu: ${e.to_emails.join(", ")}` : `Od: ${e.from_name ? `${e.from_name} ` : ""}<${e.from_email}>`}
                        </span>
                        {!isOpen && e.snippet && <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{e.snippet}</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"><time>{formatDateTime(e.sent_at)}</time><ChevronDown className={cn("size-3.5 transition-transform", isOpen && "rotate-180")} /></span>
                    </button>
                    {isOpen && (
                      <div className="mt-2 rounded-lg border bg-surface-1 p-3">
                        <p className="mb-2 text-xs text-muted-foreground">
                          <span>Od: {e.from_name ? `${e.from_name} ` : ""}&lt;{e.from_email}&gt;</span>
                          {e.to_emails.length > 0 && <span> · Komu: {e.to_emails.join(", ")}</span>}
                          {e.cc_emails.length > 0 && <span> · Kopie: {e.cc_emails.join(", ")}</span>}
                        </p>
                        <p className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words text-sm"><Linkify text={e.body_text || e.snippet || "(prázdná zpráva)"} /></p>
                        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                          {e.thread_id && <a href={`https://mail.google.com/mail/u/0/#all/${e.thread_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-foreground hover:underline"><ExternalLink className="size-3" /> Otevřít v Gmailu</a>}
                          {e.user_id === userId && <button type="button" onClick={() => remove(e)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-danger"><Trash2 className="size-3" /> Odebrat z CRM</button>}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {emails.length > 5 && <button type="button" onClick={() => setAll((s) => !s)} className="mt-2 text-sm text-accent-foreground hover:underline">{all ? "Zobrazit méně" : `Zobrazit vše (${emails.length})`}</button>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
