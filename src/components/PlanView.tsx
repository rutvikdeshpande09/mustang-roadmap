"use client";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { AlertTriangle, Check, Circle, ImagePlus, Link2, Lock, Minus, Printer, RotateCcw, Sparkles, X } from "lucide-react";
import { AG_AREAS, AGArea, CATS, CAT_ORDER, CatKey, COURSES, Course, DEPT_LABEL, Dept, Grade, PATHWAYS, PATHWAY_ORDER, PERFORMING_VARIANTS, PRIORITIES, PathwayId, SCHEDULE_RULES, catOf } from "@/data/mhhsData";
import {
  ImportedPlan, OutsideState, Plan, PlanKind, Profile, Slot, Result, analyze, applyEdits, classLabel, courseOf, encodeCustom, gradeStats, nextAddedId, optionsFor, passedIds, planForWorkload, priorCourseIds, prereqMet, resolved,
  sumCredits, topPathways,
} from "@/lib/planner";
import { GenKind } from "@/lib/planner";
import { History, firstOpen, importedFor, planFor } from "@/lib/history";
import StillNeedPanel from "./StillNeed";
import PrintModal from "./PrintModal";
import ShareModal from "./ShareModal";
import GpaModal from "./GpaModal";
import ChangesModal from "./ChangesModal";
import OutsidePanel from "./OutsidePanel";
import { analyzeBackground } from "@/lib/insights";

type View = PlanKind | "compare";
const GRADES: Grade[] = [9, 10, 11, 12];
const PLAN_NAME: Record<PlanKind, string> = { basic: "Essentials", balanced: "Balanced", rigor: "High-Rigor", mine: "My plan" };

interface Props {
  profile: Profile; overrides: Record<string, string>; setOverrides: (v: Record<string, string> | ((p: Record<string, string>) => Record<string, string>)) => void;
  pathway: PathwayId | null; setPathway: (p: PathwayId | null) => void; onRetake: () => void; goTo: (t: "activities") => void;
  history: History | null; onEditClasses: () => void;
  imported: ImportedPlan | null; onImport: () => void; onClearImported: () => void;
  outside: OutsideState; setOutside: (v: OutsideState | ((p: OutsideState) => OutsideState)) => void;
}

export default function PlanView({ profile, overrides, setOverrides, pathway, setPathway, onRetake, goTo, history, onEditClasses, imported, onImport, onClearImported, outside, setOutside }: Props) {
  const tops = useMemo(() => topPathways(profile), [profile]);
  const active = pathway ?? tops[0];
  // The suggested plans before the student's own changes. With a class history, finished years are locked.
  const bases: Record<PlanKind, Plan> = useMemo(() => {
    const make = (k: GenKind) => planFor(k, profile, active, history);
    return { basic: make("basic"), balanced: make("balanced"), rigor: make("rigor"), mine: importedFor(imported ?? {}, profile, active, history) };
  }, [profile, active, imported, history]);
  const plans: Record<PlanKind, Plan> = useMemo(() => ({
    basic: applyEdits(bases.basic, overrides), balanced: applyEdits(bases.balanced, overrides),
    rigor: applyEdits(bases.rigor, overrides), mine: applyEdits(bases.mine, overrides),
  }), [bases, overrides]);
  const open = history ? firstOpen(history) : 9; // first year still to plan
  const [view, setView] = useState<View>(imported ? "mine" : planForWorkload(profile.workload));
  useEffect(() => { if (!imported && view === "mine") setView(planForWorkload(profile.workload)); }, [imported, view, profile.workload]);
  const [selected, setSelected] = useState<{ kind: PlanKind; slotId: string } | null>(null);
  const [printing, setPrinting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [gpa, setGpa] = useState(false);
  const [changes, setChanges] = useState(false);
  const [focus, setFocus] = useState<CatKey | null>(null);

  const changePathway = (p: PathwayId) => {
    setPathway(p);
    setOverrides((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.includes("-pathway-"))));
    setSelected(null);
  };
  const swap = (kind: PlanKind, slotId: string, courseId: string) => setOverrides((o) => ({ ...o, [`${kind}:${slotId}`]: courseId }));
  const reset = (kind: PlanKind, slotId: string) => setOverrides((o) => { const n = { ...o }; delete n[`${kind}:${slotId}`]; return n; });

  const addClass = (kind: PlanKind, g: Grade) => {
    const id = nextAddedId(overrides, kind, g), taken = new Set([...passedIds(plans[kind]), ...plans[kind].slots.filter((x) => x.result === "D").map((x) => x.courseId)]);
    const starter = ["psych", "yearbook", "online"].find((c) => !taken.has(c)) ?? "psych";
    setOverrides((o) => ({ ...o, [`${kind}:+${id}`]: starter }));
    setSelected({ kind, slotId: id });
  };
  const removeSlot = (kind: PlanKind, slotId: string) => {
    setOverrides((o) => {
      const n = { ...o };
      if (slotId.includes("-added-")) { delete n[`${kind}:+${slotId}`]; delete n[`${kind}:${slotId}`]; } else n[`${kind}:-${slotId}`] = "1";
      return n;
    });
    setSelected(null);
  };
  const restore = (kind: PlanKind) => setOverrides((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${kind}:-`))));
  const everyYear = (kind: PlanKind, variant: string) => {
    setOverrides((o) => {
      const n = { ...o };
      const base = applyEdits(bases[kind], o);
      let level = Math.max(0, ...base.slots.filter((x) => x.result && x.result !== "F" && new RegExp(`^${variant}\\d$`).test(x.courseId)).map((x) => Number(x.courseId.slice(-1))));
      for (const g of GRADES.filter((x) => x >= open)) {
        level = history ? Math.min(4, level + 1) : g - 8;
        const want = `${variant}${level}`;
        const rows = resolved(base, o).filter((r) => r.slot.grade === g);
        const have = rows.find((r) => new RegExp(`^${variant}\\d$`).test(r.course.id));
        if (have) { if (have.course.id !== want) n[`${kind}:${have.slot.id}`] = want; continue; }
        const free = rows.find((r) => r.slot.cat === "open" && !/^(band|choir|orch|theater|dance)\d$/.test(r.course.id));
        if (free) n[`${kind}:${free.slot.id}`] = want;
        else { const id = nextAddedId(n, kind, g); n[`${kind}:+${id}`] = want; }
      }
      return n;
    });
    setSelected(null);
  };

  const kinds: PlanKind[] = view === "compare" ? ["basic", "balanced", "rigor"] : [view];
  const current: PlanKind = view === "compare" ? planForWorkload(profile.workload) : view; // what popups open on
  const selPlan = selected ? plans[selected.kind] : null;
  const selSlot = selPlan?.slots.find((s) => s.id === selected?.slotId) ?? null;

  return (
    <div>
      {/* Header */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="eyebrow">{history ? `Your plan · ${history.grade}th grade now` : "Your 4-year blueprint · Grades 9–12"}</p>
          <h1 className="display mt-3 text-[48px] leading-[0.98] text-navy md:text-[76px]">
            {PATHWAYS[active].name}<span className="text-gold">.</span>
          </h1>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-slate2">{PATHWAYS[active].tagline} Click any course to swap it, check prerequisites or see how the pathway builds.</p>
        </div>
        <div className="flex flex-col justify-end gap-3 lg:col-span-5 lg:items-end">
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={onRetake}><RotateCcw size={14} /> Retake quiz</button>
            <button className="btn-ghost" onClick={onImport}><ImagePlus size={14} /> {imported ? "Replace my plan" : "Upload my plan"}</button>
            <button className="btn-ghost" onClick={() => setChanges(true)}>What I changed</button>
            <button className="btn-ghost" onClick={() => setGpa(true)}>GPA planner</button>
            <button className="btn-ghost" onClick={() => setSharing(true)}><Link2 size={14} /> Share link</button>
            <button className="btn-navy" onClick={() => setPrinting(true)}><Printer size={15} /> Export / Print</button>
          </div>
        </div>
      </div>

      {!history && profile.grade && (
        <div role="status" className="mt-8 flex flex-wrap items-center gap-3 rounded-[10px] bg-goldsoft p-4 text-[14px] text-ink">
          <p className="mr-auto max-w-[70ch]">Your class history isn&rsquo;t on this device, because it only saves in the browser where you typed it. Until you add it, this plan starts from 9th grade.</p>
          <button className="btn-navy !py-2 text-[13px]" onClick={onEditClasses}>Add my classes</button>
        </div>
      )}
      {history && <StillNeedPanel history={history} profile={profile} pathway={active} base={bases[current]} plan={plans[current]} overrides={overrides} onEdit={onEditClasses} />}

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
        <div role="tablist" aria-label="Plan option" className="relative inline-flex max-w-full overflow-x-auto rounded-full border border-line bg-white p-1">
          {([...(imported ? [["mine", "My plan"]] : []), ["basic", "Option A · Essentials"], ["balanced", "Option B · Balanced"], ["rigor", "Option C · High-Rigor"], ["compare", "Compare"]] as [View, string][]).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`relative z-10 rounded-full px-3 py-2 text-[13px] sm:px-4 font-semibold transition-colors ${view === v ? "text-white" : "text-slate2 hover:text-ink"}`}>
              {view === v && <motion.span layoutId="planpill" className="absolute inset-0 -z-10 rounded-full bg-navy" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              {label}
            </button>
          ))}
        </div>
        <p className="max-w-[56ch] text-[13px] leading-relaxed text-slate2">
          {view === "mine"
            ? "The classes from your upload. Click any course to swap, remove or add classes, then check the ledger and ask the advisor for a review."
            : view === "rigor"
            ? `The most challenging path. There is no Honors limit, so it puts the classes that matter most for your pathway first, like AP Calculus and AP sciences${profile.workload !== "light" ? ", plus a 7th class in grades 10–12" : ""}. The course catalog recommends at most 2–3 APs a year.`
            : view === "balanced"
              ? "A strong middle path: 3–4 Honors/AP classes a year in your strongest subjects, on a standard 6-class schedule."
              : view === "basic"
                ? "The essentials: meets MHHS graduation and UC/CSU A–G requirements with about 2 Honors/AP classes a year, MHHS's suggested load."
                : "Courses that differ between the plans are shown in bold; squares use the colour key."}
        </p>
      </div>

      <Legend focus={focus} setFocus={setFocus} />

      {view === "mine" && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[10px] border border-line bg-card p-4">
          <p className="mr-auto max-w-[60ch] text-[13.5px] leading-relaxed text-slate2">Built from your screenshot. Course names were matched to the 2026–27 list, so double-check anything marked custom.</p>
          <button className="btn-navy !py-2 text-[13px]" onClick={() => window.dispatchEvent(new CustomEvent("advisor:open", { detail: "Review my own plan (the uploaded one). What would you change, what is missing for graduation or A-G, and which clubs should I prioritize?" }))}><Sparkles size={14} /> Review it with the advisor</button>
          <button className="btn-ghost !py-2 text-[13px]" onClick={onClearImported}>Remove my plan</button>
        </div>
      )}

      {/* Body */}
      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_300px]">
        <div className="space-y-12">
          {view === "compare"
            ? <CompareTable plans={plans} overrides={overrides} />
            : kinds.map((k) => (
              <PlanGrid key={k} plan={plans[k]} overrides={overrides} profile={profile} focus={focus} onSelect={(id) => setSelected({ kind: k, slotId: id })} selectedId={selected?.kind === k ? selected.slotId : null} onAdd={(g) => addClass(k, g)} onRestore={() => restore(k)} removedCount={Object.keys(overrides).filter((x) => x.startsWith(`${k}:-`)).length} />
            ))}
          <PriorityPanel active={active} />
          <OutsidePanel from={open} profile={profile} outside={outside} setOutside={setOutside} />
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
            onSwap={(c) => swap(selPlan.kind, selSlot.id, c)} onReset={() => reset(selPlan.kind, selSlot.id)} onClose={() => setSelected(null)}
            onRemove={() => removeSlot(selPlan.kind, selSlot.id)} onEveryYear={(v) => everyYear(selPlan.kind, v)} />
        )}
      </AnimatePresence>
      {changes && <ChangesModal plans={plans} overrides={overrides} profile={profile} pathway={active} history={history} initial={view === "compare" || view === "mine" ? planForWorkload(profile.workload) : view} onClose={() => setChanges(false)} />}
      {gpa && <GpaModal plans={plans} overrides={overrides} initial={current} onClose={() => setGpa(false)} />}
      {sharing && <ShareModal plans={plans} overrides={overrides} profile={profile} initial={current} onClose={() => setSharing(false)} />}
      {printing && <PrintModal bases={bases} history={history} plans={plans} overrides={overrides} profile={profile} initial={current} onClose={() => setPrinting(false)} />}
    </div>
  );
}

/* ───────────────────────── Plan grid ───────────────────────── */

function PlanGrid({ plan, overrides, profile, onSelect, selectedId, focus, onAdd, onRestore, removedCount }: { plan: Plan; overrides: Record<string, string>; profile: Profile; onSelect: (id: string) => void; selectedId: string | null; focus: CatKey | null; onAdd: (g: Grade) => void; onRestore: () => void; removedCount: number }) {
  const rows = resolved(plan, overrides);
  return (
    <section aria-label={`${PLAN_NAME[plan.kind]} plan`}>
      <div className="blueprint rounded-[14px] border border-line bg-white/60 p-3 md:p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {GRADES.map((g) => {
            const st = gradeStats(plan, overrides, g);
            const prior = priorCourseIds(plan, overrides, g, profile);
            const locked = g <= (plan.lockedThrough ?? 0);
            const now = locked && rows.some((r) => r.slot.grade === g && r.slot.result === "now");
            return (
              <div key={g} className="rounded-[10px] bg-paper/90 p-3">
                <div className="mb-3 flex items-end justify-between border-b border-ink pb-2">
                  <span className="display text-[40px] leading-none text-navy">{g}<span className="ml-1 text-[14px] italic text-slate2">th</span></span>
                  <div className="text-right font-mono text-[11px] leading-tight text-slate2">
                    <div><span className="text-ink">{st.credits}</span> cr · {st.periods} cls</div>
                    <div className={st.over && !locked ? "font-semibold text-warn" : ""}>
                      {st.over && !locked && <AlertTriangle size={11} className="mr-1 inline -translate-y-px" aria-hidden />}
                      {st.cap === null || locked ? st.weighted : `${st.weighted}/${st.cap}`} H·AP
                    </div>
                  </div>
                </div>
                {locked && <p className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-slate2"><Lock size={12} aria-hidden />{now ? "Taking now" : st.periods ? "Finished" : "No classes entered"}</p>}
                {!locked && st.over && <p role="alert" className="mb-2 rounded-md bg-[#F7E5DF] px-2 py-1.5 text-[11.5px] leading-snug text-warn">That's more Honors/AP than this option is built around ({st.cap}). MHHS suggests about {SCHEDULE_RULES.maxWeightedPerYear} a year as a typical load.</p>}
                {!locked && st.manyAPs && <p role="status" className="mb-2 rounded-md bg-goldsoft px-2 py-1.5 text-[11.5px] leading-snug text-ink">{st.aps} APs this year. The course catalog recommends at most 2–3.</p>}
                {!locked && st.hardPair && <p role="status" className="mb-2 rounded-md bg-goldsoft px-2 py-1.5 text-[11.5px] leading-snug text-ink">AP Chemistry and AP Physics C in one year is a very heavy mix. Try splitting them up.</p>}
                {!locked && st.short > 0 && rows.some((r) => r.slot.grade === g) && <p role="alert" className="mb-2 rounded-md bg-[#F7E5DF] px-2 py-1.5 text-[11.5px] leading-snug text-warn">Only {st.periods} {st.periods === 1 ? "class" : "classes"} at school. MHHS requires 6, so add {st.short} more{st.outsideDay > 0 ? ", or ask your counselor if Delta can count this year" : ""}.</p>}
                <div className="space-y-2">
                  {rows.filter((r) => r.slot.grade === g).map(({ slot, course }) => slot.result && slot.result !== "hold" ? <DoneCard key={slot.id} slot={slot} course={course} dim={!!focus && catOf(slot.cat === "pathway", course.dept) !== focus} /> : (
                    <SlotCard key={slot.id} slot={slot} course={course} kind={plan.kind} dim={!!focus && catOf(slot.cat === "pathway", course.dept) !== focus}
                      unmet={slot.result !== "hold" && !prereqMet(course, prior)} selected={selectedId === slot.id} onClick={() => onSelect(slot.id)} />
                  ))}
                </div>
                {!locked && <button onClick={() => onAdd(g)} disabled={st.periods >= 7} className="mt-2 w-full rounded-[8px] border border-dashed border-line py-2 text-[12px] font-medium text-slate2 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40">
                  {st.periods >= 7 ? "7 classes — the maximum" : "+ Add a class"}
                </button>}
              </div>
            );
          })}
        </div>
      </div>
      {removedCount > 0 && <button onClick={onRestore} className="eyebrow mt-3 underline decoration-gold underline-offset-4 hover:text-ink">Restore {removedCount} removed {removedCount === 1 ? "class" : "classes"}</button>}
    </section>
  );
}

const RESULT_LABEL: Record<Result, string> = { C: "C or better", D: "D · no A–G", F: "Not passed · 0 cr", now: "Taking now" };
/** A class from a finished or current year. It can't be swapped here, only edited in the class history. */
function DoneCard({ slot, course, dim }: { slot: Slot; course: Course; dim: boolean }) {
  const cat = CATS[catOf(slot.cat === "pathway", course.dept)];
  const bad = slot.result === "F" || slot.result === "D";
  return (
    <div className="relative rounded-[8px] border border-line bg-white py-2 pl-3.5 pr-3" style={{ opacity: dim ? 0.3 : 1 }}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-[5px] rounded-l-[8px]" style={{ background: cat.color, opacity: 0.5 }} />
      <div className="flex items-start justify-between gap-2 text-[13.5px] font-semibold leading-snug text-ink">{course.name}<WeightTag w={course.weight} /></div>
      <p className={`mt-0.5 text-[12px] ${bad ? "font-semibold text-warn" : "text-slate2"}`}>{RESULT_LABEL[slot.result as Result]}</p>
    </div>
  );
}

function Legend({ focus, setFocus }: { focus: CatKey | null; setFocus: (c: CatKey | null) => void }) {
  return (
    <div className="mt-6" role="group" aria-label="Colour key — click to highlight a subject">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="eyebrow mr-1">Colour key</span>
        {CAT_ORDER.map((c) => (
          <button key={c} onClick={() => setFocus(focus === c ? null : c)} aria-pressed={focus === c}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] transition-colors ${focus === c ? "border-ink bg-white text-ink" : "border-line bg-white text-slate2 hover:border-ink"}`}>
            <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CATS[c].color }} />{CATS[c].label}
          </button>
        ))}
        {focus && <button onClick={() => setFocus(null)} className="eyebrow ml-1 underline underline-offset-4">Clear</button>}
      </div>
    </div>
  );
}

function WeightTag({ w }: { w: Course["weight"] }) {
  if (w === "regular") return null;
  return <span className="rounded-[3px] bg-gold px-1.5 py-[1px] font-mono text-[10px] font-semibold text-navy">{w === "ap" ? "AP" : "H"}</span>;
}

function SlotCard({ slot, course, unmet, selected, onClick, kind, dim }: { slot: Slot; course: Course; unmet: boolean; selected: boolean; onClick: () => void; kind: PlanKind; dim: boolean }) {
  const x = useSpring(useMotionValue(0), { stiffness: 300, damping: 20 });
  const y = useSpring(useMotionValue(0), { stiffness: 300, damping: 20 });
  const isPath = slot.cat === "pathway";
  const cat = CATS[catOf(isPath, course.dept)];
  const agKeys = Object.keys(course.ag).join("").toUpperCase();
  return (
    <motion.button
      layout layoutId={`slot-${slot.id}`} style={{ x, y, background: cat.soft, opacity: dim ? 0.3 : 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set(((e.clientX - r.left) / r.width - 0.5) * 6); y.set(((e.clientY - r.top) / r.height - 0.5) * 4); }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
      whileTap={{ scale: 0.985 }}
      onClick={onClick} aria-label={`Grade ${slot.grade} ${slot.label}: ${classLabel(slot, course)}. Open details`}
      className={`group relative block w-full rounded-[8px] border py-2.5 pl-3.5 pr-3 text-left transition-colors hover:border-ink ${selected ? "border-navy ring-1 ring-navy" : "border-line"}`}
    >
      <span role="tooltip" className="no-print pointer-events-none absolute inset-x-0 bottom-full z-40 mb-1.5 hidden rounded-[8px] bg-navy px-3 py-2 text-[12px] font-normal leading-snug text-white shadow-lg group-hover:block group-focus-visible:block">{course.desc}</span>
      <span aria-hidden className="absolute inset-y-0 left-0 w-[5px] rounded-l-[8px]" style={{ background: cat.color, printColorAdjust: "exact" }} />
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
      {course.source && <span className="mt-1 inline-block rounded-[3px] bg-royal px-1.5 py-[1px] font-mono text-[10px] font-semibold uppercase text-white">{course.source === "dual" ? "Delta · on campus" : "Delta · frees a period"}</span>}
      <motion.div key={course.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
        className="mt-1 text-[14px] font-semibold leading-snug text-ink">{classLabel(slot, course)}</motion.div>
      <div className="mt-1.5 flex gap-3 font-mono text-[10.5px] text-slate2">
        {slot.result === "hold" ? <span className="text-warn">Credits not counted yet</span> : <span>{sumCredits(course)} cr</span>}{slot.result !== "hold" && agKeys && <span>A–G {agKeys}</span>}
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
      {a.outside && <p className="mt-3 rounded-md bg-goldsoft px-2.5 py-2 text-[11.5px] leading-snug text-ink">World language credit assumed from <b>{a.outside.language}</b> studied outside school. Confirm with your counselor how MHHS and UC/CSU will recognize it.</p>}
      {a.danceWaiver && <p className="mt-3 rounded-md bg-goldsoft px-2.5 py-2 text-[11.5px] leading-snug text-ink">Dance only covers your second PE year if you pass the FITNESSGRAM test and get a PE waiver approved first. See your counselor.</p>}
      <p className="mt-4 text-[11.5px] leading-relaxed text-slate2">{SCHEDULE_RULES.minGradeWhy} Weighted GPA: an A in Honors/AP = {SCHEDULE_RULES.gpa.weighted.toFixed(1)}; regular = {SCHEDULE_RULES.gpa.regular.toFixed(1)}.</p>
    </div>
  );
}

/* ───────────────────────── Compare ───────────────────────── */

function CompareTable({ plans, overrides }: { plans: Record<PlanKind, Plan>; overrides: Record<string, string> }) {
  const cols = (["basic", "balanced", "rigor"] as const).map((k) => resolved(plans[k], overrides));
  const head = ["A · Essentials", "B · Balanced", "C · High-Rigor"];
  return (
    <div className="overflow-x-auto rounded-[12px] border border-line bg-card">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-[48px_1fr_1fr_1fr] border-b border-ink bg-paper text-[12px]">
          <div className="p-3" />
          {head.map((h) => <div key={h} className="p-3 font-semibold text-navy">{h}</div>)}
        </div>
        {GRADES.map((g) => {
          const lists = cols.map((c) => c.filter((r) => r.slot.grade === g));
          const sets = lists.map((l) => new Set(l.map((r) => r.course.id)));
          return (
            <motion.div key={g} layout className="grid grid-cols-[48px_1fr_1fr_1fr] border-b border-line last:border-b-0">
              <div className="display p-3 text-[30px] leading-none text-navy">{g}</div>
              {lists.map((list, idx) => (
                <ul key={idx} className="space-y-1.5 border-l border-line p-3">
                  {list.map(({ slot, course }) => {
                    const diff = sets.some((st) => !st.has(course.id)); // not in every option
                    return (
                      <li key={slot.id} className="flex items-start gap-2 text-[13px] leading-snug">
                        <span aria-hidden className="mt-[6px] h-2 w-2 shrink-0 rounded-[2px]" style={{ background: CATS[catOf(slot.cat === "pathway", course.dept)].color, opacity: diff ? 1 : 0.45 }} />
                        <span className={diff ? "font-semibold" : "text-slate2"}>{classLabel(slot, course)}</span>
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
    </div>
  );
}

function PriorityPanel({ active }: { active: PathwayId }) {
  const p = PRIORITIES[active];
  if (!p) return null;
  const Names = ({ ids }: { ids: string[] }) => <>{ids.map((id) => <li key={id} className="flex items-center gap-2 text-[14px]">{COURSES[id].name}<WeightTag w={COURSES[id].weight} /></li>)}</>;
  return (
    <section aria-labelledby="prio" className="rounded-[14px] border border-line bg-card p-6">
      <p className="eyebrow">{p.source}</p>
      <h2 id="prio" className="display mt-2 text-[32px] leading-tight text-navy">Which hard classes matter most?</h2>
      <p className="mt-2 max-w-[60ch] text-[14px] text-slate2">You don&apos;t need every AP. This is one student&apos;s advice, not a school rule.</p>
      <div className="mt-5 grid gap-6 sm:grid-cols-3">
        <div><h3 className="text-[14px] font-semibold text-navy">Take these first</h3><ul className="mt-2 space-y-1.5"><Names ids={p.essential} /></ul></div>
        {p.depends.length > 0 && <div><h3 className="text-[14px] font-semibold text-navy">Depends on your goal</h3><ul className="mt-2 space-y-2.5">
          {p.depends.map((d) => <li key={d.when} className="text-[14px]">{d.ids.map((id) => COURSES[id].name).join(", ")}<span className="block text-[12.5px] text-slate2">{d.when}</span></li>)}
        </ul></div>}
        {p.nice.length > 0 && <div><h3 className="text-[14px] font-semibold text-navy">Nice to have</h3><ul className="mt-2 space-y-1.5"><Names ids={p.nice} /></ul></div>}
      </div>
      <ul className="mt-5 space-y-2 border-t border-line pt-4 text-[14px] leading-relaxed">
        {p.tips.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />{t}</li>)}
      </ul>
    </section>
  );
}

function InsightsPanel({ profile }: { profile: Profile }) {
  const ins = analyzeBackground(profile.background ?? "");
  const ask = (p: string) => window.dispatchEvent(new CustomEvent("advisor:open", { detail: p }));
  const lang = profile.language === "other" ? profile.languageOther?.trim() : "";
  const covered = profile.language === "done" ? profile.languageOther?.trim() || "a world language" : "";
  return (
    <section aria-labelledby="read" className="rounded-[14px] border border-line bg-card p-6">
      <p className="eyebrow">Advisor&apos;s read</p>
      <h2 id="read" className="display mt-2 text-[32px] leading-tight text-navy">How your answers shaped this plan</h2>
      {ins.bullets.length === 0 && !lang && !covered && <p className="mt-3 text-[14px] text-slate2">Add what you already do or have achieved (retake the quiz) and it will appear here, shaping your pathway ranking, clubs and tips.</p>}
      <ul className="mt-4 space-y-2 text-[14px] leading-relaxed">
        {ins.bullets.map((b) => <li key={b} className="flex gap-2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />{b}</li>)}
        {lang && <li className="flex gap-2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />You chose {lang} as your world language: it&apos;s planned as a 3-year sequence. Ask your counselor whether MHHS offers it or how a proficiency assessment or online option could count for UC/CSU.</li>}
        {covered && <li className="flex gap-2"><span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />You already have {covered} covered outside school, so we freed those class slots for other courses. Ask your counselor how MHHS and UC/CSU will recognize it — often a proficiency exam or documented coursework.</li>}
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

function CourseDrawer({ plan, slot, overrides, profile, onSwap, onReset, onClose, onRemove, onEveryYear }: {
  plan: Plan; slot: Slot; overrides: Record<string, string>; profile: Profile; onSwap: (id: string) => void; onReset: () => void; onClose: () => void; onRemove: () => void; onEveryYear: (variant: string) => void;
}) {
  const course = courseOf(overrides[`${plan.kind}:${slot.id}`] ?? slot.courseId);
  const cat = CATS[catOf(slot.cat === "pathway", course.dept)];
  const variant = /^(band|choir|orch|theater|dance)\d$/.test(course.id) ? course.id.replace(/\d$/, "") : null;
  const overridden = `${plan.kind}:${slot.id}` in overrides;
  const prior = priorCourseIds(plan, overrides, slot.grade, profile);
  const met = prereqMet(course, prior);
  const options = optionsFor(slot, plan, overrides, profile);
  const pathway = PATHWAYS[plan.pathway];
  const isPath = slot.cat === "pathway";
  const held = slot.result === "hold" && course.id === slot.courseId;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Drawn on the page body, like the other pop-ups, so the site header can't cover the title and Close button
  return createPortal(
    <>
      <motion.div className="no-print fixed inset-0 z-40 bg-ink/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden />
      <motion.aside role="dialog" aria-modal="true" aria-label={`${course.name} details`}
        className="no-print fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-paper shadow-[-20px_0_60px_-30px_rgba(20,20,19,.35)] sm:w-[470px]"
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}>
        <div className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div>
            <p className="eyebrow flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: cat.color }} />Grade {slot.grade} · {cat.label}{slot.seventh ? " · 7th class" : ""}</p>
            <h2 className="display mt-2 text-[34px] leading-[1.05] text-navy">{held ? classLabel(slot, course) : course.name}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-white hover:border-ink"><X size={16} /></button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto p-5">
          {held && <p className="rounded-[10px] bg-[#F7E5DF] p-3.5 text-[14px] leading-relaxed text-ink">You need this class, but our course list doesn&rsquo;t offer it in {slot.grade}th grade. We held the spot so it isn&rsquo;t forgotten. Ask your counselor if and how you can {slot.label === "Retake" ? "make it up" : "fit it in"}. Its credits aren&rsquo;t counted yet.</p>}
          <p className="text-[15px] leading-relaxed text-ink">{course.desc}</p>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line text-[12.5px]">
            {[
              ["Credits", held ? "Not counted yet" : `${sumCredits(course)}`],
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
                  const picked = plan.slots.find((x) => x.cat === "pathway" && x.grade === s.grade);
                  const c = picked ? courseOf(overrides[`${plan.kind}:${picked.id}`] ?? picked.courseId) : null;
                  return (
                    <li key={s.grade} className="relative">
                      <span className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full border ${here ? "border-gold bg-gold" : s.grade < slot.grade ? "border-navy bg-navy" : "border-line bg-paper"}`} />
                      <p className="eyebrow">Grade {s.grade} · {s.tier}{s.tier === "Capstone" && pathway.cte ? " · Pathway completer" : ""}</p>
                      <p className={`text-[14px] ${here ? "font-semibold text-ink" : "text-slate2"}`}>{c ? c.name : s.grade <= (plan.lockedThrough ?? 0) ? "Not taken" : plan.lockedThrough ? "Not in this plan" : "(removed from your plan)"}</p>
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

          <EditTools slot={slot} plan={plan} overrides={overrides} profile={profile} onSwap={onSwap} />

          {variant && (
            <div className="rounded-[10px] border border-line bg-card p-4">
              <p className="eyebrow">Keep going</p>
              <button className="btn-ghost mt-2" onClick={() => onEveryYear(variant)}>Take {PERFORMING_VARIANTS[variant]} every year ({plan.lockedThrough ? "the years left" : "grades 9–12"})</button>
              <p className="mt-2 text-[12px] leading-relaxed text-slate2">Uses open elective slots first and adds a class in any year with no free slot. Remove another class if that makes a year too heavy.</p>
            </div>
          )}

          {slot.courseId.startsWith("d_") || slot.courseId.startsWith("dual_") || slot.id.includes("-outside-") || course.source
            ? <p className="text-[12.5px] leading-snug text-slate2">This is a Delta class. To change it, use the &ldquo;Take Delta College classes?&rdquo; section below the plan.</p>
            : <button onClick={onRemove} className="text-[13px] text-warn underline underline-offset-4 hover:no-underline">Remove this class from my plan</button>}
        </div>
      </motion.aside>
    </>,
    document.body
  );
}

/* ───────────────────────── Edit tools: browse any course / custom course ───────────────────────── */

function EditTools({ slot, plan, overrides, profile, onSwap }: { slot: Slot; plan: Plan; overrides: Record<string, string>; profile: Profile; onSwap: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [dept, setDept] = useState<Dept>("elective");
  const [weight, setWeight] = useState<Course["weight"]>("regular");
  const [ag, setAg] = useState<AGArea | "">("g");
  const [credits, setCredits] = useState(10);
  const prior = priorCourseIds(plan, overrides, slot.grade, profile);
  const done = passedIds(plan);
  const all = Object.values(COURSES).filter((c) => !c.source && !done.has(c.id) && c.grades.includes(slot.grade) && c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);

  return (
    <div className="space-y-3">
      <details className="rounded-[10px] border border-line bg-card p-4">
        <summary className="cursor-pointer text-[13px] font-semibold">Browse every course for grade {slot.grade}</summary>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses…" aria-label="Search courses" className="mt-3 w-full rounded-full border border-line bg-paper px-4 py-2 text-[13px] outline-none focus:border-navy" />
        <ul className="mt-3 max-h-[260px] space-y-1.5 overflow-y-auto">
          {all.map((c) => (
            <li key={c.id}>
              <button onClick={() => onSwap(c.id)} className="flex w-full items-center justify-between gap-2 rounded-[6px] border border-line px-3 py-2 text-left text-[13px] hover:border-ink">
                <span className="flex items-center gap-2"><span aria-hidden className="h-2 w-2 rounded-[2px]" style={{ background: CATS[catOf(false, c.dept)].color }} />{c.name}</span>
                {!prereqMet(c, prior) && <span className="font-mono text-[10px] text-warn">prereq?</span>}
              </button>
            </li>
          ))}
          {all.length === 0 && <li className="text-[12.5px] text-slate2">No match — add it as a custom course below.</li>}
        </ul>
      </details>

      <details className="rounded-[10px] border border-line bg-card p-4">
        <summary className="cursor-pointer text-[13px] font-semibold">Add a custom course</summary>
        <p className="mt-2 text-[12px] leading-relaxed text-slate2">For a course that isn&apos;t listed — a dual-enrollment class, an online course or something your counselor suggested.</p>
        <div className="mt-3 grid gap-2">
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="Course name" aria-label="Course name" className="rounded-[8px] border border-line bg-paper px-3 py-2 text-[13px] outline-none focus:border-navy" />
          <div className="grid grid-cols-2 gap-2">
            <select value={dept} onChange={(e) => { const d = e.target.value as Dept; setDept(d); setAg(({ english: "b", math: "c", science: "d", history: "a", language: "e", vapa: "f", elective: "g" } as Record<string, AGArea>)[d] ?? ""); }} aria-label="Subject area" className="rounded-[8px] border border-line bg-paper px-2 py-2 text-[13px]">
              {(Object.keys(DEPT_LABEL) as Dept[]).map((d) => <option key={d} value={d}>{DEPT_LABEL[d]}</option>)}
            </select>
            <select value={weight} onChange={(e) => setWeight(e.target.value as Course["weight"])} aria-label="Weight" className="rounded-[8px] border border-line bg-paper px-2 py-2 text-[13px]">
              <option value="regular">Regular (4.0)</option><option value="honors">Honors (5.0)</option><option value="ap">AP (5.0)</option>
            </select>
            <select value={ag} onChange={(e) => setAg(e.target.value as AGArea | "")} aria-label="A–G area" className="rounded-[8px] border border-line bg-paper px-2 py-2 text-[13px]">
              <option value="">Not A–G</option>{AG_AREAS.map((a) => <option key={a.id} value={a.id}>A–G ({a.id}) {a.name}</option>)}
            </select>
            <select value={credits} onChange={(e) => setCredits(Number(e.target.value))} aria-label="Credits" className="rounded-[8px] border border-line bg-paper px-2 py-2 text-[13px]">
              <option value={10}>10 credits (year)</option><option value={5}>5 credits (semester)</option>
            </select>
          </div>
          <button className="btn-navy justify-center" disabled={name.trim().length < 2} onClick={() => onSwap(encodeCustom({ name: name.trim(), dept, weight, ag, credits }))}>Use this course</button>
        </div>
      </details>
    </div>
  );
}
