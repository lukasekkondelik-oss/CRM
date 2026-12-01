import { NextResponse, type NextRequest } from "next/server";
import { hostAction } from "@/lib/host";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // nexdeals.online = úvodní stránka, app.nexdeals.online = aplikace (jen když je nastavené NEXT_PUBLIC_APP_URL)
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  const a = hostAction(host, request.nextUrl.pathname, request.nextUrl.search, process.env.NEXT_PUBLIC_APP_URL, hasSession);
  if (a.type === "rewrite") return NextResponse.rewrite(new URL(a.to, request.url));
  if (a.type === "redirect") return NextResponse.redirect(a.to, 307);
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
