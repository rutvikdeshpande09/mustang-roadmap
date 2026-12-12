"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Flag, MessageSquare, Trash2 } from "lucide-react";
import { getSupabase, accountsConfigured, unsafeText } from "@/lib/supabase";
import type { Me } from "@/lib/useAccount";

const CATS = [
  { id: "advice", label: "Advice" }, { id: "courses", label: "Courses" }, { id: "clubs", label: "Clubs" }, { id: "sports", label: "Sports" }, { id: "general", label: "General" },
] as const;
const YEARS = [2027, 2028, 2029, 2030, 2031];

interface Post { id: string; author_id: string; class_year: number; category: string; title: string; body: string; plan_summary: string | null; created_at: string; profiles: { handle: string } | null; replies: { count: number }[] }
interface Reply { id: string; author_id: string; body: string; created_at: string; profiles: { handle: string } | null }

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};
const friendly = (m: string) => (/slow down/i.test(m) ? "Slow down: you can post up to 5 times every 10 minutes." : /check constraint|safe_text|violates/i.test(m) ? "That can't be posted. Take out any emails, links or phone numbers and check the length." : "That didn't work. Please try again.");

export default function Community({ me, ready, openAccount, planSummary }: { me: Me | null; ready: boolean; openAccount: () => void; planSummary: () => string }) {
  const [year, setYear] = useState<number>(me?.classYear ?? 2029);
  const [cat, setCat] = useState<string>("all");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [open, setOpen] = useState<Post | null>(null);
  const [composing, setComposing] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => { if (me) setYear(me.classYear); }, [me]);

  const loadPosts = useCallback(async () => {
    const sb = getSupabase(); if (!sb || !me) return;
    let q = sb.from("posts").select("id, author_id, class_year, category, title, body, plan_summary, created_at, profiles(handle), replies(count)").eq("class_year", year).order("created_at", { ascending: false }).limit(50);
    if (cat !== "all") q = q.eq("category", cat);
    const { data, error } = await q;
    if (error) setErr("Couldn't load posts. Try again in a moment."); else { setErr(""); setPosts(data as unknown as Post[]); }
  }, [me, year, cat]);
  useEffect(() => { setPosts(null); loadPosts(); }, [loadPosts]);

  if (!accountsConfigured)
    return <Shell><Notice title="The forum isn't connected yet.">Accounts and the community forum switch on once this site is connected to its account service. Everything else works without it.</Notice></Shell>;
  if (!ready) return <Shell><p className="mt-8 text-slate2">Loading…</p></Shell>;
  if (!me)
    return <Shell><Notice title="Sign in to join the conversation.">Swap advice with students in your class year: courses, clubs, sports and plans. You&rsquo;ll need an account (13+).
      <div className="mt-4"><button className="btn-navy" onClick={openAccount}>Sign in or create an account</button></div></Notice></Shell>;

  if (open) return <Shell><Thread me={me} post={open} onBack={() => { setOpen(null); loadPosts(); }} onGone={() => { setOpen(null); loadPosts(); }} /></Shell>;

  return (
    <Shell>
      <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Class year room">
        {YEARS.map((y) => <button key={y} className="chip" aria-pressed={year === y} onClick={() => setYear(y)}>Class of {y}{y === me.classYear ? " · yours" : ""}</button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Category">
        <button className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>All</button>
        {CATS.map((c) => <button key={c.id} className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}
        <span className="flex-1" />
        {year === me.classYear
          ? <button className="btn-navy !py-2 text-[13px]" onClick={() => setComposing((v) => !v)}>{composing ? "Cancel" : "New post"}</button>
          : <span className="text-[12.5px] text-slate2">You can reply here; start posts in your own class room.</span>}
      </div>

      {composing && <Compose me={me} planSummary={planSummary} onDone={() => { setComposing(false); loadPosts(); }} />}
      {err && <p role="alert" className="mt-6 text-[14px] text-warn">{err}</p>}

      <ul className="mt-6 divide-y divide-line border-y border-line">
        {posts?.map((p) => (
          <li key={p.id}>
            <button onClick={() => setOpen(p)} className="block w-full py-4 text-left hover:bg-card">
              <div className="flex items-center gap-3"><span className="eyebrow">{p.category}</span><span className="font-mono text-[11px] text-slate2">{p.profiles?.handle ?? "student"} · {ago(p.created_at)}</span></div>
              <h3 className="display mt-1 text-[24px] leading-tight text-navy">{p.title}</h3>
              <p className="mt-1 line-clamp-2 text-[14px] text-slate2">{p.body}</p>
              <span className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-slate2"><MessageSquare size={12} /> {p.replies?.[0]?.count ?? 0}</span>
            </button>
          </li>
        ))}
        {posts && posts.length === 0 && <li className="py-10 text-center text-[14px] text-slate2">Nothing here yet. Be the first to post.</li>}
        {!posts && !err && <li className="py-10 text-center text-[14px] text-slate2">Loading…</li>}
      </ul>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow">Community</p>
      <h1 className="display mt-3 text-[48px] leading-[0.98] text-navy md:text-[84px]">Ask. Answer. <span className="italic text-gold">Compare notes.</span></h1>
      <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-slate2">Class-year rooms for sharing advice on courses, clubs and sports. Be kind, use a nickname, and never share contact details. Posts here are visible to every signed-in student and are not monitored by MHHS.</p>
      {children}
    </div>
  );
}
function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mt-8 max-w-[60ch] rounded-[12px] border border-line bg-card p-6"><h2 className="display text-[28px] text-navy">{title}</h2><div className="mt-2 text-[14.5px] leading-relaxed text-slate2">{children}</div></div>;
}

function Compose({ me, planSummary, onDone }: { me: Me; planSummary: () => string; onDone: () => void }) {
  const [category, setCategory] = useState("advice"); const [title, setTitle] = useState(""); const [body, setBody] = useState("");
  const [attach, setAttach] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const field = "w-full rounded-[8px] border border-line bg-white px-3 py-2.5 text-[14px] outline-none focus:border-navy";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (unsafeText(title) || unsafeText(body)) return setErr("Please take out emails, links and phone numbers. Keep contact details private.");
    const sb = getSupabase(); if (!sb) return; setBusy(true);
    const { error } = await sb.from("posts").insert({ author_id: me.id, class_year: me.classYear, category, title: title.trim(), body: body.trim(), plan_summary: attach ? planSummary().slice(0, 1800) : null });
    setBusy(false);
    if (error) setErr(friendly(error.message)); else onDone();
  };
  return (
    <form onSubmit={submit} className="mt-6 space-y-3 rounded-[12px] border border-line bg-card p-5">
      <div className="flex flex-wrap gap-3">
        <select aria-label="Category" className={`${field} !w-auto`} value={category} onChange={(e) => setCategory(e.target.value)}>{CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        <input aria-label="Title" className={`${field} min-w-[200px] flex-1`} required minLength={3} maxLength={120} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <textarea aria-label="Post" className={`${field} min-h-[110px]`} required maxLength={2000} placeholder="What do you want to ask or share?" value={body} onChange={(e) => setBody(e.target.value)} />
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} /> Attach a summary of my plan (courses only, no personal details)</label>
      {err && <p role="alert" className="text-[13px] text-warn">{err}</p>}
      <button className="btn-navy" disabled={busy}>{busy ? "Posting…" : "Post"}</button>
    </form>
  );
}

function Thread({ me, post, onBack, onGone }: { me: Me; post: Post; onBack: () => void; onGone: () => void }) {
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [text, setText] = useState(""); const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const sb = getSupabase(); if (!sb) return;
    const { data } = await sb.from("replies").select("id, author_id, body, created_at, profiles(handle)").eq("post_id", post.id).order("created_at");
    setReplies((data ?? []) as unknown as Reply[]);
  }, [post.id]);
  useEffect(() => { load(); }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (unsafeText(text)) return setErr("Please take out emails, links and phone numbers.");
    const { error } = await getSupabase()!.from("replies").insert({ post_id: post.id, author_id: me.id, body: text.trim() });
    if (error) setErr(friendly(error.message)); else { setText(""); load(); }
  };
  const report = async (kind: "post" | "reply", id: string) => {
    if (!window.confirm("Report this to be reviewed? Three reports hide it automatically.")) return;
    const { error } = await getSupabase()!.from("reports").insert({ reporter_id: me.id, [kind === "post" ? "post_id" : "reply_id"]: id });
    setNote(error && /duplicate|unique/i.test(error.message) ? "You already reported that." : error ? "Couldn't send the report." : "Thanks, it's been reported.");
  };
  const del = async (kind: "post" | "reply", id: string) => {
    if (!window.confirm("Delete this?")) return;
    await getSupabase()!.from(kind === "post" ? "posts" : "replies").delete().eq("id", id);
    if (kind === "post") onGone(); else load();
  };

  return (
    <div className="mt-8">
      <button onClick={onBack} className="btn-ghost mb-6 !px-3 !py-1.5 text-[13px]"><ArrowLeft size={14} /> All posts</button>
      <article className="rounded-[12px] border border-line bg-card p-6">
        <div className="flex items-center gap-3"><span className="eyebrow">{post.category} · Class of {post.class_year}</span><span className="font-mono text-[11px] text-slate2">{post.profiles?.handle ?? "student"} · {ago(post.created_at)}</span></div>
        <h2 className="display mt-2 text-[34px] leading-tight text-navy">{post.title}</h2>
        <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">{post.body}</p>
        {post.plan_summary && <pre className="mt-4 whitespace-pre-wrap rounded-[8px] border border-line bg-white p-3 font-mono text-[12px] leading-relaxed">{post.plan_summary}</pre>}
        <div className="mt-4 flex gap-4 text-[12.5px] text-slate2">
          {post.author_id === me.id ? <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => del("post", post.id)}><Trash2 size={12} /> Delete</button>
            : <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => report("post", post.id)}><Flag size={12} /> Report</button>}
        </div>
      </article>
      {note && <p role="status" className="mt-3 text-[13px] text-navy">{note}</p>}

      <ul className="mt-6 space-y-3">
        {replies?.map((r) => (
          <li key={r.id} className="rounded-[10px] border border-line p-4">
            <p className="font-mono text-[11px] text-slate2">{r.profiles?.handle ?? "student"} · {ago(r.created_at)}</p>
            <p className="mt-1 whitespace-pre-wrap text-[14.5px] leading-relaxed">{r.body}</p>
            <div className="mt-2 text-[12.5px] text-slate2">
              {r.author_id === me.id ? <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => del("reply", r.id)}><Trash2 size={12} /> Delete</button>
                : <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => report("reply", r.id)}><Flag size={12} /> Report</button>}
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={send} className="mt-5 space-y-2">
        <textarea aria-label="Your reply" required maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" className="min-h-[90px] w-full rounded-[8px] border border-line bg-white px-3 py-2.5 text-[14px] outline-none focus:border-navy" />
        {err && <p role="alert" className="text-[13px] text-warn">{err}</p>}
        <button className="btn-navy">Reply</button>
      </form>
    </div>
  );
}
