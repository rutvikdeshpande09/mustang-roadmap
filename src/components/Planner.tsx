"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { GRAD_REQS, PATHWAYS, SCHEDULE_RULES } from "@/data/mhhsData";
import { Grade, PathwayId } from "@/data/mhhsData";
import { History, historyLanguage, keepEdits } from "@/lib/history";
import { EMPTY_PROFILE, ImportedPlan, OutsideState, Profile, guessPathway, scorePathways } from "@/lib/planner";
import Quiz from "./Quiz";
import PlanView from "./PlanView";
import ImportPlan from "./ImportPlan";
import ClassHistory, { GradeStep } from "./ClassHistory";

interface Props {
  profile: Profile | null; setProfile: (p: Profile | null) => void;
  overrides: Record<string, string>; setOverrides: (v: Record<string, string> | ((p: Record<string, string>) => Record<string, string>)) => void;
  pathway: PathwayId | null; setPathway: (p: PathwayId | null) => void; goTo: (t: "activities") => void;
  history: History | null; setHistory: (v: History | null) => void;
  imported: ImportedPlan | null; setImported: (v: ImportedPlan | null) => void;
  outside: OutsideState; setOutside: (v: OutsideState | ((p: OutsideState) => OutsideState)) => void;
}

export default function Planner({ profile, setProfile, overrides, setOverrides, pathway, setPathway, goTo, history, setHistory, imported, setImported, outside, setOutside }: Props) {
  const [mode, setMode] = useState<"auto" | "grade" | "classes" | "quiz" | "results" | "import">("auto");
  const [grade, setGrade] = useState<Grade | 8>(8);
  const [toQuiz, setToQuiz] = useState(true); // after the class steps: on to the quiz, or straight back to the plan
  const show = (m: typeof mode) => { setMode(m); window.scrollTo({ top: 0 }); };
  const start = () => { setToQuiz(true); show("grade"); };
  const editClasses = () => { setToQuiz(false); if (history) { setGrade(history.grade); show("classes"); } else show("grade"); };

  if (mode === "import")
    return <ImportPlan onCancel={() => setMode("auto")} onBuild={(rows) => {
      setImported(rows);
      setOverrides((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith("mine:"))));
      if (!profile) { setProfile(EMPTY_PROFILE); const g = guessPathway(rows); if (g) setPathway(g); }
      setMode("auto");
      window.scrollTo({ top: 0 });
    }} />;
  if (mode === "grade")
    return <GradeStep initial={history?.grade ?? profile?.grade ?? (profile ? 8 : null)} onCancel={() => show("auto")} onPick={(g) => { setGrade(g); show(g === 8 ? "quiz" : "classes"); }} />;
  if (mode === "classes" && grade !== 8)
    return <ClassHistory grade={grade} initial={history} onBack={() => show("grade")} onDone={(h) => {
      setHistory(h);
      setOverrides((o) => keepEdits(o, h));
      const answered = !!profile && (profile.subjects.length > 0 || profile.careers.length > 0 || !!profile.grade);
      if (profile) setProfile({ ...profile, grade: h.grade });
      show(toQuiz || !answered ? "quiz" : "auto");
    }} />;
  if (mode === "quiz") {
    const older = grade === 8 ? null : history; // incoming 9th graders get the full quiz, unchanged
    const lang = historyLanguage(older);
    return <Quiz initial={profile} skip={older ? ["math", ...(lang ? ["language"] : [])] : []} onCancel={() => setMode("auto")} onComplete={(p) => {
      if (older) setProfile({ ...p, grade: older.grade, math: "m1", language: lang ?? p.language }); else { setProfile({ ...p, grade: undefined }); setHistory(null); }
      setOverrides({}); setPathway(null); setMode("results");
    }} />;
  }
  if (mode === "results" && profile) return <Results profile={profile} onContinue={() => setMode("auto")} />;
  if (profile) return <PlanView profile={profile} overrides={overrides} setOverrides={setOverrides} pathway={pathway} setPathway={setPathway} goTo={goTo} onRetake={start} history={history} onEditClasses={editClasses} imported={imported} outside={outside} setOutside={setOutside} onImport={() => setMode("import")} onClearImported={() => { setImported(null); setOverrides((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith("mine:")))); }} />;
  return <Intro onStart={start} onImport={() => setMode("import")} />;
}

/* ───────────────────────── Intro ───────────────────────── */

function Intro({ onStart, onImport }: { onStart: () => void; onImport: () => void }) {
  const facts: [string, string][] = [
    ["230", "credits to graduate"],
    ["6", "classes a day (a 7th is optional)"],
    ["C", "grade you need to count for college (A–G)"],
    ["3", "plans: Essentials, Balanced, High-Rigor"],
  ];
  return (
    <div>
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="eyebrow">For every MHHS student, incoming 9th to 12th grade</motion.p>
          <h1 className="display mt-5 text-[60px] leading-[0.94] text-navy md:text-[112px]">
            <motion.span className="block" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>Four years,</motion.span>
            <motion.span className="block italic text-gold" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}>planned</motion.span>
            <motion.span className="block" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}>on purpose.</motion.span>
          </h1>
          <ol className="mt-8 grid max-w-[560px] grid-cols-3 gap-3" aria-label="How it works">
            {([["👆", "Pick your grade", "Then a few questions"], ["🗺️", "Get 3 plans", "For the years you have left"], ["✏️", "Make it yours", "Swap any class"]] as const).map(([e, t, sub], i) => (
              <li key={t} className="rounded-[14px] border border-line bg-white/80 p-4 text-center">
                <span aria-hidden className="block text-[34px] leading-none">{e}</span>
                <span className="mt-2 block text-[15px] font-semibold leading-tight text-navy">{i + 1}. {t}</span>
                <span className="mt-0.5 block text-[12px] text-slate2">{sub}</span>
              </li>
            ))}
          </ol>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button className="btn-navy text-[15px]" onClick={onStart}>Start with your grade <ArrowRight size={16} /></button>
            <button className="btn-ghost text-[15px]" onClick={onImport}>I already have a plan: upload it</button>
            <span className="eyebrow">About 2 to 5 minutes</span>
          </div>
        </div>

        <div className="lg:col-span-5 lg:pt-6">
          <div className="border-t-[3px] border-royal">
            {facts.map(([n, t], i) => (
              <motion.div key={n} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.07 }}
                className="grid grid-cols-[130px_1fr] items-baseline gap-4 border-b border-line py-5">
                <span className="display text-[52px] leading-none text-navy">{n}</span>
                <span className="text-[14px] leading-snug text-slate2">{t}</span>
              </motion.div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-slate2">{SCHEDULE_RULES.weightedNote}</p>
        </div>
      </div>

      <section className="mt-24" aria-labelledby="rules">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h2 id="rules" className="display text-[40px] leading-none text-navy">Graduation vs. A–G</h2>
          <p className="eyebrow">Two checklists. Meet both.</p>
        </div>
        <ul className="rounded-[12px] border border-line bg-card md:hidden">
          {GRAD_REQS.map((r) => (
            <li key={r.id} className="border-b border-line p-4 last:border-0">
              <p className="font-semibold">{r.label}</p>
              <p className="mt-1.5 font-mono text-[12px] text-slate2"><span className="text-ink">Graduation:</span> {r.grad}</p>
              <p className="mt-0.5 font-mono text-[12px] text-slate2"><span className="text-ink">A–G:</span> {r.ag}</p>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-[12px] border border-line bg-card md:block">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-ink bg-paper font-mono text-[11px] uppercase tracking-[0.12em] text-slate2">
                <th className="p-4 font-medium">Subject</th><th className="p-4 font-medium">MHHS graduation</th><th className="p-4 font-medium">UC / CSU A–G</th>
              </tr>
            </thead>
            <tbody>
              {GRAD_REQS.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <th scope="row" className="p-4 font-semibold text-ink">{r.label}</th>
                  <td className="p-4 font-mono text-[12.5px] text-slate2">{r.grad}</td>
                  <td className="p-4 font-mono text-[12.5px] text-slate2">{r.ag}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────── Results interstitial ───────────────────────── */

function Results({ profile, onContinue }: { profile: Profile; onContinue: () => void }) {
  const scores = scorePathways(profile);
  const top = scores.filter((s) => s.score > 0).slice(0, 3);
  const max = Math.max(1, top[0]?.score ?? 1);
  return (
    <section className="mx-auto max-w-[980px]" aria-labelledby="res">
      <p className="eyebrow">Your matches</p>
      <h2 id="res" className="display mt-3 text-[48px] leading-[1] text-navy md:text-[80px]">
        {top.length ? <>Start with <span className="italic text-gold">{PATHWAYS[top[0].id].name}</span>.</> : <>Start broad, <span className="italic text-gold">stay curious</span>.</>}
      </h2>
      <motion.ul className="mt-10 border-t border-ink" initial="hide" animate="show" variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 0.2 } } }}>
        {(top.length ? top : scores.slice(0, 0)).map((s, i) => (
          <motion.li key={s.id} variants={{ hide: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }} className="grid grid-cols-[48px_1fr] gap-4 border-b border-line py-6 md:grid-cols-[64px_1fr_220px]">
            <span className="display text-[44px] leading-none text-slate2">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h3 className="display text-[30px] leading-tight text-navy">{PATHWAYS[s.id].name}</h3>
              <p className="mt-1 text-[14px] text-slate2">{PATHWAYS[s.id].tagline}</p>
            </div>
            <div className="col-span-2 flex items-center md:col-span-1">
              <div className="h-[3px] w-full bg-line"><motion.div className="h-full bg-gold" initial={{ width: 0 }} animate={{ width: `${(s.score / max) * 100}%` }} transition={{ delay: 0.5 + i * 0.12, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} /></div>
            </div>
          </motion.li>
        ))}
      </motion.ul>
      {!top.length && <p className="mt-8 max-w-[56ch] text-slate2">You didn&apos;t pick a favorite yet — that&apos;s fine. We&apos;ll use the academic Humanities track as a flexible default; switch pathways any time.</p>}
      <p className="mt-6 text-[13px] text-slate2">You can switch to any pathway on the next screen — these are suggestions, not a commitment.</p>
      <button className="btn-navy mt-8" onClick={onContinue}>See my plans <ArrowRight size={16} /></button>
    </section>
  );
}
