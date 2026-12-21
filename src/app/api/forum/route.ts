import { NextRequest, NextResponse } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { moderate } from "@/lib/moderate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATS = ["courses", "clubs", "sports", "college", "schedule", "newtohs"];

/** Server-only client using the service key. Browsers never get this key or direct table access. */
function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

// In-memory rate limit per IP (the IP is never stored anywhere).
const hits = new Map<string, { n: number; t: number }>();
function limited(bucket: string, ip: string, max: number) {
  const k = `${bucket}:${ip}`, now = Date.now(), h = hits.get(k);
  if (!h || now - h.t > 3_600_000) { hits.set(k, { n: 1, t: now }); return false; }
  h.n++; return h.n > max;
}
const ipOf = (req: NextRequest) => (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()) || "anon";
const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const isId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);

export async function GET(req: NextRequest) {
  const sb = db(); if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const post = req.nextUrl.searchParams.get("post");
  if (post) {
    if (!isId(post)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    const [p, r] = await Promise.all([
      sb.from("forum_posts").select("id, category, body, created_at").eq("id", post).eq("status", "published").maybeSingle(),
      sb.from("forum_replies").select("id, body, created_at").eq("post_id", post).eq("status", "published").order("created_at").limit(100),
    ]);
    if (p.error || !p.data) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ post: p.data, replies: r.data ?? [] });
  }
  const { data, error } = await sb.from("forum_posts").select("id, category, body, created_at").eq("status", "published").order("created_at", { ascending: false }).limit(60);
  if (error) return NextResponse.json({ error: "upstream" }, { status: 502 });
  const ids = (data ?? []).map((x) => x.id);
  const counts: Record<string, number> = {};
  if (ids.length) {
    const { data: reps } = await sb.from("forum_replies").select("post_id").in("post_id", ids).eq("status", "published");
    for (const x of reps ?? []) counts[x.post_id] = (counts[x.post_id] ?? 0) + 1;
  }
  return NextResponse.json({ posts: (data ?? []).map((x) => ({ ...x, replies: counts[x.id] ?? 0 })) });
}

export async function POST(req: NextRequest) {
  const sb = db(); if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  const ip = ipOf(req);

  if (b.type === "report") {
    if (limited("report", ip, 20)) return NextResponse.json({ error: "busy" }, { status: 429 });
    const row: Record<string, string> | null = isId(b.postId) ? { post_id: b.postId } : isId(b.replyId) ? { reply_id: b.replyId } : null;
    if (!row) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    const { error } = await sb.from("forum_reports").insert(row);
    return error ? NextResponse.json({ error: "upstream" }, { status: 502 }) : NextResponse.json({ ok: true });
  }

  if (b.type !== "post" && b.type !== "reply") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (limited("write", ip, 8)) return NextResponse.json({ error: "busy", message: "You're posting a lot. Please wait a bit and try again." }, { status: 429 });

  const isPost = b.type === "post";
  const body = clean(b.body, 500);
  if (body.length < (isPost ? 10 : 3)) return NextResponse.json({ error: "short", message: isPost ? "Write a little more so people can help." : "Write a little more." }, { status: 422 });
  if (isPost && !CATS.includes(String(b.category))) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (!isPost && !isId(b.postId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const v = await moderate(body, isPost ? "question" : "reply");
  if (!v.ok) return NextResponse.json({ error: "rejected", message: v.message, support: !!v.support }, { status: 422 });

  const { error } = isPost
    ? await sb.from("forum_posts").insert({ category: b.category, body })
    : await sb.from("forum_replies").insert({ post_id: b.postId, body });
  return error ? NextResponse.json({ error: "upstream", message: "Couldn't save that. Please try again." }, { status: 502 }) : NextResponse.json({ ok: true });
}
