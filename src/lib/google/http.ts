import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Přihlášený uživatel z cookies (routy pod /api jsou ve veřejných cestách proxy, ověření si děláme sami). */
export async function sessionUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export const jsonError = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });
export const notConfigured = () => jsonError(503, "google_not_configured", "Google integrace není nastavená: chybí GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET nebo GOOGLE_TOKEN_KEY na serveru.");
