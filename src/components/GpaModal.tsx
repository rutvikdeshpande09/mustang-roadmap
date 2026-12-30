"use client";
import { useEffect, useMemo, useState } from "react";
import { useModal } from "@/lib/useModal";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Plan, PlanKind, resolved, sumCredits } from "@/lib/planner";
import { GRADES, GpaRow, LetterGrade, computeGpa } from "@/lib/gpa";
import { bump } from "@/lib/usage";
import AnimatedNumber from "./AnimatedNumber";
import { useStored } from "@/lib/useStored";

const LABEL: Record<PlanKind, string> = { basic: "Essentials", balanced: "Balanced", rigor: "High-Rigor", mine: "My plan" };

export default function GpaModal({ plans, overrides, initial, onClose }: { plans: Record<PlanKind, Plan>; overrides: Record<string, string>; initial: PlanKind; onClose: () => void }) {
  useModal(onClose);
  const [which, setWhich] = useState<PlanKind>(initial);
  const [picked, setPicked] = useStored<Record<string, LetterGrade>>("mr_gpa_grades", {});
  useEffect(() => { bump("gpa_opened"); }, []);
  const hasMine = plans.mine.slots.length > 0;
  const rows = useMemo(() => resolved(plans[which], overrides).filter((r) => r.slot.result !== "hold"), [plans, which, overrides]);
  const went = Object.fromEntries(rows.flatMap(({ slot }) => (slot.result === "D" || slot.result === "F" ? [[slot.id, slot.result as LetterGrade]] : []))) as Record<string, LetterGrade>;
  const key = (slotId: string) => `${which}:${slotId}`;
  const letter = (slotId: string): LetterGrade => picked[key(slotId)] ?? went[slotId] ?? "A";
  const gpaRows: GpaRow[] = rows.map(({ slot, course }) => ({ grade: slot.grade, course, letter: letter(slot.id), credits: sumCredits(course) })).filter((r) => r.credits > 0);
  const res = computeGpa(gpaRows);
  const setAll = (g: LetterGrade) => setPicked((p) => ({ ...p, ...Object.fromEntries(rows.map(({ slot }) => [key(slot.id), g])) }));

  return createPortal(
    <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 md:p-8" role="dialog" aria-modal="true" aria-label="GPA planner">
      <div className="mx-auto max-w-[900px] rounded-[14px] bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="display text-[28px] text-navy">GPA planner</h2>
            <p className="mt-1 text-[13px] text-slate2">Pick the grade you expect in each class. Nothing is saved anywhere except this browser.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line hover:border-ink"><X size={16} /></button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
          <select value={which} onChange={(e) => setWhich(e.target.value as PlanKind)} aria-label="Plan" className="rounded-full border border-line bg-paper px-3 py-2">
            <option value="basic">{LABEL.basic}</option><option value="balanced">{LABEL.balanced}</option><option value="rigor">{LABEL.rigor}</option>{hasMine && <option value="mine">{LABEL.mine}</option>}
          </select>
          <span className="text-slate2">Set every class to</span>
          {GRADES.slice(0, 3).map((g) => <button key={g} className="btn-ghost !px-3 !py-1.5" onClick={() => setAll(g)}>{g}</button>)}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Unweighted", res.unweighted, "All classes, A = 4.0"],
            ["Weighted (school)", res.weighted, "Honors/AP get +1"],
            ["UC-style", res.ucStyle, "Grades 10–11, A–G classes"],
            ["CSU-style", res.csuStyle, "Grades 10–12, A–G classes"],
          ].map(([t, v, s]) => (
            <div key={t as string} className="rounded-[10px] border border-line p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate2">{t as string}</p>
              <p className="display text-[34px] leading-none text-navy"><AnimatedNumber value={v as number | null} /></p>
              <p className="mt-1 text-[11.5px] text-slate2">{s as string}</p>
            </div>
          ))}
        </div>
        {res.agBelowC.length > 0 && (
          <p role="alert" className="mt-3 rounded-[8px] bg-amber-50 p-2.5 text-[12.5px] text-amber-900">A–G classes need a C or better to count for UC/CSU. Below C here: {res.agBelowC.join(", ")}.</p>
        )}

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {[9, 10, 11, 12].map((g) => (
            <section key={g} className="border border-line p-2.5">
              <h3 className="border-b border-ink pb-1 font-mono text-[10px] uppercase tracking-[0.1em]">Grade {g}</h3>
              <ul className="mt-1.5 space-y-1">
                {rows.filter((r) => r.slot.grade === g).map(({ slot, course }) => (
                  <li key={slot.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span>{course.name}{course.weight !== "regular" && <b className="ml-1 font-mono text-[9px]">{course.weight === "ap" ? "AP" : "H"}</b>}</span>
                    <select value={letter(slot.id)} onChange={(e) => setPicked((p) => ({ ...p, [key(slot.id)]: e.target.value as LetterGrade }))} aria-label={`Expected grade in ${course.name}`} className="rounded-full border border-line bg-paper px-2 py-1 text-[12px]">
                      {GRADES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <p className="mt-4 text-[11.5px] leading-relaxed text-slate2">
          These are estimates for planning. School weighted GPA gives Honors/AP one extra point (an A = 5.0). The UC and CSU numbers use only A–G classes, count Honors/AP bonus points for C or better up to 8 semesters (at most 4 from grade 10 for UC-style), and ignore +/− grades. UC and CSU calculate your official GPA themselves, so check with your counselor.
        </p>
      </div>
    </div>,
    document.body
  );
}
