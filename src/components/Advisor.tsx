"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Send, Sparkles, X } from "lucide-react";
import { ImportedPlan, OutsideState, Profile } from "@/lib/planner";
import { PathwayId } from "@/data/mhhsData";
import type { History } from "@/lib/history";
import { buildContext } from "@/lib/advisorContext";
import { localAnswer } from "@/lib/localAnswer";

interface Msg { role: "user" | "assistant"; content: string }
const SUGGEST = [
  "Review my plan — what would you change?",
  "Which plan fits me best: Essentials, Balanced or High-Rigor?",
  "How can what I already do help me stand out?",
  "Is my schedule too heavy?",
];

export default function Advisor({ profile, overrides, pathway, imported, outside, history }: { history: History | null; profile: Profile | null; overrides: Record<string, string>; pathway: PathwayId | null; imported: ImportedPlan | null; outside: OutsideState }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState<"" | "busy" | "down">("");
  const end = useRef<HTMLDivElement>(null);

  const send = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: t.slice(0, 1500) }];
    setMsgs(next); setInput(""); setBusy(true);
    try {
      const r = await fetch("/api/advisor", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next, context: buildContext(profile, overrides, pathway, imported, outside, history) }) });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      setOffline("");
      setMsgs([...next, { role: "assistant", content: d.text }]);
    } catch (e) {
      setOffline(e instanceof Error && e.message === "429" ? "busy" : "down");
      setMsgs([...next, { role: "assistant", content: localAnswer(t) }]);
    } finally { setBusy(false); }
  };

  useEffect(() => {
    const h = (e: Event) => { setOpen(true); const p = (e as CustomEvent<string>).detail; if (p) setTimeout(() => send(p), 50); };
    window.addEventListener("advisor:open", h);
    return () => window.removeEventListener("advisor:open", h);
  });
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);

  return (
    <div className="no-print">
      <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-navy px-5 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#16315c]">
        <Sparkles size={16} className="text-gold" /> Ask the advisor
      </button>
      <AnimatePresence>
        {open && (
          <motion.aside role="dialog" aria-label="Advisor chat" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="fixed inset-x-3 bottom-3 z-50 flex max-h-[80vh] flex-col overflow-hidden rounded-[16px] border border-line bg-paper shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[420px]">
            <div className="flex items-start justify-between border-b border-line p-4">
              <div>
                <p className="eyebrow">AI advisor · beta</p>
                <h2 className="display text-[24px] leading-tight text-navy">Ask about your plan</h2>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close advisor" className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white hover:border-ink"><X size={15} /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {msgs.length === 0 && (
                <>
                  <p className="text-[13.5px] leading-relaxed text-slate2">
                    {profile ? "I can see your quiz answers and all three plans, so ask me anything about them." : "Take the quiz first for personalized advice — or ask a general question."}
                  </p>
                  <div className="flex flex-wrap gap-2">{SUGGEST.map((s) => <button key={s} className="chip text-left" onClick={() => send(s)}>{s}</button>)}</div>
                </>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={`max-w-[92%] whitespace-pre-wrap rounded-[12px] px-3.5 py-2.5 text-[13.5px] leading-relaxed ${m.role === "user" ? "ml-auto bg-navy text-white" : "border border-line bg-white"}`}>{m.content}</div>
              ))}
              {busy && <div className="w-16 rounded-[12px] border border-line bg-white px-3.5 py-2.5 font-mono text-[13px] text-slate2" aria-label="Thinking">···</div>}
              <div ref={end} />
            </div>
            <div className="border-t border-line p-3">
              {offline && <p className="mb-2 text-[11.5px] text-warn">{offline === "busy" ? "The advisor is busy right now — wait a minute and ask again. Showing a basic answer for now." : "AI advisor unavailable — showing basic answers only."}</p>}
              <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
                <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1500} placeholder="Ask a question…" aria-label="Your question"
                  className="min-w-0 flex-1 rounded-full border border-line bg-white px-4 py-2.5 text-[14px] outline-none focus:border-navy" />
                <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="grid h-10 w-10 place-items-center rounded-full bg-navy text-white disabled:opacity-40"><Send size={15} /></button>
              </form>
              <p className="mt-2 text-[10.5px] leading-snug text-slate2">Your question, quiz answers and plan are sent to an AI service to write the reply. Class results aren&apos;t. Don&apos;t share your name or contact details. AI can be wrong — confirm with your counselor.</p>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
