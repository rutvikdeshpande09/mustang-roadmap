import { NextRequest, NextResponse } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string, max: number) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > 3_600_000) { hits.set(ip, { n: 1, t: now }); return false; }
  h.n++; return h.n > max;
}
const ipOf = (req: NextRequest) => (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()) || "anon";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const txt = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const isTok = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(s);

export type SharedSnapshot = { label: string; pathway: string; math: string; rows: { g: number; n: string; w: "regular" | "honors" | "ap"; c: number }[] };

/** Keeps only the fields we expect. Names, emails and anything else a browser sends are dropped. */
function sanitize(b: unknown): SharedSnapshot | null {
  const o = b as Record<string, unknown> | null;
  if (!o || !Array.isArray(o.rows) || o.rows.length < 1 || o.rows.length > 80) return null;
  const rows: SharedSnapshot["rows"] = [];
  for (const r of o.rows as Record<string, unknown>[]) {
    const g = Number(r.g), c = Number(r.c);
    if (![9, 10, 11, 12].includes(g) || !(c >= 0 && c <= 20)) return null;
    const w = r.w === "ap" ? "ap" : r.w === "honors" ? "honors" : "regular";
    const n = txt(r.n, 80); if (!n) return null;
    rows.push({ g, n, w, c });
  }
  return { label: txt(o.label, 60) || "4-year plan", pathway: txt(o.pathway, 60), math: txt(o.math, 40), rows };
}

export async function POST(req: NextRequest) {
  const sb = db(); if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (limited(ipOf(req), 15)) return NextResponse.json({ error: "busy" }, { status: 429 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  const snap = sanitize(b.snapshot);
  if (!snap) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const token = randomBytes(18).toString("base64url"), revokeKey = randomBytes(18).toString("base64url");
  const { error } = await sb.from("shared_plans").insert({ token, snapshot: snap, revoke_hash: sha(revokeKey) });
  if (error) return NextResponse.json({ error: "upstream" }, { status: 502 });
  return NextResponse.json({ token, revokeKey });
}

/** Turn a link off. Needs the secret key kept in the creator's browser. */
export async function DELETE(req: NextRequest) {
  const sb = db(); if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (limited(ipOf(req), 60)) return NextResponse.json({ error: "busy" }, { status: 429 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  if (!isTok(b.token) || !isTok(b.revokeKey)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { data, error } = await sb.from("shared_plans").update({ revoked: true }).eq("token", b.token).eq("revoke_hash", sha(b.revokeKey)).select("token");
  if (error) return NextResponse.json({ error: "upstream" }, { status: 502 });
  return NextResponse.json({ ok: (data ?? []).length > 0 });
}
