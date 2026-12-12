"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { AlertTriangle, Check, Circle, Minus, Printer, RotateCcw, X } from "lucide-react";
import { COURSES, Course, DEPT_LABEL, Grade, PATHWAYS, PATHWAY_ORDER, PathwayId, SCHEDULE_RULES } from "@/data/mhhsData";
import {
  Plan, PlanKind, Profile, Slot, analyze, buildPlan, gradeStats, optionsFor, priorCourseIds, prereqMet, resolved,
  sumCredits, topPathways,
} from "@/lib/planner";
import PrintModal from "./PrintModal";
import { analyzeBackground } from "@/lib/insights";

type View = PlanKind | "compare";
const GRADES: Grade[] = [9, 10, 11, 12];
const PLAN_NAME: Record<PlanKind, string> = { balanced: "Balanced · A–G", rigor: "High-Rigor" };

interface Props {
  profile: Profile; overrides: Record<string, string>; setOverrides: (v: Record<string, string> | ((p: Record<string, string>) => Record<string, string>)) => void;
  pathway: PathwayId | null; setPathway: (p: PathwayId | null) => void; onRetake: () => void; goTo: (t: "activities") => void;
}

export default function PlanView({ profile, overrides, setOverrides, pathway, setPathway, onRetake, goTo }: Props) {
  const tops = useMemo(() => topPathways(profile), [profile]);
  const active = pathway ?? tops[0];
  const plans = useMemo(() => ({ balanced: buildPlan("balanced", profile, active), rigor: buildPlan("rigor", profile, active) }), [profile, active]);
  const [view, setView] = useState<View>("balanced");
  const [selected, setSelected] = useState<{ kind: PlanKind; slotId: string } | null>(null);
  const [printing, setPrinting] = useState(false);

  const changePathway = (p: PathwayId) => {
    setPathway(p);
    setOverrides((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.includes("-pathway-"))));
    setSelected(null);
  };
  const swap = (kind: PlanKind, slotId: string, courseId: string) => setOverrides((o) => ({ ...o, [`${kind}:${slotId}`]: courseId }));
  const reset = (kind: PlanKind, slotId: string) => setOverrides((o) => { const n = { ...o }; delete n[`${kind}:${slotId}`]; return n; });

  const kinds: PlanKind[] = view === "compare" ? ["balanced", "rigor"] : [view];
  const selPlan = selected ? plans[selected.kind] : null;
  const selSlot = selPlan?.slots.find((s) => s.id === selected?.slotId) ?? null;

  return (
    <div>
      {/* Header */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="eyebrow">Your 4-year blueprint · Grades 9–12</p>
          <h1 className="display mt-3 text-[48px] leading-[0.98] text-navy md:text-[76px]">
            {PATHWAYS[active].name}<span className="text-gold">.</span>
          </h1>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-slate2">{PATHWAYS[active].tagline} Click any course to swap it, check prerequisites or see how the pathway builds.</p>
        </div>
        <div className="flex flex-col justify-end gap-3 lg:col-span-5 lg:items-end">
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={onRetake}><RotateCcw size={14} /> Retake quiz</button>
            <button className="btn-navy" onClick={() => setPrinting(true)}><Printer size={15} /> Export / Print</button>
          </div>
        </div>
      </div>

      {/* Pathway switcher */}
      <div className="mt-8 border-y border-line py-4">
        <p className="eyebrow mb-3">Pathway — top matches first</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose pathway">
          {[...tops, ...PATHWAY_ORDER.filter((p) => !tops.includes(p))].map((p, i) => (
            <button key={p} className="chip" aria-pressed={active === p} onClick={() => changePathway(p)}>
              {i < 3 && <span className="mr-1.5 font-mono text-[10px] opacity-70">{String(i + 1).padStart(2, "0")}</span>}{PATHWAYS[p].name}
            </button>
          ))}
        </div>
      </div>

      {/* Plan toggle */}
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div role="tablist" aria-label="Plan option" className="relative inline-flex rounded-full border border-line bg-white p-1">
          {([["balanced", "Option A · Balanced"], ["rigor", "Option B · High-Rigor"], ["compare", "Compare"]] as [View, string][]).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`relative z-10 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${view === v ? "text-white" : "text-slate2 hover:text-ink"}`}>
              {view === v && <motion.span layoutId="planpill" className="absolute inset-0 -z-10 rounded-full bg-navy" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              {label}
            </button>
          ))}
        </div>
        <p className="max-w-[56ch] text-[13px] leading-relaxed text-slate2">
          {view === "rigor"
            ? `Honors, AP and capstone courses, capped at ${SCHEDULE_RULES.maxWeightedPerYear} weighted classes per year${profile.workload !== "light" ? " and a 7th class in grades 10–12" : ""}.`
            : view === "balanced"
              ? "Meets MHHS graduation and UC/CSU A–G requirements without a 7th class or extra weight."
              : "Courses that differ between the two plans are marked with a gold dot."}
        </p>
      </div>

      {/* Body */}
      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_300px]">
        <div className="space-y-12">
          {view === "compare"
            ? <CompareTable plans={plans} overrides={overrides} />
            : kinds.map((k) => (
              <PlanGrid key={k} plan={plans[k]} overrides={overrides} profile={profile} onSelect={(id) => setSelected({ kind: k, slotId: id })} selectedId={selected?.kind === k ? selected.slotId : null} />
            ))}
          <InsightsPanel profile={profile} />
          <ClubTeaser active={active} goTo={goTo} />
        </div>
        <aside className="space-y-8 xl:sticky xl:top-24 xl:self-start">
          {kinds.map((k) => <Ledger key={k} plan={plans[k]} overrides={overrides} title={view === "compare" ? PLAN_NAME[k] : "Blueprint ledger"} />)}
        </aside>
      </div>

      <AnimatePresence>
        {selPlan && selSlot && (
          <CourseDrawer key="drawer" plan={selPlan} slot={selSlot} overrides={overrides} profile={profile}
            onSwap={(c) => swap(selPlan.kind, selSlot.id, c)} onReset={() => reset(selPlan.kind, selSlot.id)} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>
      {printing && <PrintModal plans={plans} overrides={overrides} profile={profile} onClose={() => setPrinting(false)} />}
    </div>
  );
}

/* ───────────────────────── Plan grid ───────────────────────── */

function PlanGrid({ plan, overrides, profile, onSelect, selectedId }: { plan: Plan; overrides: Record<string, string>; profile: Profile; onSelect: (id: string) => void; selectedId: string | null }) {
  const rows = resolved(plan, overrides);
  return (
    <section aria-label={`${PLAN_NAME[plan.kind]} plan`}>
      <div className="blueprint rounded-[14px] border border-line bg-white/60 p-3 md:p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {GRADES.map((g) => {
            const st = gradeStats(plan, overrides, g);
            const prior = priorCourseIds(plan, overrides, g, profile);
            return (
              <div key={g} className="rounded-[10px] bg-paper/90 p-3">
                <div className="mb-3 flex items-end justify-between border-b border-ink pb-2">
                  <span className="display text-[40px] leading-none text-navy">{g}<span className="ml-1 text-[14px] italic text-slate2">th</span></span>
                  <div className="text-right font-mono text-[11px] leading-tight text-slate2">
                    <div><span className="text-ink">{st.credits}</span> cr · {st.periods} cls</div>
                    <div className={st.over ? "font-semibold text-warn" : ""}>
                      {st.over && <AlertTriangle size={11} className="mr-1 inline -translate-y-px" aria-hidden />}
                      {st.weighted}/{SCHEDULE_RULES.maxWeightedPerYear} H·AP
                    </div>
                  </div>
                </div>
                {st.over && <p role="alert" className="mb-2 rounded-md bg-[#F7E5DF] px-2 py-1.5 text-[11.5px] leading-snug text-warn">MHHS recommends at most {SCHEDULE_RULES.maxWeightedPerYear} Honors/AP classes a year.</p>}
                <div className="space-y-2">
                  {rows.filter((r) => r.slot.grade === g).map(({ slot, course }) => (
                    <SlotCard key={slot.id} slot={slot} course={course} kind={plan.kind} pathwayName={PATHWAYS[plan.pathway].name}
                      unmet={!prereqMet(course, prior)} selected={selectedId === slot.id} onClick={() => onSelect(slot.id)} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function WeightTag({ w }: { w: Course["weight"] }) {
  if (w === "regular") return null;
  return <span className="rounded-[3px] bg-gold px-1.5 py-[1px] font-mono text-[10px] font-semibold text-navy">{w === "ap" ? "AP" : "H"}</span>;
}

function SlotCard({ slot, course, unmet, selected, onClick, kind }: { slot: Slot; course: Course; unmet: boolean; selected: boolean; onClick: () => void; kind: PlanKind; pathwayName: string }) {
  const x = useSpring(useMotionValue(0), { stiffness: 300, damping: 20 });
  const y = useSpring(useMotionValue(0), { stiffness: 300, damping: 20 });
  const isPath = slot.cat === "pathway";
  const agKeys = Object.keys(course.ag).join("").toUpperCase();
  return (
    <motion.button
      layout layoutId={`${kind === "rigor" ? "" : ""}slot-${slot.id}`} style={{ x, y }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set(((e.clientX - r.left) / r.width - 0.5) * 6); y.set(((e.clientY - r.top) / r.height - 0.5) * 4); }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
      whileTap={{ scale: 0.985 }}
      onClick={onClick} aria-label={`Grade ${slot.grade} ${slot.label}: ${course.name}. Open details`}
      className={`relative block w-full rounded-[8px] border bg-card py-2.5 pl-3.5 pr-3 text-left transition-colors hover:border-ink ${selected ? "border-navy ring-1 ring-navy" : "border-line"}`}
    >
      <span aria-hidden className={`absolute inset-y-2 left-0 w-[3px] rounded-r ${isPath ? "bg-gold" : "bg-line"}`} />
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate2">
          {isPath && course.tier ? <span className="text-[#8a6a10]">{course.tier}</span> : slot.label}
          {slot.seventh && <span className="ml-1.5 rounded-[3px] border border-line px-1 text-[9px]">7th</span>}
        </span>
        <span className="flex items-center gap-1.5">
          {unmet && <AlertTriangle size={12} className="text-warn" aria-label="Prerequisite not in plan" />}
          <WeightTag w={course.weight} />
        </span>
      </div>
      <motion.div key={course.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
        className="mt-1 text-[14px] font-semibold leading-snug text-ink">{course.name}</motion.div>
      <div className="mt-1.5 flex gap-3 font-mono text-[10.5px] text-slate2">
        <span>{sumCredits(course)} cr</span>{agKeys && <span>A–G {agKeys}</span>}
      </div>
    </motion.button>
  );
}

/* ───────────────────────── Ledger ───────────────────────── */

function Count({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => { const c = animate(mv, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1] }); return () => c.stop(); }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

function Ledger({ plan, overrides, title }: { plan: Plan; overrides: Record<string, string>; title: string }) {
  const a = analyze(plan, overrides);
  const pct = Math.min(100, (a.total / SCHEDULE_RULES.totalCredits) * 100);
  return (
    <div className="rounded-[12px] border border-line bg-card p-5">
      <p className="eyebrow">{title}</p>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="display text-[64px] leading-none text-navy"><Count value={a.total} /></span>
        <span className="font-mono text-[13px] text-slate2">/ {SCHEDULE_RULES.totalCredits} credits</span>
      </div>
      <div className="mt-3 h-[3px] w-full bg-line"><motion.div className="h-full bg-royal" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 160, damping: 26 }} /></div>
      <p className={`mt-2 text-[12px] ${a.gradOK ? "text-navy" : "text-warn"}`}>{a.gradOK ? "On track to graduate." : "Graduation requirements not fully covered yet."}</p>

      <h3 className="eyebrow mt-6 mb-2">Graduation</h3>
      <ul className="space-y-1.5">
        {a.grad.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 text-[12.5px]">
            <span className="flex items-center gap-1.5">{r.met ? <Check size={13} className="text-navy" /> : <Circle size={11} className="text-warn" />}{r.label}</span>
            <span className="font-mono text-[11px] text-slate2">{Math.min(r.have, 999)}/{r.need}</span>
          </li>
        ))}
      </ul>

      <h3 className="eyebrow mt-6 mb-2">UC / CSU A–G</h3>
      <ul className="space-y-1.5">
        {a.ag.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 text-[12.5px]">
            <span className="flex items-center gap-2">
              <span className="w-4 font-mono text-[11px] uppercase text-slate2">{r.id}</span>{r.name}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[11px]" title={r.status === "rec" ? "Meets the recommended years" : r.status === "met" ? "Meets the minimum" : "Short of the minimum"}>
              {r.years}/{r.required}{r.recommended > r.required ? `–${r.recommended}` : ""}
              {r.status === "rec" ? <Check size={13} className="text-navy" /> : r.status === "met" ? <Minus size={13} className="text-[#8a6a10]" /> : <AlertTriangle size={13} className="text-warn" />}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11.5px] leading-relaxed text-slate2">{SCHEDULE_RULES.minGradeWhy} Weighted GPA: an A in Honors/AP = {SCHEDULE_RULES.gpa.weighted.toFixed(1)}; regular = {SCHEDULE_RULES.gpa.regular.toFixed(1)}.</p>
    </div>
  );
}

/* ───────────────────────── Compare ───────────────────────── */

function CompareTable({ plans, overrides }: { plans: Record<PlanKind, Plan>; overrides: Record<string, string> }) {
  const bal = resolved(plans.balanced, overrides), rig = resolved(plans.rigor, overrides);
  return (
    <div className="overflow-hidden rounded-[12px] border border-line bg-card">
      <div className="grid grid-cols-[56px_1fr_1fr] border-b border-ink bg-paper text-[12px]">
        <div className="p-3" />
        <div className="p-3 font-semibold text-navy">Option A · Balanced</div>
        <div className="p-3 font-semibold text-navy">Option B · High-Rigor</div>
      </div>
      {GRADES.map((g) => {
        const L = bal.filter((r) => r.slot.grade === g), R = rig.filter((r) => r.slot.grade === g);
        const lNames = new Set(L.map((r) => r.course.id)), rNames = new Set(R.map((r) => r.course.id));
        return (
          <motion.div key={g} layout className="grid grid-cols-[56px_1fr_1fr] border-b border-line last:border-b-0">
            <div className="display p-3 text-[30px] leading-none text-navy">{g}</div>
            {[[L, rNames], [R, lNames]].map(([list, other], idx) => (
              <ul key={idx} className="space-y-1.5 border-l border-line p-3">
                {(list as typeof L).map(({ slot, course }) => {
                  const diff = !(other as Set<string>).has(course.id);
                  return (
                    <li key={slot.id} className="flex items-start gap-2 text-[13px] leading-snug">
                      <span aria-hidden className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${diff ? "bg-gold" : "bg-line"}`} />
                      <span className={diff ? "font-semibold" : "text-slate2"}>{course.name}</span>
                      <WeightTag w={course.weight} />
                    </li>
                  );
                })}
              </ul>
            ))}
          </motion.div>
        );
      })}
    </div>
  );
}

function InsightsPanel({ profile }: { profile: Profile }) {
  const ins = analyzeBackground(profile.background ?? "");
  const ask = (p: string) => window.dispatchEvent(new CustomEvent("advisor:open", { detail: p }));
  const lang = profile.language === "other" ? profile.languageOther?.trim() : "";
  return (
    <section aria-labelledby="read" className="rounded-[14px] border border-line bg-card p-6">
      <p className="eyebrow">Advisor&apos;s read</p>
      <h2 id="read" className="display mt-2 text-[32px] leading-tight text-navy">How your answers shaped this plan</h2>
      {ins.bullets.length === 0 && !lang && <p className="mt-3 text-[14px] text-slate2">Add what you already do or have achieved (retake the quiz) and it will appear here, shaping your pathway ranking, clubs and tips.</p>}
      <ul className="mt-4 space-y-2 text-[14px] leading-relaxed">
        {ins.bullets.map((b) => <li key={b} className="flex gap-2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />{b}</li>)}
        {lang && <li className="flex gap-2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />You chose {lang} as your world language: it&apos;s planned as a 3-year sequence. Ask your counselor whether MHHS offers it or how a proficiency assessment or online option could count for UC/CSU.</li>}
        {ins.tips.map((t) => <li key={t} className="flex gap-2 text-slate2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-line" />{t}</li>)}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <button className="btn-navy" onClick={() => ask("Review my plan and my background. What would you change, and which clubs should I prioritize?")}>Get an AI review of my plan</button>
        <button className="btn-ghost" onClick={() => ask("Based on what I already do, how could I stand out in my pathway?")}>How do I stand out?</button>
      </div>
    </section>
  );
}

function ClubTeaser({ active, goTo }: { active: PathwayId; goTo: (t: "activities") => void }) {
  return (
    <div className="flex flex-col items-start justify-between gap-4 border-t border-ink pt-6 sm:flex-row sm:items-center">
      <p className="display max-w-[30ch] text-[28px] leading-tight text-navy">Courses are half the story. See the clubs and teams that match {PATHWAYS[active].name}.</p>
      <button className="btn-navy" onClick={() => goTo("activities")}>Match my activities</button>
    </div>
  );
}

/* ───────────────────────── Drawer ───────────────────────── */

function CourseDrawer({ plan, slot, overrides, profile, onSwap, onReset, onClose }: {
  plan: Plan; slot: Slot; overrides: Record<string, string>; profile: Profile; onSwap: (id: string) => void; onReset: () => void; onClose: () => void;
}) {
  const course = COURSES[overrides[`${plan.kind}:${slot.id}`] ?? slot.courseId];
  const overridden = `${plan.kind}:${slot.id}` in overrides;
  const prior = priorCourseIds(plan, overrides, slot.grade, profile);
  const met = prereqMet(course, prior);
  const options = optionsFor(slot, plan, overrides, profile);
  const pathway = PATHWAYS[plan.pathway];
  const isPath = slot.cat === "pathway";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <motion.div className="no-print fixed inset-0 z-40 bg-ink/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden />
      <motion.aside role="dialog" aria-modal="true" aria-label={`${course.name} details`}
        className="no-print fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-paper shadow-[-20px_0_60px_-30px_rgba(20,20,19,.35)] sm:w-[470px]"
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}>
        <div className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div>
            <p className="eyebrow">Grade {slot.grade} · {slot.label}{slot.seventh ? " · 7th class" : ""}</p>
            <h2 className="display mt-2 text-[34px] leading-[1.05] text-navy">{course.name}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-white hover:border-ink"><X size={16} /></button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto p-5">
          <p className="text-[15px] leading-relaxed text-ink">{course.desc}</p>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line text-[12.5px]">
            {[
              ["Credits", `${sumCredits(course)}`],
              ["Counts toward", Object.keys(course.credits).map((d) => DEPT_LABEL[d as keyof typeof DEPT_LABEL]).join(" + ")],
              ["Max GPA points", course.weight === "regular" ? "4.0" : "5.0 (Honors/AP)"],
              ["A–G area", Object.keys(course.ag).join(", ").toUpperCase() || "—"],
            ].map(([k, v]) => (
              <div key={k} className="bg-card p-3"><dt className="eyebrow">{k}</dt><dd className="mt-1 font-mono text-[13px] text-ink">{v}</dd></div>
            ))}
          </dl>
          <div className={`rounded-[10px] border p-3.5 text-[13px] leading-relaxed ${met ? "border-line bg-card" : "border-warn/40 bg-[#F7E5DF]"}`}>
            <p className="eyebrow mb-1">Prerequisite</p>
            {course.prereqText ? <>{course.prereqText} — <strong className={met ? "text-navy" : "text-warn"}>{met ? "in your plan" : "not found earlier in this plan"}</strong></> : "None."}
            <p className="mt-1.5 text-slate2">{SCHEDULE_RULES.minGradeWhy}</p>
          </div>
          {(course.note || !course.verified) && (
            <p className="text-[12.5px] leading-relaxed text-slate2">
              {course.note} {!course.verified && "Course title and placement to be confirmed against the current MHHS Course Catalog."}
            </p>
          )}

          {(isPath || course.pathway) && (
            <div>
              <h3 className="eyebrow mb-3">{pathway.name} — pathway ladder</h3>
              <ol className="relative space-y-3 border-l border-line pl-5">
                {pathway.seq.map((s) => {
                  const here = s.grade === slot.grade;
                  const picked = plan.slots.find((x) => x.cat === "pathway" && x.grade === s.grade)!;
                  const c = COURSES[overrides[`${plan.kind}:${picked.id}`] ?? picked.courseId];
                  return (
                    <li key={s.grade} className="relative">
                      <span className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full border ${here ? "border-gold bg-gold" : s.grade < slot.grade ? "border-navy bg-navy" : "border-line bg-paper"}`} />
                      <p className="eyebrow">Grade {s.grade} · {s.tier}{s.tier === "Capstone" && pathway.cte ? " · Pathway completer" : ""}</p>
                      <p className={`text-[14px] ${here ? "font-semibold text-ink" : "text-slate2"}`}>{c.name}</p>
                    </li>
                  );
                })}
              </ol>
              {!pathway.cte && <p className="mt-3 text-[12px] text-slate2">An academic-enrichment sequence — not an official CTE pathway.</p>}
              {pathway.cte && <p className="mt-3 text-[12px] text-slate2">Finish each course with a C or better to advance and complete the pathway.</p>}
            </div>
          )}

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="eyebrow">Swap this slot</h3>
              {overridden && <button onClick={onReset} className="eyebrow underline decoration-gold underline-offset-4 hover:text-ink">Reset to suggested</button>}
            </div>
            <ul className="space-y-2">
              {options.map((o) => {
                const ok = prereqMet(o, prior); const on = o.id === course.id;
                return (
                  <li key={o.id}>
                    <button onClick={() => onSwap(o.id)} aria-pressed={on}
                      className={`flex w-full items-start justify-between gap-3 rounded-[8px] border p-3 text-left transition-colors ${on ? "border-navy bg-white ring-1 ring-navy" : "border-line bg-card hover:border-ink"}`}>
                      <span>
                        <span className="flex items-center gap-2 text-[13.5px] font-semibold">{o.name}<WeightTag w={o.weight} /></span>
                        <span className="mt-0.5 block text-[12px] text-slate2">{o.desc}</span>
                        {!ok && <span className="mt-1 block text-[11.5px] text-warn">Needs {o.prereqText ?? "a prerequisite"} first</span>}
                      </span>
                      {on && <Check size={16} className="mt-0.5 shrink-0 text-navy" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
