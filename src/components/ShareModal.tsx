"use client";
import { useState } from "react";
import { useModal } from "@/lib/useModal";
import { createPortal } from "react-dom";
import { Check, Copy, Link2, X } from "lucide-react";
import { PATHWAYS } from "@/data/mhhsData";
import { Plan, PlanKind, Profile, resolved, sumCredits } from "@/lib/planner";
import { bump } from "@/lib/usage";
import { useStored } from "@/lib/useStored";

const LABEL: Record<PlanKind, string> = { basic: "Essentials plan", balanced: "Balanced plan", rigor: "High-Rigor plan", mine: "My plan" };
type Saved = { token: string; revokeKey: string; label: string; off?: boolean };

export default function ShareModal({ plans, overrides, profile, initial, onClose }: { plans: Record<PlanKind, Plan>; overrides: Record<string, string>; profile: Profile; initial: PlanKind; onClose: () => void }) {
  useModal(onClose);
  const [which, setWhich] = useState<PlanKind>(initial);
  const [links, setLinks] = useStored<Saved[]>("mr_share_links", []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  const hasMine = plans.mine.slots.length > 0;
  const urlOf = (t: string) => `${window.location.origin}/s/${t}`;

  const create = async () => {
    setBusy(true); setErr("");
    const plan = plans[which];
    const snapshot = {
      label: LABEL[which], pathway: PATHWAYS[plan.pathway].name,
      math: profile.math === "m1" ? "Integrated Math 1" : profile.math === "m2" ? "Integrated Math 2" : "Integrated Math 3",
      rows: resolved(plan, overrides).map(({ slot, course }) => ({ g: slot.grade, n: course.name, w: course.weight, c: sumCredits(course) })),
    };
    try {
      const r = await fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ snapshot }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      bump(`share_${which}`);
      setLinks((l) => [{ token: j.token, revokeKey: j.revokeKey, label: LABEL[which] }, ...l]);
    } catch (e) { setErr((e as Error).message === "busy" ? "Too many links just now. Try again in a bit." : "Couldn't make a link right now. Try again later."); }
    setBusy(false);
  };
  const turnOff = async (s: Saved) => {
    setErr("");
    const r = await fetch("/api/share", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: s.token, revokeKey: s.revokeKey }) }).catch(() => null);
    if (r?.ok) setLinks((l) => l.map((x) => (x.token === s.token ? { ...x, off: true } : x)));
    else setErr("Couldn't turn that link off. Try again.");
  };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(urlOf(t)); setCopied(t); setTimeout(() => setCopied(""), 1800); } catch { /* blocked */ } };

  return createPortal(
    <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 md:p-8" role="dialog" aria-modal="true" aria-label="Share plan">
      <div className="mx-auto max-w-[560px] rounded-[14px] bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="display text-[26px] text-navy">Share a read-only link</h2>
            <p className="mt-1 text-[13px] text-slate2">Send a plan to a parent or counselor. They don&apos;t need an account. The link shows courses only: no name, email or student ID. It expires after 90 days, and you can turn it off any time.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line hover:border-ink"><X size={16} /></button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <select value={which} onChange={(e) => setWhich(e.target.value as PlanKind)} aria-label="Plan to share" className="rounded-full border border-line bg-paper px-3 py-2 text-[13px]">
            <option value="basic">Essentials</option><option value="balanced">Balanced</option><option value="rigor">High-Rigor</option>{hasMine && <option value="mine">My plan</option>}
          </select>
          <button className="btn-navy" onClick={create} disabled={busy}><Link2 size={15} /> {busy ? "Making link…" : "Create link"}</button>
        </div>
        {err && <p role="alert" className="mt-3 text-[13px] text-red-700">{err}</p>}
        {links.length > 0 && (
          <ul className="mt-4 space-y-2">
            {links.map((s) => (
              <li key={s.token} className="rounded-[10px] border border-line p-3 text-[13px]">
                <p className="font-medium">{s.label}{s.off && <span className="ml-2 font-mono text-[10px] uppercase text-slate2">turned off</span>}</p>
                {!s.off && <p className="mt-1 break-all font-mono text-[11px] text-slate2">{urlOf(s.token)}</p>}
                <div className="mt-2 flex gap-2">
                  {!s.off && <button className="btn-ghost !py-1.5" onClick={() => copy(s.token)}>{copied === s.token ? <Check size={14} /> : <Copy size={14} />} {copied === s.token ? "Copied" : "Copy link"}</button>}
                  {!s.off && <button className="btn-ghost !py-1.5" onClick={() => turnOff(s)}>Turn off</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-[11.5px] text-slate2">Your off-switch key stays in this browser. If you clear your browser data you can&apos;t turn a link off yourself, but it still expires on its own.</p>
      </div>
    </div>,
    document.body
  );
}
