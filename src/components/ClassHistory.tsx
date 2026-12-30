"use client";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Lock, Plus, X } from "lucide-react";
import { CATS, COURSES, Course, Grade, catOf } from "@/data/mhhsData";
import { Result, courseOf, encodeCustom, matchCourseName } from "@/lib/planner";
import { History, unfinishedYear } from "@/lib/history";
import ImportPlan from "./ImportPlan";

const GRADES: Grade[] = [9, 10, 11, 12];
const MAX = 8;
type Draft = { g: Grade; id: string; r?: Result }[];
const OPTIONS = Object.values(COURSES).filter((c) => !c.id.startsWith("xlang")).sort((a, b) => a.name.localeCompare(b.name));
/** One-tap classes most students take that year. Everything else is in the search. */
const COMMON: Record<Grade, string[]> = {
  9: ["eng9", "eng9h", "math1", "math2h", "bio", "bioh", "globalhealth", "pe1", "spanish1"],
  10: ["eng10", "eng10h", "math2", "math2h", "math3h", "chem", "chemh", "wh", "apwh", "pe2", "spanish1", "spanish2"],
  11: ["eng11", "aplang", "math3", "math3h", "precalc", "physics", "earth", "ush", "apush", "spanish2", "spanish3"],
  12: ["eng12", "aplit", "math3", "precalc", "stats", "govecon", "apgov", "adulting", "earth"],
};
const WAS: [Result, string][] = [["C", "C or better"], ["D", "D"], ["F", "Not passed"]];
export const ordinal = (g: number) => `${g}th`;

/* ───────── Step 1: what grade are you in? ───────── */

export function GradeStep({ initial, onPick, onCancel }: { initial: Grade | 8 | null; onPick: (g: Grade | 8) => void; onCancel: () => void }) {
  const list: [Grade | 8, string, string][] = [
    [8, "Incoming 9th", "I start high school next. A short quiz builds my plan."],
    [9, "9th grade", "I'm a freshman now."], [10, "10th grade", "I'm a sophomore now."], [11, "11th grade", "I'm a junior now."], [12, "12th grade", "I'm a senior now."],
  ];
  return (
    <section aria-labelledby="grade-title" className="mx-auto max-w-[980px]">
      <button onClick={onCancel} className="eyebrow mb-10 hover:text-ink">← Back</button>
      <h1 id="grade-title" className="display max-w-[18ch] text-[40px] leading-[1.02] text-navy md:text-[60px]">What grade are you in?</h1>
      <p className="mt-4 max-w-[56ch] text-[16px] leading-relaxed text-slate2">If you&rsquo;ve started high school, we&rsquo;ll ask which classes you&rsquo;ve taken and plan only the years you have left.</p>
      <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {list.map(([g, label, sub]) => (
          <button key={g} onClick={() => onPick(g)} aria-current={initial === g ? "true" : undefined}
            className={`flex min-h-[84px] items-center gap-4 rounded-[12px] border bg-card p-4 text-left transition-colors hover:border-ink sm:min-h-[168px] sm:flex-col sm:items-start sm:justify-between ${initial === g ? "border-navy ring-1 ring-navy" : "border-line"}`}>
            <span aria-hidden className="display w-[52px] shrink-0 text-[48px] leading-none text-gold sm:w-auto">{g === 8 ? "→" : g}</span>
            <span><span className="block text-[17px] font-semibold leading-snug text-navy">{label}</span><span className="mt-1 block text-[13px] leading-snug text-slate2">{sub}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ───────── Steps 2 and 3: classes, then how each finished one went ───────── */

export default function ClassHistory({ grade, initial, onDone, onBack }: { grade: Grade; initial: History | null; onDone: (h: History) => void; onBack: () => void }) {
  const [step, setStep] = useState<"classes" | "results" | "photo">("classes");
  // Classes that were "this year" last time are finished once the grade moves up, so they need a result
  const [rows, setRows] = useState<Draft>(() => (initial?.rows ?? []).filter((r) => r.g <= grade).map((r) => ({ g: r.g, id: r.id, r: r.g < grade && r.r !== "now" ? r.r : undefined })));
  const [fewer, setFewer] = useState<number | undefined>(initial?.grade === grade ? initial.fewer : undefined);
  const nowCount = rows.filter((r) => r.g === grade).length;
  const part = unfinishedYear({ grade, rows: rows.map((r) => ({ g: r.g, id: r.id, r: "now" })) });
  const shown = GRADES.filter((g) => g <= grade);
  const finished = rows.filter((r) => r.g < grade);
  const emptyPast = shown.filter((g) => g < grade && !rows.some((r) => r.g === g));

  const go = (s: typeof step) => { setStep(s); window.scrollTo({ top: 0 }); };
  const finish = () => onDone({ grade, fewer: fewer === nowCount ? fewer : undefined, rows: rows.map((r) => ({ g: r.g, id: r.id, r: r.g === grade ? "now" : r.r ?? "C" })) });

  if (step === "photo")
    return <ImportPlan grades={shown} onCancel={() => go("classes")} onBuild={(plan) => {
      // a year we couldn't read keeps what was typed
      setRows((old) => shown.flatMap((g) => {
        const read = Array.from(new Set(plan[g] ?? [])).slice(0, MAX);
        return read.length ? read.map((id) => ({ g, id, r: old.find((o) => o.g === g && o.id === id)?.r })) : old.filter((o) => o.g === g);
      }));
      go("classes");
    }} />;

  if (step === "results") {
    const open = finished.filter((r) => !r.r).length;
    const set = (row: Draft[number], r: Result) => setRows((rs) => rs.map((x) => (x === row ? { ...x, r } : x)));
    return (
      <section aria-labelledby="res-title" className="mx-auto max-w-[860px]">
        <button onClick={() => go("classes")} className="btn-ghost mb-8 !px-3 !py-1.5 text-[13px]"><ArrowLeft size={14} /> Back to classes</button>
        <p className="eyebrow">Step 3 · How they went</p>
        <h1 id="res-title" className="display mt-3 text-[40px] leading-[1.02] text-navy md:text-[60px]">How did each class go?</h1>
        <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-slate2">Why it matters: <b className="text-ink">a D earns graduation credit but doesn&rsquo;t count for A&ndash;G</b>, the classes UC and CSU require. A class you didn&rsquo;t pass earns no credit.</p>
        <p className="mt-2 max-w-[60ch] text-[13.5px] text-slate2">If your two semesters were different, pick the lower one and ask your counselor what counted.</p>
        <Private />
        <button className="btn-ghost mt-6" disabled={!open} onClick={() => setRows((rs) => rs.map((r) => (r.g < grade && !r.r ? { ...r, r: "C" } : r)))}><Check size={14} /> Mark {open === finished.length ? "all" : "the rest"} C or better</button>
        <div className="mt-6 space-y-6">
          {shown.filter((g) => rows.some((r) => r.g === g && g < grade)).map((g) => (
            <section key={g} aria-label={`${ordinal(g)} grade results`} className="rounded-[12px] border border-line bg-card">
              <h2 className="display border-b border-line px-4 py-2.5 text-[24px] text-navy">{ordinal(g)} grade</h2>
              <ul className="divide-y divide-line">
                {rows.filter((r) => r.g === g).map((r) => {
                  const name = courseOf(r.id).name;
                  return (
                    <li key={r.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-[15px] font-semibold leading-snug">{name}</span>
                      <div role="radiogroup" aria-label={`Result in ${name}`} className="grid shrink-0 grid-cols-[1.4fr_.7fr_1.3fr] gap-1.5 sm:w-[330px]">
                        {WAS.map(([v, label]) => (
                          <label key={v} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-[8px] border px-2 text-center text-[13.5px] font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-royal ${r.r === v ? "border-navy bg-navy text-white" : "border-line bg-white text-slate2 hover:border-ink"}`}>
                            <input type="radio" className="sr-only" name={`${g}-${r.id}`} checked={r.r === v} onChange={() => set(r, v)} />{label}
                          </label>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <button className="btn-navy text-[15px] disabled:opacity-40" disabled={open > 0} onClick={finish}>Continue <ArrowRight size={16} /></button>
          {open > 0 && <p role="status" className="text-[13.5px] text-slate2">{open} {open === 1 ? "class" : "classes"} left to mark.</p>}
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="cls-title" className="mx-auto max-w-[860px]">
      <button onClick={onBack} className="btn-ghost mb-8 !px-3 !py-1.5 text-[13px]"><ArrowLeft size={14} /> Back</button>
      <p className="eyebrow">Step 2 · Your classes</p>
      <h1 id="cls-title" className="display mt-3 text-[40px] leading-[1.02] text-navy md:text-[60px]">{grade === 9 ? "What are you taking now?" : "Which classes have you taken?"}</h1>
      <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-slate2">Type a class and pick it from the list, or tap a common one. Your transcript in Aeries has the exact names.</p>
      <Private />
      <button className="btn-ghost mt-6" onClick={() => go("photo")}><ImagePlus size={15} /> Read them from a screenshot</button>
      <div className="mt-6 space-y-6">
        {shown.map((g) => (
          <YearEditor key={g} g={g} now={g === grade} ids={rows.filter((r) => r.g === g).map((r) => r.id)}
            onAdd={(id) => setRows((rs) => (rs.some((r) => r.g === g && r.id === id) || rs.filter((r) => r.g === g).length >= MAX ? rs : [...rs, { g, id }]))}
            onRemove={(id) => setRows((rs) => rs.filter((r) => !(r.g === g && r.id === id)))} canSkip={grade > 9} />
        ))}
      </div>
      {emptyPast.length > 0 && <p role="status" className="mt-6 rounded-[10px] bg-goldsoft px-4 py-3 text-[14px] text-ink">No classes yet for {emptyPast.map((g) => `${ordinal(g)} grade`).join(" and ")}. We&rsquo;ll count those years as 0 credits until you add them.</p>}
      {rows.length > 0 && part && (
        <div className="mt-6 rounded-[10px] bg-goldsoft px-4 py-3 text-[14.5px] text-ink">
          {fewer !== nowCount && <p role="status">{part.text}{nowCount === 0 && grade > 9 && " Haven't picked them yet? Leave it blank and we'll suggest them."}</p>}
          {nowCount > 0 && <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-medium"><input type="checkbox" className="h-5 w-5 accent-navy" checked={fewer === nowCount} onChange={(e) => setFewer(e.target.checked ? nowCount : undefined)} />I&rsquo;m only taking {nowCount} {nowCount === 1 ? "class" : "classes"} this year</label>}
        </div>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button className="btn-navy text-[15px] disabled:opacity-40" disabled={!rows.length} onClick={() => (finished.length ? go("results") : finish())}>Continue <ArrowRight size={16} /></button>
        {rows.length > 0 && <button className="btn-ghost" onClick={() => setRows([])}>Clear all</button>}
      </div>
    </section>
  );
}

function Private() {
  return <p className="mt-4 flex items-start gap-2 text-[13.5px] leading-snug text-navy"><Lock size={15} className="mt-0.5 shrink-0" aria-hidden />Your results stay in this browser. They&rsquo;re never in a share link, your account or the AI advisor.</p>;
}

function YearEditor({ g, now, ids, onAdd, onRemove, canSkip }: { g: Grade; now: boolean; ids: string[]; onAdd: (id: string) => void; onRemove: (id: string) => void; canSkip: boolean }) {
  const [q, setQ] = useState("");
  const full = ids.length >= MAX;
  const text = q.trim();
  const found = useMemo(() => {
    if (text.length < 2) return [];
    const words = text.toLowerCase().split(/\s+/);
    const hit = OPTIONS.filter((c) => { const n = `${c.name} ${c.num ?? ""}`.toLowerCase(); return words.every((w) => n.includes(w)); })
      .sort((a, b) => Number(b.grades.includes(g)) - Number(a.grades.includes(g)) || Number(!!a.source) - Number(!!b.source));
    const best = matchCourseName(text, g);
    const guess = best ? [COURSES[best]] : []; // a loose guess (like "apush") only leads if it also matches what was typed
    return Array.from(new Set(best && hit.includes(COURSES[best]) ? [...guess, ...hit] : [...hit, ...guess])).filter((c) => !ids.includes(c.id)).slice(0, 6);
  }, [text, g, ids]);
  const add = (id: string) => { onAdd(id); setQ(""); };
  const common = COMMON[g].filter((id) => !ids.includes(id));
  const Dot = ({ c }: { c: Course }) => <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: CATS[catOf(!!c.pathway, c.dept)].color }} />;

  return (
    <section aria-label={`${ordinal(g)} grade classes`} className="rounded-[12px] border border-line bg-card">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-2.5">
        <h2 className="display text-[24px] text-navy">{ordinal(g)} grade</h2>
        <p className="font-mono text-[12px] text-slate2">{now ? "Taking now" : "Finished"} · {ids.length} {ids.length === 1 ? "class" : "classes"}</p>
      </div>
      {ids.length > 0 && (
        <ul className="divide-y divide-line">
          {ids.map((id) => { const c = courseOf(id); return (
            <li key={id} className="flex items-center gap-3 px-4 py-1.5">
              <Dot c={c} /><span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">{c.name}{id.startsWith("custom:") && <span className="block text-[12px] font-normal text-slate2">Not in our course list, so it counts as an elective only. Ask your counselor what it covers.</span>}</span>
              <button aria-label={`Remove ${c.name}`} onClick={() => onRemove(id)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate2 hover:text-ink"><X size={16} /></button>
            </li>); })}
        </ul>
      )}
      <div className="p-4">
        {full ? <p className="text-[13.5px] text-slate2">That&rsquo;s {MAX} classes, the most we can list for one year.</p> : (<>
          <form onSubmit={(e) => { e.preventDefault(); if (found[0]) add(found[0].id); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a class, like Chemistry" aria-label={`Search classes for ${ordinal(g)} grade`} autoComplete="off" enterKeyHint="done"
              className="w-full rounded-[10px] border border-line bg-paper px-4 py-3 text-[16px] outline-none focus:border-navy" />
          </form>
          {text.length >= 2 && (
            <ul className="mt-2 overflow-hidden rounded-[10px] border border-line" aria-label="Matching classes">
              {found.map((c) => <li key={c.id} className="border-b border-line last:border-0"><button onClick={() => add(c.id)} className="flex min-h-[44px] w-full items-center gap-3 bg-white px-4 py-2 text-left text-[15px] hover:bg-paper"><Dot c={c} />{c.name}</button></li>)}
              <li><button onClick={() => add(encodeCustom({ name: text, dept: "elective", weight: "regular", ag: "", credits: 10 }))} className="min-h-[44px] w-full bg-paper px-4 py-2 text-left text-[13.5px] text-slate2 hover:text-ink">Not listed? Add &ldquo;{text}&rdquo; as it is</button></li>
            </ul>
          )}
          {text.length < 2 && common.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Common ${ordinal(g)} grade classes`}>
              {common.map((id) => <button key={id} className="chip min-h-[40px]" onClick={() => add(id)}><Plus size={12} className="mr-1" aria-hidden />{COURSES[id].name}</button>)}
            </div>
          )}
        </>)}
        {now && canSkip && !ids.length && <p className="mt-3 text-[13.5px] text-slate2">Haven&rsquo;t picked this year&rsquo;s classes yet? Leave this blank and we&rsquo;ll suggest them.</p>}
      </div>
    </section>
  );
}
