"use client";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { useModal } from "@/lib/useModal";
import { PathwayId } from "@/data/mhhsData";
import { History, planFor } from "@/lib/history";
import { GenKind, Plan, Profile, classLabel, courseOf, resolved, sumCredits } from "@/lib/planner";

const LABEL: Record<GenKind, string> = { basic: "Essentials", balanced: "Balanced", rigor: "High-Rigor" };
const GRADES = [9, 10, 11, 12] as const;
type Change = { grade: number; kind: "swap" | "add" | "remove"; from?: string; to?: string };

export default function ChangesModal({ plans, overrides, profile, pathway, history, initial, onClose }: { history: History | null; plans: Record<string, Plan>; overrides: Record<string, string>; profile: Profile; pathway: PathwayId; initial: GenKind; onClose: () => void }) {
  useModal(onClose);
  const [which, setWhich] = useState<GenKind>(initial);

  const { changes, before, after } = useMemo(() => {
    const base = planFor(which, profile, pathway, history);
    const changes: Change[] = [];
    for (const s of base.slots) {
      if (`${which}:-${s.id}` in overrides) { changes.push({ grade: s.grade, kind: "remove", from: classLabel(s, courseOf(s.courseId)) }); continue; }
      const o = overrides[`${which}:${s.id}`];
      if (o && o !== s.courseId) changes.push({ grade: s.grade, kind: "swap", from: classLabel(s, courseOf(s.courseId)), to: courseOf(o).name });
    }
    for (const [k, v] of Object.entries(overrides)) {
      if (k.startsWith(`${which}:+`) && parseInt(k.slice(which.length + 2), 10) > (base.lockedThrough ?? 0)) changes.push({ grade: parseInt(k.slice(which.length + 2), 10), kind: "add", to: courseOf(v).name });
    }
    const tally = (rows: ReturnType<typeof resolved>) => ({
      classes: rows.length, credits: rows.reduce((a, r) => a + (r.slot.result === "F" || r.slot.result === "hold" ? 0 : sumCredits(r.course)), 0), weighted: rows.filter((r) => r.course.weight !== "regular").length,
    });
    return { changes, before: tally(resolved(base, {})), after: tally(resolved(plans[which], overrides)) };
  }, [which, plans, overrides, profile, pathway, history]);

  const d = (a: number, b: number) => (b - a === 0 ? "no change" : `${b - a > 0 ? "+" : ""}${b - a}`);

  return createPortal(
    <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 md:p-8" role="dialog" aria-modal="true" aria-label="What I changed" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mx-auto max-w-[640px] rounded-[14px] bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="display text-[28px] text-navy">What I changed</h2>
            <p className="mt-1 text-[13px] text-slate2">Your edits compared with the plan the quiz recommended.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line hover:border-ink"><X size={16} /></button>
        </div>
        <select value={which} onChange={(e) => setWhich(e.target.value as GenKind)} aria-label="Plan" className="mt-4 rounded-full border border-line bg-paper px-3 py-2 text-[13px]">
          {(Object.keys(LABEL) as GenKind[]).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
        </select>
        <div className="mt-4 grid grid-cols-3 gap-3 text-[13px]">
          {[["Classes", before.classes, after.classes], ["Credits", before.credits, after.credits], ["Honors/AP", before.weighted, after.weighted]].map(([t, a, b]) => (
            <div key={t as string} className="rounded-[10px] border border-line p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate2">{t as string}</p>
              <p className="display text-[26px] leading-none text-navy"><AnimatedNumber value={b as number} digits={0} /></p>
              <p className="mt-1 text-[11.5px] text-slate2">was {a as number} · {d(a as number, b as number)}</p>
            </div>
          ))}
        </div>
        {changes.length === 0 ? (
          <p className="mt-5 text-[14px] text-slate2">No changes yet. This is exactly the recommended plan. Swap, add or remove a class and it will show up here.</p>
        ) : (
          GRADES.map((g) => {
            const list = changes.filter((c) => c.grade === g);
            if (!list.length) return null;
            return (
              <section key={g} className="mt-5">
                <h3 className="border-b border-ink pb-1 font-mono text-[10px] uppercase tracking-[0.1em]">Grade {g}</h3>
                <ul className="mt-2 space-y-1.5 text-[13.5px]">
                  {list.map((c, i) => (
                    <li key={i}>
                      {c.kind === "swap" && <><b>Swapped</b> {c.from} <span aria-hidden>→</span><span className="sr-only">for</span> {c.to}</>}
                      {c.kind === "add" && <><b>Added</b> {c.to}</>}
                      {c.kind === "remove" && <><b>Removed</b> {c.from}</>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>,
    document.body
  );
}
