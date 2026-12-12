"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { QUIZ } from "@/data/mhhsData";
import { EMPTY_PROFILE, Profile } from "@/lib/planner";

type Answers = Record<string, string[]>;

export default function Quiz({ onComplete, onCancel, initial }: { onComplete: (p: Profile) => void; onCancel: () => void; initial: Profile | null }) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [other, setOther] = useState(initial?.languageOther ?? "");
  const [bg, setBg] = useState(initial?.background ?? "");
  const [a, setA] = useState<Answers>(() => {
    const p = initial ?? EMPTY_PROFILE;
    return {
      subjects: initial ? p.subjects : [], careers: initial ? p.careers : [], math: [p.math], workload: [p.workload],
      language: [p.language], creative: [p.creative], vibe: initial ? p.vibe : [],
    };
  });
  const step = QUIZ[i];
  const chosen = a[step.id] ?? [];
  const last = i === QUIZ.length - 1;
  const showOther = !!((step.otherId && chosen.includes(step.otherId)) || (step.doneId && chosen.includes(step.doneId)));
  const needsOther = showOther && other.trim().length < 2;
  const canNext = !needsOther && (chosen.length > 0 || step.text || step.id === "subjects" || step.id === "careers" || step.id === "vibe");

  const toggle = (id: string) => {
    setA((prev) => {
      const cur = prev[step.id] ?? [];
      if (!step.multi) return { ...prev, [step.id]: [id] };
      if (cur.includes(id)) return { ...prev, [step.id]: cur.filter((x) => x !== id) };
      if (step.max && cur.length >= step.max) return prev;
      return { ...prev, [step.id]: [...cur, id] };
    });
  };
  const go = (d: number) => { setDir(d); setI((n) => n + d); };
  const finish = () => onComplete({
    subjects: a.subjects, careers: a.careers, math: a.math[0], workload: a.workload[0],
    language: a.language[0], languageOther: other.trim().slice(0, 40), background: bg.trim().slice(0, 1200), creative: a.creative[0], vibe: a.vibe,
  });

  return (
    <section aria-labelledby="quiz-title" className="mx-auto max-w-[980px]">
      <div className="mb-10 flex items-center justify-between">
        <button onClick={onCancel} className="eyebrow hover:text-ink">← Exit quiz</button>
        <p className="eyebrow">Question <span className="text-ink">{String(i + 1).padStart(2, "0")}</span> / {String(QUIZ.length).padStart(2, "0")}</p>
      </div>

      <div className="mb-12 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={QUIZ.length} aria-valuenow={i + 1}>
        {QUIZ.map((q, n) => (
          <div key={q.id} className="relative h-[3px] flex-1 overflow-hidden bg-line">
            <motion.div className="absolute inset-0 origin-left bg-royal" initial={false} animate={{ scaleX: n <= i ? 1 : 0 }} transition={{ type: "spring", stiffness: 260, damping: 32 }} />
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step.id} custom={dir}
          initial={{ opacity: 0, x: dir * 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -36 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 id="quiz-title" className="display max-w-[16ch] text-[44px] leading-[1.02] text-navy md:text-[68px]">{step.title}</h2>
          <p className="mt-4 text-[15px] text-slate2">{step.hint}{step.multi && <span className="ml-2 font-mono text-[12px]">{chosen.length}/{step.max}</span>}</p>

          {showOther && (
            <div className="mt-6">
              <label htmlFor="lang-other" className="eyebrow">{step.doneId && chosen.includes(step.doneId) ? "Which language, and how did you learn it?" : "Which language?"}</label>
              <input id="lang-other" value={other} onChange={(e) => setOther(e.target.value.slice(0, 40))} placeholder={step.doneId && chosen.includes(step.doneId) ? "e.g. Kannada (weekend school)" : "e.g. Punjabi"}
                className="mt-2 block w-full max-w-[420px] rounded-[10px] border border-navy bg-white px-4 py-3 text-[15px] outline-none" />
              <p className="mt-2 max-w-[60ch] text-[12.5px] text-slate2">{step.doneId && chosen.includes(step.doneId) ? "We'll free those class slots for other courses and mark your language as provisional credit. Ask your counselor how MHHS and UC/CSU recognize it (often a proficiency exam or transcript)." : "We'll plan a 3-year slot for it. Ask your counselor whether MHHS offers it or whether a proficiency assessment or online option can count."}</p>
            </div>
          )}
          {step.text && (
            <div className="mt-8">
              <label htmlFor="bg" className="sr-only">What you already do or have achieved</label>
              <textarea id="bg" value={bg} onChange={(e) => setBg(e.target.value.slice(0, 1200))} rows={7}
                placeholder="e.g. I play violin and compete in math club, volunteered at a food bank, built a Scratch game, captain of my 8th grade soccer team…"
                className="block w-full rounded-[10px] border border-line bg-white p-4 text-[15px] leading-relaxed outline-none focus:border-navy" />
              <p className="mt-2 flex justify-between font-mono text-[11px] text-slate2"><span>Don&apos;t include your full name, address or phone number.</span><span>{bg.length}/1200</span></p>
            </div>
          )}
          <motion.div
            className={`mt-9 grid gap-3 ${step.options.length > 4 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-3"}`}
            initial="hide" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}
            role={step.multi ? "group" : "radiogroup"} aria-labelledby="quiz-title"
          >
            {step.options.map((o) => {
              const on = chosen.includes(o.id);
              const blocked = step.multi && !on && !!step.max && chosen.length >= step.max;
              return (
                <motion.button
                  key={o.id} variants={{ hide: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                  whileTap={{ scale: 0.985 }} onClick={() => toggle(o.id)}
                  role={step.multi ? "checkbox" : "radio"} aria-checked={on} aria-disabled={blocked}
                  className={`group relative flex min-h-[92px] flex-col justify-between rounded-[10px] border bg-card p-4 text-left transition-colors ${on ? "border-navy bg-navy text-white" : "border-line hover:border-ink"} ${blocked ? "opacity-40" : ""}`}
                >
                  <span className="text-[15px] font-semibold leading-snug">{o.label}</span>
                  {o.sub && <span className={`mt-2 text-[12.5px] leading-snug ${on ? "text-white/75" : "text-slate2"}`}>{o.sub}</span>}
                  <span className={`absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full border transition-colors ${on ? "border-gold bg-gold text-navy" : "border-line text-transparent"}`}>
                    <Check size={12} strokeWidth={3} />
                  </span>
                </motion.button>
              );
            })}
          </motion.div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-12 flex items-center justify-between">
        <button onClick={() => go(-1)} disabled={i === 0} className="btn-ghost disabled:invisible"><ArrowLeft size={16} /> Back</button>
        {last
          ? <button onClick={finish} className="btn-navy">Build my plans <ArrowRight size={16} /></button>
          : <button onClick={() => go(1)} disabled={!canNext} className="btn-navy disabled:opacity-40">{(step.text ? !bg.trim() : step.multi && chosen.length === 0) ? "Skip" : "Continue"} <ArrowRight size={16} /></button>}
      </div>
    </section>
  );
}
