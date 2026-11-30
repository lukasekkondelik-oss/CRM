import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "./crypto";
import { refreshAccessToken, type GoogleCreds } from "./oauth";
import { syncMailbox, type Contact, type EmailRow, type Mailbox, type Store, type SyncResult } from "./sync";

export interface GoogleEnv { creds: GoogleCreds; tokenKey: string }

/** Konfigurace z prostředí; null = integrace není nastavená (chybí proměnné na Vercelu). */
export function googleEnv(): GoogleEnv | null {
  const clientId = process.env.GOOGLE_CLIENT_ID, clientSecret = process.env.GOOGLE_CLIENT_SECRET, tokenKey = process.env.GOOGLE_TOKEN_KEY;
  if (!clientId || !clientSecret || !tokenKey || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return { creds: { clientId, clientSecret }, tokenKey };
}

export interface ConnectionRow extends Mailbox {
  id: string; access_token_enc: string; refresh_token_enc: string; access_expires_at: string; scopes: string[];
}

export async function loadConnection(db: SupabaseClient, userId: string): Promise<ConnectionRow | null> {
  const { data } = await db.from("google_connections").select("*").eq("user_id", userId).maybeSingle();
  return (data as ConnectionRow | null) ?? null;
}

/** Platný access token (obnoví ho přes refresh token, pokud za chvíli vyprší). Při odvolaném přístupu vyhodí chybu a uloží ji. */
export async function accessTokenFor(db: SupabaseClient, env: GoogleEnv, c: ConnectionRow): Promise<string> {
  if (Date.parse(c.access_expires_at) - Date.now() > 60_000) return decryptSecret(c.access_token_enc, env.tokenKey);
  try {
    const t = await refreshAccessToken(env.creds, decryptSecret(c.refresh_token_enc, env.tokenKey));
    await db.from("google_connections").update({
      access_token_enc: encryptSecret(t.access_token, env.tokenKey),
      access_expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
      ...(t.refresh_token ? { refresh_token_enc: encryptSecret(t.refresh_token, env.tokenKey) } : {}),
    }).eq("id", c.id);
    return t.access_token;
  } catch (e) {
    await db.from("google_connections").update({ sync_error: "Přístup k Google účtu vypršel nebo byl odvolán. Připoj účet znovu." }).eq("id", c.id);
    throw e;
  }
}

/** Úložiště pro synchronizaci nad Supabase (service role, vše omezené na workspace a uživatele připojení). */
export function supabaseStore(db: SupabaseClient, c: ConnectionRow): Store {
  return {
    async contacts() {
      const { data } = await db.from("persons").select("id, email, organization_id, created_at").eq("workspace_id", c.workspace_id).not("email", "is", null).limit(20000);
      return ((data ?? []) as Contact[]).filter((p) => p.email);
    },
    async existing(ids) {
      if (!ids.length) return new Set();
      const { data } = await db.from("emails").select("gmail_message_id").eq("user_id", c.user_id).in("gmail_message_id", ids);
      return new Set(((data ?? []) as { gmail_message_id: string }[]).map((r) => r.gmail_message_id));
    },
    async openDealFor(personId) {
      const open = await db.from("deals").select("id").eq("workspace_id", c.workspace_id).eq("person_id", personId).eq("status", "open").order("created_at", { ascending: false }).limit(1);
      if (open.data?.[0]) return (open.data[0] as { id: string }).id;
      const won = await db.from("deals").select("id").eq("workspace_id", c.workspace_id).eq("person_id", personId).eq("status", "won").in("delivery_status", ["in_progress", "ongoing"]).order("created_at", { ascending: false }).limit(1);
      return (won.data?.[0] as { id: string } | undefined)?.id ?? null;
    },
    async insert(rows: EmailRow[]) {
      for (let i = 0; i < rows.length; i += 100) {
        const { error } = await db.from("emails").upsert(rows.slice(i, i + 100), { onConflict: "user_id,gmail_message_id", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
    },
    async saveState(patch) {
      await db.from("google_connections").update(patch).eq("id", c.id);
    },
  };
}

/** Synchronizuje jednu schránku; chybu uloží k připojení (zobrazí se v Nastavení). */
export async function syncConnection(db: SupabaseClient, env: GoogleEnv, c: ConnectionRow): Promise<SyncResult | { error: string }> {
  try {
    const token = await accessTokenFor(db, env, c);
    return await syncMailbox(c, token, supabaseStore(db, c));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Synchronizace selhala.";
    await db.from("google_connections").update({ sync_error: msg.slice(0, 300) }).eq("id", c.id);
    return { error: msg };
  }
}

export { createAdminClient };
