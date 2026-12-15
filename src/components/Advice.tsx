"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Flag, MessageCircle, ShieldCheck } from "lucide-react";

const CATS = [
  { id: "courses", label: "Classes", icon: "📚" }, { id: "clubs", label: "Clubs", icon: "🎯" }, { id: "sports", label: "Sports", icon: "⚽" },
  { id: "college", label: "College prep", icon: "🎓" }, { id: "schedule", label: "My schedule", icon: "🗓️" }, { id: "newtohs", label: "New to high school", icon: "🌱" },
] as const;
const icon = (id: string) => CATS.find((c) => c.id === id)?.icon ?? "💬";
const label = (id: string) => CATS.find((c) => c.id === id)?.label ?? "";

interface Post { id: string; category: string; body: string; created_at: string; replies?: number }
interface Reply { id: string; body: string; created_at: string }
type Fail = { message: string; support?: boolean };

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`;
};
async function send(payload: object): Promise<{ ok: true } | ({ ok: false } & Fail)> {
  try {
    const r = await fetch("/api/forum", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return { ok: true };
    return { ok: false, message: d.message || (r.status === 429 ? "Please wait a bit and try again." : "Something went wrong. Please try again."), support: d.support };
  } catch { return { ok: false, message: "No connection. Please try again." }; }
}

export default function Advice() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const [cat, setCat] = useState<string>("all");
  const [open, setOpen] = useState<Post | null>(null);
  const [asking, setAsking] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/forum", { cache: "no-store" });
      if (r.status === 503) return setState("off");
      if (!r.ok) return setState("err");
      setPosts((await r.json()).posts); setState("ok");
    } catch { setState("err"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = posts?.filter((p) => cat === "all" || p.category === cat);

  return (
    <div>
      <p className="eyebrow">Advice board</p>
      <h1 className="display mt-3 text-[48px] leading-[0.98] text-navy md:text-[84px]">Ask. Answer. <span className="italic text-gold">Stay anonymous.</span></h1>
      <div className="mt-5 flex max-w-[720px] items-start gap-3 rounded-[14px] bg-[#E3F1FC] p-4 text-[15px] leading-snug text-navy">
        <ShieldCheck className="mt-0.5 shrink-0" size={20} aria-hidden />
        <p><b>100% anonymous.</b> No names, no accounts. Every post and reply is checked by AI before it shows up, and anything rude, explicit or off-topic is blocked. Advice questions only, and please don&rsquo;t name people. This board is made by students and isn&rsquo;t run by the school.</p>
      </div>

      {state === "off" && <Notice title="The advice board isn't switched on yet.">It will appear here as soon as it is connected. Everything else on the site works.</Notice>}
      {state === "err" && <Notice title="Couldn't load the board.">Check your connection and <button className="underline" onClick={load}>try again</button>.</Notice>}

      {state === "ok" && !open && (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Topic">
            <button className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>All</button>
            {CATS.map((c) => <button key={c.id} className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}><span aria-hidden className="mr-1.5">{c.icon}</span>{c.label}</button>)}
            <span className="flex-1" />
            <button className="btn-navy !py-2.5 text-[14px]" onClick={() => setAsking((v) => !v)}>{asking ? "Cancel" : "Ask a question"}</button>
          </div>
          {asking && <Ask onDone={() => { setAsking(false); load(); }} />}
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {shown?.map((p) => (
              <li key={p.id}>
                <button onClick={() => setOpen(p)} className="block h-full w-full rounded-[14px] border border-line bg-card p-5 text-left transition-colors hover:border-ink">
                  <span className="text-[13px] font-medium text-slate2"><span aria-hidden className="mr-1">{icon(p.category)}</span>{label(p.category)} · {ago(p.created_at)}</span>
                  <p className="mt-2 text-[17px] font-semibold leading-snug text-navy">{p.body}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-slate2"><MessageCircle size={14} /> {p.replies ?? 0} {p.replies === 1 ? "reply" : "replies"}</span>
                </button>
              </li>
            ))}
          </ul>
          {shown && shown.length === 0 && <p className="mt-10 text-center text-slate2">No questions here yet. Be the first to ask.</p>}
          {!posts && <p className="mt-10 text-center text-slate2">Loading…</p>}
        </>
      )}

      {state === "ok" && open && <Thread post={open} onBack={() => { setOpen(null); load(); }} />}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mt-8 max-w-[60ch] rounded-[12px] border border-line bg-card p-6"><h2 className="display text-[28px] text-navy">{title}</h2><p className="mt-2 text-[14.5px] text-slate2">{children}</p></div>;
}

function Problem({ f }: { f: Fail }) {
  return <p role="alert" className={`mt-3 rounded-[10px] px-4 py-3 text-[14px] leading-snug ${f.support ? "bg-[#E3F1FC] text-navy" : "bg-[#F7E5DF] text-warn"}`}>{f.message}</p>;
}

function Ask({ onDone }: { onDone: () => void }) {
  const [category, setCategory] = useState<string>("courses"); const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false); const [fail, setFail] = useState<Fail | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setFail(null); setBusy(true);
    const r = await send({ type: "post", category, body });
    setBusy(false);
    if (r.ok) onDone(); else setFail(r);
  };
  return (
    <form onSubmit={submit} className="mt-6 rounded-[14px] border border-line bg-card p-5">
      <p className="text-[15px] font-semibold text-navy">What do you want advice on?</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Topic">
        {CATS.map((c) => <button type="button" key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}><span aria-hidden className="mr-1.5">{c.icon}</span>{c.label}</button>)}
      </div>
      <textarea aria-label="Your question" required minLength={10} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} rows={4}
        placeholder="e.g. Is AP Chemistry too much in 10th grade if I'm also on a sports team?" className="mt-4 w-full rounded-[10px] border border-line bg-white p-3 text-[15px] outline-none focus:border-navy" />
      <div className="mt-1 flex justify-between font-mono text-[11px] text-slate2"><span>No names, contact info or links.</span><span>{body.length}/500</span></div>
      {fail && <Problem f={fail} />}
      <button className="btn-navy mt-4" disabled={busy}>{busy ? "Checking…" : "Post anonymously"}</button>
    </form>
  );
}

function Thread({ post, onBack }: { post: Post; onBack: () => void }) {
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [fail, setFail] = useState<Fail | null>(null); const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const r = await fetch(`/api/forum?post=${post.id}`, { cache: "no-store" }).catch(() => null);
    setReplies(r && r.ok ? (await r.json()).replies : []);
  }, [post.id]);
  useEffect(() => { load(); }, [load]);

  const reply = async (e: React.FormEvent) => {
    e.preventDefault(); setFail(null); setBusy(true);
    const r = await send({ type: "reply", postId: post.id, body: text });
    setBusy(false);
    if (r.ok) { setText(""); load(); } else setFail(r);
  };
  const report = async (kind: "postId" | "replyId", id: string) => {
    if (!window.confirm("Report this as inappropriate? Three reports hide it.")) return;
    const key = `mr:reported:${id}`;
    if (localStorage.getItem(key)) return setNote("You already reported that.");
    const r = await send({ type: "report", [kind]: id });
    if (r.ok) localStorage.setItem(key, "1");
    setNote(r.ok ? "Thanks. It's been reported." : "Couldn't send the report. Try again later.");
  };

  return (
    <div className="mt-8">
      <button onClick={onBack} className="btn-ghost mb-6 !px-3 !py-1.5 text-[13px]"><ArrowLeft size={14} /> All questions</button>
      <article className="rounded-[14px] border border-line bg-card p-6">
        <span className="text-[13px] font-medium text-slate2"><span aria-hidden className="mr-1">{icon(post.category)}</span>{label(post.category)} · {ago(post.created_at)}</span>
        <p className="mt-2 text-[22px] font-semibold leading-snug text-navy">{post.body}</p>
        <button className="mt-4 inline-flex items-center gap-1 text-[12.5px] text-slate2 hover:text-ink" onClick={() => report("postId", post.id)}><Flag size={12} /> Report</button>
      </article>
      {note && <p role="status" className="mt-3 text-[13px] text-navy">{note}</p>}

      <h2 className="display mt-8 text-[28px] text-navy">{replies?.length ?? 0} {replies?.length === 1 ? "reply" : "replies"}</h2>
      <ul className="mt-3 space-y-3">
        {replies?.map((r, i) => (
          <li key={r.id} className="rounded-[12px] border border-line p-4">
            <p className="text-[12px] text-slate2">Student {i + 1} · {ago(r.created_at)}</p>
            <p className="mt-1 text-[15px] leading-relaxed">{r.body}</p>
            <button className="mt-2 inline-flex items-center gap-1 text-[12.5px] text-slate2 hover:text-ink" onClick={() => report("replyId", r.id)}><Flag size={12} /> Report</button>
          </li>
        ))}
      </ul>

      <form onSubmit={reply} className="mt-6">
        <textarea aria-label="Your reply" required minLength={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} rows={3}
          placeholder="Share what worked for you. Be kind and helpful." className="w-full rounded-[10px] border border-line bg-white p-3 text-[15px] outline-none focus:border-navy" />
        {fail && <Problem f={fail} />}
        <button className="btn-navy mt-3" disabled={busy}>{busy ? "Checking…" : "Reply anonymously"}</button>
      </form>
    </div>
  );
}
