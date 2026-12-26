"use client";
import { useState } from "react";
import { useModal } from "@/lib/useModal";
import { createPortal } from "react-dom";
import { Copy, Printer, X } from "lucide-react";
import Logo from "./Logo";
import { CATS, Grade, PATHWAYS, SCHEDULE_RULES, catOf } from "@/data/mhhsData";
import { bump } from "@/lib/usage";
import { Plan, PlanKind, Profile, analyze, gradeStats, planAsText, resolved, sumCredits } from "@/lib/planner";

const GRADES: Grade[] = [9, 10, 11, 12];
const LABEL: Record<PlanKind, string> = { basic: "Option A — Essentials / Standard A–G", balanced: "Option B — Balanced", rigor: "Option C — High-Rigor", mine: "My plan" };

export default function PrintModal({ plans, overrides, profile, initial, onClose }: { plans: Record<PlanKind, Plan>; overrides: Record<string, string>; profile: Profile; initial: PlanKind; onClose: () => void }) {
  useModal(onClose);
  const [name, setName] = useState("");
  const [both, setBoth] = useState(true);
  const [which, setWhich] = useState<PlanKind>(initial);
  const [copied, setCopied] = useState(false);
  const hasMine = plans.mine.slots.length > 0;
  const kinds: PlanKind[] = both ? (["basic", "balanced", "rigor", ...(hasMine ? ["mine"] : [])] as PlanKind[]) : [which];
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const copy = async () => {
    const text = kinds.map((k) => planAsText(plans[k], overrides, name)).join("\n---\n\n");
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  // Render outside the app shell: the shell is .no-print (display:none when printing), which blanked the page.
  return createPortal(
    <div className="print-overlay fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 md:p-8" role="dialog" aria-modal="true" aria-label="Export plan">
      <div className="print-sheet mx-auto max-w-[900px] rounded-[14px] bg-white shadow-2xl">
        <div className="no-print flex flex-wrap items-center gap-3 border-b border-line p-4">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Student name (optional)" aria-label="Student name"
            className="min-w-[200px] flex-1 rounded-full border border-line bg-paper px-4 py-2 text-[14px] outline-none focus:border-navy" />
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} /> All plans</label>
          {!both && (
            <select value={which} onChange={(e) => setWhich(e.target.value as PlanKind)} aria-label="Plan to print" className="rounded-full border border-line bg-paper px-3 py-2 text-[13px]">
              <option value="basic">Essentials</option><option value="balanced">Balanced</option><option value="rigor">High-Rigor</option>{hasMine && <option value="mine">My plan</option>}
            </select>
          )}
          <button className="btn-ghost" onClick={copy}><Copy size={14} /> {copied ? "Copied" : "Copy as text"}</button>
          <button className="btn-navy" onClick={() => { bump(both ? "print_all" : `print_${which}`); window.print(); }}><Printer size={15} /> Print / Save PDF</button>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full border border-line hover:border-ink"><X size={16} /></button>
        </div>

        <div className="p-8 text-ink">
          <header className="border-b-2 border-royal pb-4">
            <div className="mb-2 flex items-center gap-2"><Logo size={30} /><span className="font-mono text-[10px] uppercase tracking-[0.14em] text-royal">Go Mustangs</span></div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate2">Mountain House High School · Counselor meeting summary</p>
            <h1 className="display mt-1 text-[34px] leading-none text-navy">Mustang Roadmap — 4-Year Plan</h1>
            <div className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-[13px]">
              <span><b>Student:</b> {name || "______________________"}</span>
              <span><b>Date:</b> {today}</span>
              <span><b>Pathway:</b> {PATHWAYS[plans.balanced.pathway].name}</span>
              <span><b>Math start:</b> {profile.math === "m1" ? "Integrated Math 1" : profile.math === "m2" ? "Integrated Math 2" : "Integrated Math 3"}</span>
            </div>
          </header>

          {kinds.map((k, idx) => {
            const a = analyze(plans[k], overrides);
            const rows = resolved(plans[k], overrides);
            return (
              <section key={k} className={idx > 0 ? "print-break mt-10" : "mt-6"}>
                <h2 className="display text-[26px] text-navy">{LABEL[k]}</h2>
                <div className="mt-3 grid grid-cols-4 gap-3">
                  {GRADES.map((g) => {
                    const st = gradeStats(plans[k], overrides, g);
                    return (
                      <div key={g} className="border border-line p-2">
                        <p className="border-b border-ink pb-1 font-mono text-[10px] uppercase tracking-[0.1em]">Grade {g} · {st.credits} cr · {st.weighted} H/AP</p>
                        <ol className="mt-1.5 space-y-1">
                          {rows.filter((r) => r.slot.grade === g).map(({ slot, course }) => (
                            <li key={slot.id} className="border-l-4 pl-1.5 text-[11.5px] leading-snug" style={{ borderColor: CATS[catOf(slot.cat === "pathway", course.dept)].color, printColorAdjust: "exact" }}>
                              {course.name}{course.weight !== "regular" && <b className="ml-1 font-mono text-[9px]">{course.weight === "ap" ? "AP" : "H"}</b>}
                              <span className="ml-1 font-mono text-[9px] text-slate2">{sumCredits(course)}cr</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    );
                  })}
                </div>
                {a.outside && <p className="mt-3 text-[11.5px]"><b>Note:</b> World-language credit is assumed from {a.outside.language} studied outside school — pending counselor/UC verification.</p>}
                <div className="mt-4 grid grid-cols-2 gap-6 text-[12px]">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate2">Graduation · {a.total}/{SCHEDULE_RULES.totalCredits} credits</p>
                    <ul className="mt-1">{a.grad.map((r) => <li key={r.id}>{r.met ? "✓" : "○"} {r.label} — {r.have}/{r.need}</li>)}</ul>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate2">UC/CSU A–G</p>
                    <ul className="mt-1">{a.ag.map((r) => <li key={r.id}>{r.status === "gap" ? "○" : "✓"} ({r.id.toUpperCase()}) {r.name} — {r.years} yr (need {r.required}{r.recommended > r.required ? `, rec. ${r.recommended}` : ""})</li>)}</ul>
                  </div>
                </div>
              </section>
            );
          })}

          <section className="mt-8 border-t border-line pt-4 text-[12px] leading-relaxed">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate2">Questions to ask my counselor</h3>
            <ul className="mt-1 list-disc pl-5">
              <li>Is my math placement correct, and can I move up or down a level?</li>
              <li>Which of these courses are currently offered at MHHS, and do any have teacher recommendations or application deadlines?</li>
              <li>Which Honors/AP courses fit me best? (MHHS recommends at most {SCHEDULE_RULES.maxWeightedPerYear} per year.)</li>
              <li>Can I earn articulated college credit or industry certifications in my pathway?</li>
              <li>How do I enter these selections in Aeries during course-request season?</li>
            </ul>
            <p className="mt-3 text-slate2">{SCHEDULE_RULES.minGradeWhy} Planning aid only — not an official MHHS document.</p>
          </section>
        </div>
      </div>
    </div>,
    document.body
  );
}
