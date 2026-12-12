"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { CLUB_STEPS, CONSTITUTION_TEMPLATE, SERVICE_HOURS_NOTES, Grade, PATHWAYS, PATHWAY_ORDER, PLAYBOOKS, PathwayId } from "@/data/mhhsData";
import { Profile, topPathways } from "@/lib/planner";
import { useStored } from "@/lib/useStored";

export default function ClubGuide({ profile, pathway }: { profile: Profile | null; pathway: PathwayId | null }) {
  const [done, setDone] = useStored<Record<string, boolean>>("mr:club-checks", {});
  const [pick, setPick] = useState<PathwayId>(pathway ?? (profile ? topPathways(profile)[0] : "cs"));
  const [copied, setCopied] = useState(false);
  const total = CLUB_STEPS.reduce((a, s) => a + s.checklist.length, 0);
  const n = Object.values(done).filter(Boolean).length;
  const book = PLAYBOOKS[pick];

  const copy = async () => { try { await navigator.clipboard.writeText(CONSTITUTION_TEMPLATE); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* blocked */ } };

  return (
    <div>
      <p className="eyebrow">Student guide</p>
      <h1 className="display mt-3 max-w-[16ch] text-[48px] leading-[0.98] text-navy md:text-[84px]">Start something <span className="italic text-gold">worth joining</span>.</h1>

      <div className="mt-14 grid gap-12 lg:grid-cols-[260px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow">Your progress</p>
          <p className="display mt-2 text-[64px] leading-none text-navy">{n}<span className="text-[24px] text-slate2"> / {total}</span></p>
          <div className="mt-3 h-[3px] bg-line"><motion.div className="h-full bg-gold" animate={{ width: `${(n / total) * 100}%` }} /></div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-slate2">Based on the MHHS Club Handbook. Forms and deadlines change yearly — get the current versions from ASB Leadership.</p>
        </aside>

        <ol className="border-t-2 border-ink">
          {CLUB_STEPS.map((s, i) => (
            <li key={s.title} className="grid gap-4 border-b border-line py-8 md:grid-cols-[72px_1fr]">
              <span className="display text-[56px] leading-none text-gold">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="display text-[30px] leading-tight text-navy">{s.title}</h2>
                <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-slate2">{s.body}</p>
                <ul className="mt-4 space-y-2">
                  {s.checklist.map((c) => {
                    const k = `${i}:${c}`;
                    return (
                      <li key={k}>
                        <label className="flex cursor-pointer items-start gap-3 text-[14px]">
                          <input type="checkbox" className="peer sr-only" checked={!!done[k]} onChange={() => setDone((d) => ({ ...d, [k]: !d[k] }))} />
                          <span className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[4px] border border-line bg-white text-transparent peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-navy"><Check size={12} strokeWidth={3} /></span>
                          <span className={done[k] ? "text-slate2 line-through decoration-gold" : ""}>{c}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                {i === 3 && (
                  <div className="mt-5 rounded-[10px] border border-line bg-card p-4">
                    <div className="mb-2 flex items-center justify-between"><span className="eyebrow">One-page constitution starter</span>
                      <button onClick={copy} className="btn-ghost !px-3 !py-1.5 text-[12px]"><Copy size={12} /> {copied ? "Copied" : "Copy"}</button></div>
                    <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-ink">{CONSTITUTION_TEMPLATE}</pre>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>

      <section className="mt-20 rounded-[12px] border border-line bg-card p-6" aria-labelledby="svc">
        <h2 id="svc" className="display text-[30px] leading-tight text-navy">Service hours: what counts</h2>
        <ul className="mt-3 space-y-2 text-[14px] leading-snug">
          {SERVICE_HOURS_NOTES.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold" />{x}</li>)}
        </ul>
        <p className="mt-3 text-[12.5px] text-slate2">Summarized from the school's guidelines; ask your counselor or advisor to confirm before you log hours.</p>
      </section>

      <section className="mt-20" aria-labelledby="exp">
        <h2 id="exp" className="display text-[44px] leading-none text-navy md:text-[64px]">Gain real experience</h2>
        <p className="mt-3 max-w-[60ch] text-[15px] text-slate2">Underclassmen can start building a track record now. Pick a pathway.</p>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Pathway">
          {PATHWAY_ORDER.map((p) => <button key={p} className="chip" aria-pressed={pick === p} onClick={() => setPick(p)}>{PATHWAYS[p].name}</button>)}
        </div>

        <motion.div key={pick} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid gap-px overflow-hidden rounded-[12px] border border-line bg-line md:grid-cols-2">
          {([["Certifications & credentials", book.certs], ["Volunteering & community", book.community], ["Competitions", book.competitions], ["College credit & Early College", book.college]] as [string, string[]][]).map(([t, items]) => (
            <div key={t} className="bg-card p-5">
              <h3 className="eyebrow">{t}</h3>
              <ul className="mt-3 space-y-2 text-[14px] leading-snug">{items.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold" />{x}</li>)}</ul>
            </div>
          ))}
        </motion.div>

        <ol className="mt-6 grid gap-4 md:grid-cols-4">
          {([9, 10, 11, 12] as Grade[]).map((g) => (
            <li key={g} className="border-t-2 border-ink pt-3">
              <span className="display text-[40px] leading-none text-navy">{g}</span>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate2">{book.byGrade[g]}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 max-w-[70ch] text-[12.5px] leading-relaxed text-slate2">
          Certifications shown are typical for each field — ask your teacher which ones your course actually prepares you for. For Early College and Mustang Online options, your counselor can tell you what&apos;s open to you and how the credit transfers.
        </p>
      </section>
    </div>
  );
}
