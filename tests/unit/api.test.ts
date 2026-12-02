/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from "node:assert/strict";
import { test } from "node:test";
import { generateApiKey, keyDisplayPrefix, looksLikeApiKey, sha256Hex } from "../../src/lib/api/key-utils.ts";
import * as S from "../../src/lib/api/schemas.ts";
import { ENDPOINTS, buildOpenApi } from "../../src/lib/api/openapi.ts";

test("API klíč: formát, unikátnost, rozpoznání, otisk SHA-256", async () => {
  const k = generateApiKey();
  assert.match(k, /^nxd_[A-Za-z0-9_-]{43}$/);
  assert.ok(looksLikeApiKey(k));
  assert.notEqual(k, generateApiKey());
  assert.ok(!looksLikeApiKey("nxd_kratky") && !looksLikeApiKey("Bearer " + k) && !looksLikeApiKey(k + "x"));
  assert.equal(keyDisplayPrefix(k).length, 10);
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal((await sha256Hex(k)).length, 64);
});

test("schémata dealů: validace vstupu", () => {
  assert.equal(S.dealCreate.parse({ title: "  Nový deal ", value: 1000, organization_name: "Alfa" }).title, "Nový deal");
  assert.throws(() => S.dealCreate.parse({ title: "" }));
  assert.throws(() => S.dealCreate.parse({ title: "x", value: -5 }));
  assert.throws(() => S.dealCreate.parse({ title: "x", expected_close_date: "31.12.2026" }));
  assert.throws(() => S.dealUpdate.parse({}), /aspoň jedno pole/);
  assert.throws(() => S.dealMove.parse({}), /stage_id nebo stage_name/);
  assert.ok(S.dealMove.parse({ stage_name: "Lead" }));
  assert.throws(() => S.dealStatus.parse({ status: "lost" }), /lost_reason/);
  assert.ok(S.dealStatus.parse({ status: "lost", lost_reason: "Cena" }));
  assert.ok(S.dealStatus.parse({ status: "won" }));
});

test("schémata: dotazy (coerce, limity, výchozí hodnoty)", () => {
  const q = S.dealListQuery.parse({ limit: "25", status: "all" });
  assert.deepEqual([q.limit, q.offset, q.status, q.sort, q.dir], [25, 0, "all", "created_at", "desc"]);
  assert.throws(() => S.dealListQuery.parse({ limit: "500" }));
  assert.throws(() => S.dealListQuery.parse({ owner_id: "nejaky" }));
  assert.equal(S.dealListQuery.parse({ owner_id: "me" }).owner_id, "me");
  assert.equal(S.activityListQuery.parse({ done: "true" }).done, true);
  assert.equal(S.activityListQuery.parse({ done: "false" }).done, false);
  assert.throws(() => S.activityListQuery.parse({ done: "ano" }));
});

test("schémata: osoby, firmy, aktivity, poznámky", () => {
  assert.throws(() => S.personCreate.parse({ email: "a@b.cz" }), /jméno/);
  assert.ok(S.personCreate.parse({ last_name: "Novák", email: "" }));
  assert.throws(() => S.personCreate.parse({ last_name: "Novák", email: "neni-email" }));
  assert.equal(S.orgCreate.parse({ name: "Alfa", ico: "123 456 78" }).ico, "12345678");
  assert.throws(() => S.orgCreate.parse({ name: "Alfa", ico: "123" }));
  assert.ok(S.orgCreate.parse({ name: "Alfa", ico: "" }));
  assert.throws(() => S.activityCreate.parse({ subject: "x", type: "oběd" }));
  assert.ok(S.activityCreate.parse({ subject: "Zavolat", type: "call", due_date: "2026-11-20", due_time: "09:30" }));
  assert.throws(() => S.noteCreate.parse({ content: "x" }), /právě jedno/);
  assert.throws(() => S.noteCreate.parse({ content: "x", deal_id: "60000000-0000-4000-8000-000000000001", person_id: "60000000-0000-4000-8000-000000000002" }));
  assert.ok(S.noteCreate.parse({ content: "x", deal_id: "60000000-0000-4000-8000-000000000001" }));
  assert.ok(S.activityComplete.parse({ next: { subject: "Další krok", due_date: "2026-12-01" } }));
});

test("OpenAPI: kompletní dokument se schématy těl a parametry dotazů", () => {
  const doc = buildOpenApi("https://crm.example") as { openapi: string; servers: { url: string }[]; paths: Record<string, Record<string, any>> };
  assert.equal(doc.openapi, "3.1.0");
  assert.equal(doc.servers[0].url, "https://crm.example/api/v1");
  assert.equal(ENDPOINTS.length, 32);
  const create = doc.paths["/deals"].post.requestBody.content["application/json"].schema;
  assert.ok(create.required.includes("title") && create.properties.value);
  const params = doc.paths["/deals"].get.parameters.map((p: { name: string }) => p.name);
  for (const n of ["status", "q", "limit", "offset", "stage_id"]) assert.ok(params.includes(n), n);
  assert.ok(doc.paths["/deals/{id}"].get.parameters.some((p: { name: string; in: string }) => p.name === "id" && p.in === "path"));
  assert.equal(doc.paths["/deals"].post.responses["201"].description.startsWith("Úspěch"), true);
  // každá operace má oprávnění v popisu a bearer zabezpečení
  for (const ops of Object.values(doc.paths)) for (const op of Object.values(ops)) assert.ok(op.security && /read|write/.test(op.description));
});

import { appHref, hostAction, marketingHostsFor, marketingOrigin } from "../../src/lib/host.ts";
test("rozdělení domén: úvodní stránka na hlavní doméně, aplikace na app.", () => {
  const APP = "https://app.nexdeals.online";
  assert.deepEqual(marketingHostsFor(APP), ["nexdeals.online", "www.nexdeals.online"]);
  assert.deepEqual(marketingHostsFor("https://crm.vercel.app"), []);
  assert.deepEqual(marketingHostsFor(undefined), []);
  assert.equal(marketingOrigin(APP), "https://nexdeals.online");
  // bez nastavené domény aplikace: úvodní stránka jen nepřihlášeným na hlavní doméně, nic se nepřesměrovává (žádné zamknutí aplikace)
  assert.deepEqual(hostAction("nexdeals.online", "/dashboard", "", undefined), { type: "next" });
  assert.deepEqual(hostAction("nexdeals.online", "/", "", undefined), { type: "rewrite", to: "/uvod" });
  assert.deepEqual(hostAction("www.nexdeals.online", "/", "", undefined), { type: "rewrite", to: "/uvod" });
  assert.deepEqual(hostAction("nexdeals.online", "/", "", undefined, true), { type: "next" }, "přihlášený jde do aplikace");
  assert.deepEqual(hostAction("nexdeals.online", "/login", "", undefined), { type: "next" });
  assert.deepEqual(hostAction("localhost:3000", "/", "", undefined), { type: "next" });
  assert.deepEqual(hostAction("crm-eta.vercel.app", "/", "", undefined), { type: "next" });
  assert.deepEqual(hostAction("nexdeals.online", "/", "", "https://crm.vercel.app"), { type: "rewrite", to: "/uvod" });
  // hlavní doména
  assert.deepEqual(hostAction("nexdeals.online", "/", "", APP), { type: "rewrite", to: "/uvod" });
  assert.deepEqual(hostAction("WWW.nexdeals.online", "/", "", APP), { type: "rewrite", to: "/uvod" });
  assert.deepEqual(hostAction("nexdeals.online", "/podminky", "", APP), { type: "next" });
  assert.deepEqual(hostAction("nexdeals.online", "/dashboard", "?a=1", APP), { type: "redirect", to: "https://app.nexdeals.online/dashboard?a=1" });
  assert.deepEqual(hostAction("nexdeals.online", "/login", "?next=%2Fpipeline", APP), { type: "redirect", to: "https://app.nexdeals.online/login?next=%2Fpipeline" });
  // konektory a potvrzovací odkazy zůstávají na obou doménách
  for (const p of ["/api/mcp", "/api/v1/deals", "/.well-known/oauth-protected-resource", "/oauth/token", "/auth/callback"]) assert.deepEqual(hostAction("nexdeals.online", p, "", APP), { type: "next" }, p);
  // aplikace a cizí domény (preview, localhost) se nemění
  assert.deepEqual(hostAction("app.nexdeals.online", "/", "", APP), { type: "next" });
  assert.deepEqual(hostAction("crm-eta.vercel.app", "/dashboard", "", APP), { type: "next" });
  assert.deepEqual(hostAction("localhost:3000", "/", "", APP), { type: "next" });
  assert.equal(appHref("/registrace", APP), "https://app.nexdeals.online/registrace");
  assert.equal(appHref("/login", ""), "/login");
  assert.equal(appHref("/login", undefined), "/login");
});

import { normalizeUrl, urlHost } from "../../src/lib/deals/notion.ts";
test("odkaz na stránku klienta: doplnění https, odmítnutí nebezpečných a neplatných", () => {
  assert.equal(normalizeUrl("https://www.notion.so/Klient-abc123"), "https://www.notion.so/Klient-abc123");
  assert.equal(normalizeUrl("  notion.so/klient  "), "https://notion.so/klient");
  assert.equal(normalizeUrl("http://example.com/a?b=1#c"), "http://example.com/a?b=1#c");
  assert.equal(normalizeUrl(""), null);
  assert.equal(normalizeUrl("   "), null);
  assert.equal(normalizeUrl("javascript:alert(1)"), null);
  assert.equal(normalizeUrl("ftp://x.cz/soubor"), null);
  assert.equal(normalizeUrl("jedno slovo"), null);
  assert.equal(normalizeUrl("localhost"), null);
  assert.equal(normalizeUrl("https://x.cz/" + "a".repeat(600)), null);
  assert.equal(urlHost("https://www.notion.so/x"), "notion.so");
  assert.equal(urlHost("neplatné"), "neplatné");
});
