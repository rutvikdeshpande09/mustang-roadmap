"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { QUIZ } from "@/data/mhhsData";
import { EMPTY_PROFILE, Profile } from "@/lib/planner";

type Answers = Record<string, string[]>;

/** Picture for each answer, keyed "question.answer" (8th graders read pictures faster than sentences). */
const ICON: Record<string, string> = {
  "subjects.bio": "🧬", "subjects.code": "💻", "subjects.build": "🛠️", "subjects.biz": "💼", "subjects.food": "🍳", "subjects.media": "🎬", "subjects.perform": "🎭", "subjects.words": "📚",
  "careers.med": "🩺", "careers.soft": "🤖", "careers.eng": "📐", "careers.ent": "📈", "careers.chef": "👩‍🍳", "careers.create": "🎨", "careers.artist": "🎵", "careers.law": "⚖️", "careers.unsure": "🤷",
  "math.m1": "1️⃣", "math.m2": "2️⃣",
  "workload.light": "🌤️", "workload.steady": "🚀", "workload.heavy": "🏆",
  "language.spanish": "🇪🇸", "language.french": "🇫🇷", "language.chinese": "🇨🇳", "language.other": "🌍", "language.done": "✅",
  "creative.art": "🖌️", "creative.band": "🎺", "creative.choir": "🎤", "creative.orch": "🎻", "creative.theater": "🎭", "creative.dance": "💃",
  "vibe.compete": "🏅", "vibe.serve": "🤝", "vibe.lead": "📣", "vibe.build": "🔧", "vibe.create": "✨", "vibe.sport": "⚽",
};

export default function Quiz({ onComplete, onCancel, initial, skip = [] }: { onComplete: (p: Profile) => void; onCancel: () => void; initial: Profile | null; /** questions a current student's classes already answer */ skip?: string[] }) {
  const STEPS = QUIZ.filter((q) => !skip.includes(q.id));
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [other, setOther] = useState(initial?.languageOther ?? "");
  const [bg, setBg] = useState(initial?.background ?? "");
  const [dancePE, setDancePE] = useState(!!initial?.dancePE);
  const [a, setA] = useState<Answers>(() => {
    const p = initial ?? EMPTY_PROFILE;
    return {
      subjects: initial ? p.subjects : [], careers: initial ? p.careers : [], math: [p.math], workload: [p.workload],
      language: [p.language], creative: [p.creative], vibe: initial ? p.vibe : [],
    };
  });
  const step = STEPS[i];
  const chosen = a[step.id] ?? [];
  const last = i === STEPS.length - 1;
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
    dancePE: a.creative[0] === "dance" && dancePE,
  });

  return (
    <section aria-labelledby="quiz-title" className="mx-auto max-w-[980px]">
      <div className="mb-10 flex items-center justify-between">
        <button onClick={onCancel} className="eyebrow hover:text-ink">← Exit quiz</button>
        <p className="font-mono text-[14px] uppercase tracking-[0.1em] text-slate2">Question <span className="text-[18px] font-semibold text-navy">{i + 1}</span> of {STEPS.length}</p>
      </div>

      <div className="mb-12 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1}>
        {STEPS.map((q, n) => (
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
          <h2 id="quiz-title" className="display max-w-[18ch] text-[40px] leading-[1.02] text-navy md:text-[60px]">{step.title}</h2>
          <div className="mt-6 inline-flex flex-wrap items-center gap-3 rounded-[14px] bg-[#E3F1FC] px-5 py-3.5 text-[19px] font-semibold text-navy md:text-[22px]" role="note">
            <span aria-hidden className="text-[26px]">{step.text ? "✍️" : "👆"}</span>
            <span>
              {step.text ? "Type a few things. Or just press Skip."
                : step.multi ? `Tap up to ${step.max}. You can pick fewer.`
                : "Tap ONE answer."}
            </span>
            {step.multi && !step.text && <span className="rounded-full bg-white px-3 py-0.5 font-mono text-[15px]">{chosen.length} of {step.max}</span>}
          </div>
          {step.hint && !step.text && <p className="mt-3 max-w-[60ch] text-[16px] leading-snug text-slate2">{step.hint}</p>}
          {step.text && <p className="mt-3 max-w-[60ch] text-[16px] leading-snug text-slate2">Clubs, sports, hobbies, awards, instruments, languages you speak. It helps us match clubs and give advice.</p>}

          {showOther && (
            <div className="mt-6">
              <label htmlFor="lang-other" className="eyebrow">{step.doneId && chosen.includes(step.doneId) ? "Which language, and how did you learn it?" : "Which language?"}</label>
              <input id="lang-other" value={other} onChange={(e) => setOther(e.target.value.slice(0, 40))} placeholder={step.doneId && chosen.includes(step.doneId) ? "e.g. Kannada (weekend school)" : "e.g. Punjabi"}
                className="mt-2 block w-full max-w-[420px] rounded-[10px] border border-navy bg-white px-4 py-3 text-[15px] outline-none" />
              <p className="mt-2 max-w-[60ch] text-[12.5px] text-slate2">{step.doneId && chosen.includes(step.doneId) ? "We'll free that class time. MHHS accepts approved language academies (Tamil, Telugu, Kannada, Hindi, Arabic, Punjabi). Ask your counselor to confirm yours counts." : "We'll plan 3 years for it. MHHS teaches Spanish, French and Chinese, so ask your counselor how another language can count."}</p>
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
                  className={`group relative flex min-h-[112px] flex-col justify-between rounded-[12px] border bg-card p-4 text-left transition-colors ${on ? "border-navy bg-navy text-white" : "border-line hover:border-ink"} ${blocked ? "opacity-40" : ""}`}
                >
                  {ICON[`${step.id}.${o.id}`] && <span aria-hidden className="mb-2 text-[30px] leading-none">{ICON[`${step.id}.${o.id}`]}</span>}
                  <span className="text-[17px] font-semibold leading-snug">{o.label}</span>
                  {o.sub && <span className={`mt-2 text-[12.5px] leading-snug ${on ? "text-white/75" : "text-slate2"}`}>{o.sub}</span>}
                  <span className={`absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full border transition-colors ${on ? "border-gold bg-gold text-navy" : "border-line text-transparent"}`}>
                    <Check size={12} strokeWidth={3} />
                  </span>
                </motion.button>
              );
            })}
          </motion.div>
          {step.id === "creative" && chosen.includes("dance") && (
            <label className="mt-6 flex max-w-[620px] cursor-pointer items-start gap-3 rounded-[12px] border border-navy bg-white p-4">
              <input type="checkbox" checked={dancePE} onChange={(e) => setDancePE(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-navy" />
              <span className="text-[16px] font-semibold text-navy">Use dance for my second year of PE too
                <span className="mt-1 block text-[13.5px] font-normal leading-snug text-slate2">One class covers both, so you get room for another class. You need to pass the FITNESSGRAM test and get a PE waiver approved by your counselor first.</span>
              </span>
            </label>
          )}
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
