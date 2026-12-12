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
  const canNext = chosen.length > 0 || step.id === "subjects" || step.id === "careers" || step.id === "vibe";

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
    language: a.language[0], creative: a.creative[0], vibe: a.vibe,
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
            <motion.div className="absolute inset-0 origin-left bg-navy" initial={false} animate={{ scaleX: n <= i ? 1 : 0 }} transition={{ type: "spring", stiffness: 260, damping: 32 }} />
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
          : <button onClick={() => go(1)} disabled={!canNext} className="btn-navy disabled:opacity-40">{chosen.length === 0 && step.multi ? "Skip" : "Continue"} <ArrowRight size={16} /></button>}
      </div>
    </section>
  );
}
