"use client";
import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { COURSES, DELTA_OPTIONS, DeltaOption, LANGUAGE_ACADEMIES, OUTSIDE_RULES, OUTSIDE_STEPS } from "@/data/mhhsData";
import type { OutsideState, Profile } from "@/lib/planner";

type Set = (v: OutsideState | ((p: OutsideState) => OutsideState)) => void;

export default function OutsidePanel({ outside, setOutside, from = 9 }: { /** first grade still to plan */ from?: number; profile: Profile; outside: OutsideState; setOutside: Set }) {
  const [extra, setExtra] = useState("");
  const list = (kind: DeltaOption["kind"]) => DELTA_OPTIONS.filter((o) => o.kind === kind && (!o.replaces || Math.max(...COURSES[o.replaces[0]].grades) >= from));
  const on = (id: string) => outside.ids.includes(id);

  const toggle = (o: DeltaOption) => setOutside((p) => {
    if (p.ids.includes(o.id)) return { ...p, ids: p.ids.filter((x) => x !== o.id) };
    const rival = DELTA_OPTIONS.filter((x) => o.group && x.group === o.group && x.id !== o.id).map((x) => x.id); // one way per class
    return { ...p, grades: o.electiveDept && (p.grades[o.id] ?? 11) < from ? { ...p.grades, [o.id]: from } : p.grades, ids: [...p.ids.filter((x) => !rival.includes(x)), o.id] };
  });
  const setGrade = (id: string, g: number) => setOutside((p) => ({ ...p, grades: { ...p.grades, [id]: g } }));
  const addExtra = () => { const t = extra.trim().slice(0, 50); if (t && outside.extras.length < 8) setOutside((p) => ({ ...p, extras: [...p.extras, t] })); setExtra(""); };

  const Row = ({ o }: { o: DeltaOption }) => (
    <li>
      <button onClick={() => toggle(o)} aria-pressed={on(o.id)}
        className={`flex w-full items-start gap-3 rounded-[10px] border p-3 text-left transition-colors ${on(o.id) ? "border-navy bg-navy text-white" : "border-line bg-white hover:border-ink"}`}>
        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${on(o.id) ? "border-gold bg-gold text-navy" : "border-line text-transparent"}`}><Check size={12} strokeWidth={3} /></span>
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold leading-snug">{o.title}</span>
          <span className={`block font-mono text-[11px] ${on(o.id) ? "text-white/75" : "text-slate2"}`}>{o.code}</span>
          <span className={`mt-1 block text-[12px] ${on(o.id) ? "text-white/80" : "text-slate2"}`}>{o.when}{o.note ? ` · ${o.note}` : ""}</span>
        </span>
      </button>
      {o.electiveDept && on(o.id) && (
        <label className="mt-1.5 flex items-center gap-2 pl-8 text-[12.5px] text-slate2">Add it in grade
          <select value={outside.grades[o.id] ?? 11} onChange={(e) => setGrade(o.id, Number(e.target.value))} className="rounded-[6px] border border-line bg-white px-2 py-1 text-ink">
            {[9, 10, 11, 12].filter((g) => g >= from).map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      )}
    </li>
  );

  return (
    <section aria-labelledby="delta" className="rounded-[16px] border border-line bg-card p-5 md:p-7">
      <p className="eyebrow">Optional · talk to your counselor first</p>
      <h2 id="delta" className="display mt-2 text-[34px] leading-[1.02] text-navy md:text-[48px]">Take Delta College classes? <span className="italic text-royal">Add them here.</span></h2>
      <p className="mt-2 max-w-[56ch] text-[14.5px] text-slate2">Pick what you plan to take (or already took). Your plans update right away.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-[12px] bg-[#EEF5FC] p-4">
          <p className="text-[28px]" aria-hidden>🔁</p>
          <h3 className="display text-[24px] leading-tight text-navy">Swap a required class</h3>
          <p className="mt-1 text-[13px] text-slate2">Take it at Delta, skip it at MHHS. Frees a period.</p>
          <ul className="mt-3 space-y-2">{list("articulated").map((o) => <Row key={o.id} o={o} />)}</ul>
        </div>

        <div className="rounded-[12px] bg-[#EEF5FC] p-4">
          <p className="text-[28px]" aria-hidden>🏫</p>
          <h3 className="display text-[24px] leading-tight text-navy">Take it at MHHS</h3>
          <p className="mt-1 text-[13px] text-slate2">Dual enrollment: Delta classes taught on campus, new in 2026–27.</p>
          <ul className="mt-3 space-y-2">{list("dual").map((o) => <Row key={o.id} o={o} />)}</ul>
        </div>

        <div className="rounded-[12px] bg-[#EEF5FC] p-4">
          <p className="text-[28px]" aria-hidden>🎓</p>
          <h3 className="display text-[24px] leading-tight text-navy">Just for college credit</h3>
          <p className="mt-1 text-[13px] text-slate2">Any Delta class you&rsquo;re curious about. It doesn&rsquo;t replace an MHHS class.</p>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); addExtra(); }}>
            <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. Intro to Business" aria-label="College class name"
              className="min-w-0 flex-1 rounded-[8px] border border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-navy" />
            <button className="btn-navy !px-3 !py-2" aria-label="Add class"><Plus size={16} /></button>
          </form>
          <ul className="mt-3 flex flex-wrap gap-2">
            {outside.extras.map((x, i) => (
              <li key={`${x}-${i}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-[13px]">{x}
                <button aria-label={`Remove ${x}`} onClick={() => setOutside((p) => ({ ...p, extras: p.extras.filter((_, j) => j !== i) }))}><X size={12} /></button></li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] leading-snug text-slate2">UC and CSU see these on your application. Private and out-of-state colleges only count classes put on your MHHS transcript.</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h3 className="eyebrow">How to sign up</h3>
          <ol className="mt-3 grid gap-2 sm:grid-cols-3">
            {OUTSIDE_STEPS.map((t, i) => (
              <li key={t} className="rounded-[10px] border border-line bg-white p-3 text-[13px] leading-snug"><span className="display mr-1 text-[26px] text-gold">{i + 1}</span>{t}</li>
            ))}
          </ol>
          <ul className="mt-4 space-y-1.5 text-[13px] text-slate2">
            {OUTSIDE_RULES.map((r) => <li key={r} className="flex gap-2"><span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-royal" />{r}</li>)}
          </ul>
          <p className="mt-3 text-[12px] text-slate2">Delta classes on your MHHS transcript count on the 5.0 scale. One Delta semester = one MHHS year-long class. Dates change each term, so check with your counselor.</p>
        </div>

        <div className="space-y-3">
          <div className="rounded-[12px] border border-line bg-white p-4">
            <p className="text-[22px]" aria-hidden>🚀</p>
            <h3 className="text-[15px] font-semibold text-navy">Mustang Early College Pathway</h3>
            <p className="mt-1 text-[13px] leading-snug text-slate2">A Delta + MHHS program: earn college credit, and work toward the IGETC transfer pattern or an associate degree while in high school. You keep at least a 5-period day and take at least 2 Delta classes each semester. Ask your counselor how to apply.</p>
          </div>
          <div className="rounded-[12px] border border-line bg-white p-4">
            <p className="text-[22px]" aria-hidden>🌍</p>
            <h3 className="text-[15px] font-semibold text-navy">Language already learned elsewhere?</h3>
            <p className="mt-1 text-[13px] leading-snug text-slate2">Approved language academies ({LANGUAGE_ACADEMIES.join(", ")}) can go on your transcript from 7th grade on. If you take MHHS language through level 2, you can&rsquo;t add one later. Choose &ldquo;Already covered outside school&rdquo; in the quiz.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
