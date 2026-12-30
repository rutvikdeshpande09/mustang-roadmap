"use client";
import { AlertTriangle, Check, Pencil } from "lucide-react";
import { GRAD_REQS, PathwayId, SCHEDULE_RULES } from "@/data/mhhsData";
import { Plan, Profile } from "@/lib/planner";
import { FULL_YEAR, Fit, History, Need, fitOf, lostToD, makeUps, stillNeed, unfinishedYear } from "@/lib/history";

const lower = (list: Need[]) => list.map((n) => `${n.label.replace(/^[A-G] · /, "")} (${n.left})`).join(", ");
/** The plain verdict: does everything left fit in the years left? `base` is the suggested plan, before the student's own changes. */
export function verdict(base: Fit, now: Fit, yearsLeft: number, history: History): { ok: boolean; unsure?: boolean; title: string; body: string } {
  const when = yearsLeft === 0 ? "with this year's classes" : "in the time you have left";
  const missing = (f: Fit, l: Need[]) => [lower(l), ...f.ask.filter(() => !l.length).map((m) => m.name)].filter(Boolean).join(", ");
  const held = base.ask.filter((m) => m.held).map((m) => `${m.name} in ${m.when}th grade`).join(", ");
  const hold = held ? ` We held a spot for ${held}: confirm it with your counselor.` : "";
  // Classes that haven't been entered yet could cover this much, so don't call it a gap until they're in
  const entered = unfinishedYear(history)?.entered ?? 0;
  const spare = entered ? FULL_YEAR - entered : 0;
  const maybe = spare > 0 && (!base.gradOK ? base.short <= spare * 10 : !base.agOK && base.agShort <= spare);
  if (maybe) return { ok: false, unsure: true, title: "We can't tell yet if everything fits.", body: `The classes you haven't entered may cover what's missing.${base.ask.length ? ` Either way, talk to your counselor about ${base.ask.map((m) => m.name).join(", ")}.` : ""}${hold}` };
  if (!base.gradOK) return { ok: false, title: spare ? "Your graduation requirements don't all fit, even with 6 classes this year." : `Your graduation requirements don't all fit ${when}.`, body: `Still missing: ${missing(base, base.grad)}. Talk to your counselor soon. They can tell you which ways to make up credits are open to you.${base.agOK ? "" : ` A–G doesn't all fit either: ${lower(base.ag)}.`}${hold}` };
  if (!now.gradOK) return { ok: false, title: "With your changes, this plan is short for graduation.", body: `Missing: ${missing(now, now.grad)}. Swap or add a class to cover it.` };
  if (!base.agOK) return { ok: false, title: `You can graduate on this plan, but A–G doesn't all fit ${when}.`, body: `Still missing for UC and CSU: ${lower(base.ag)}. Ask your counselor what your options are.` };
  if (!now.agOK) return { ok: false, title: "With your changes, this plan is short for A–G.", body: `Missing for UC and CSU: ${lower(now.ag)}.` };
  return { ok: true, title: yearsLeft === 0 ? "This year's classes cover everything." : "Everything left fits in this plan.", body: "This assumes you pass this year's and future classes with a C or better. Check it with your counselor." };
}

export default function StillNeedPanel({ history, profile, pathway, base, plan, overrides, onEdit }: { history: History; profile: Profile; pathway: PathwayId; base: Plan; plan: Plan; overrides: Record<string, string>; onEdit: () => void }) {
  const n = stillNeed(history, profile, pathway);
  const v = verdict(fitOf(history, base), fitOf(history, plan, overrides), n.yearsLeft, history);
  const part = unfinishedYear(history);
  const ups = makeUps(history, plan, overrides).filter((m) => m.how !== "done"), ds = lostToD(history);
  const science = n.grad.some((x) => x.label === "Science");
  const List = ({ items, none }: { items: Need[]; none: string }) => items.length === 0
    ? <p className="mt-3 flex items-center gap-2 text-[14.5px] font-medium text-navy"><Check size={16} aria-hidden />{none}</p>
    : <ul className="mt-2 divide-y divide-line">{items.map((x) => <li key={x.label} className="flex items-baseline justify-between gap-3 py-1.5 text-[14.5px]"><span>{x.label}</span><span className="shrink-0 font-mono text-[12.5px] text-slate2">{x.left}</span></li>)}</ul>;
  return (
    <section aria-labelledby="need" className="mt-8 rounded-[14px] border border-line bg-card p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="need" className="display text-[34px] leading-none text-navy md:text-[44px]">What you still need</h2>
        <button className="btn-ghost" onClick={onEdit}><Pencil size={14} /> Edit my classes</button>
      </div>
      {part && !v.unsure && <p role="status" className="mt-5 rounded-[10px] bg-goldsoft px-4 py-3 text-[14.5px] text-ink">{part.text}</p>}
      <div role="status" className={`mt-5 flex gap-3 rounded-[10px] px-4 py-3.5 ${v.ok ? "bg-[#E3F1FC] text-navy" : v.unsure ? "bg-goldsoft text-ink" : "bg-[#F7E5DF] text-ink"}`}>
        {v.ok ? <Check size={20} className="mt-0.5 shrink-0" aria-hidden /> : <AlertTriangle size={20} className={`mt-0.5 shrink-0 ${v.unsure ? "text-ink" : "text-warn"}`} aria-hidden />}
        <div><p className="text-[16.5px] font-semibold leading-snug">{v.unsure && part ? part.text : v.title}</p><p className="mt-1 max-w-[80ch] text-[14px] leading-relaxed">{v.unsure && `${v.title} `}{v.body}</p></div>
      </div>
      <div className="mt-6 grid gap-x-10 gap-y-7 md:grid-cols-3">
        <div>
          <h3 className="text-[14px] font-semibold text-navy">Credits left</h3>
          <p className="mt-1 flex items-baseline gap-2"><span className="display text-[72px] leading-none text-navy">{n.creditsLeft}</span><span className="text-[14px] text-slate2">of {SCHEDULE_RULES.totalCredits}</span></p>
          <p className="mt-2 text-[13.5px] leading-snug text-slate2">{n.doneCredits} earned{n.nowCredits > 0 && <>, plus {n.nowCredits} from this year if you pass</>}.</p>
        </div>
        <div><h3 className="text-[14px] font-semibold text-navy">Graduation requirements left</h3><List items={n.grad} none="All covered" />
          {science && <p className="mt-2 text-[12.5px] leading-snug text-slate2">Science has to be {GRAD_REQS.find((r) => r.id === "science")!.grad.replace(/^3 years: /, "")}. Ask your counselor to check yours.</p>}</div>
        <div><h3 className="text-[14px] font-semibold text-navy">A&ndash;G requirements left</h3><List items={n.ag} none="All covered" /></div>
      </div>
      {(ups.length > 0 || ds.length > 0) && (
        <div className="mt-7 grid gap-x-10 gap-y-5 border-t border-line pt-5 md:grid-cols-2">
          {ups.length > 0 && <div><h3 className="text-[14px] font-semibold text-navy">Classes to make up</h3>
            <ul className="mt-2 space-y-2.5">{ups.map((m) => <li key={`${m.grade}-${m.id}`} className="text-[14.5px] leading-snug"><b className="font-semibold">{m.name}</b><span className={`block text-[13.5px] ${m.how === "ask" ? "text-warn" : "text-slate2"}`}>{m.text}</span></li>)}</ul></div>}
          {ds.length > 0 && <div><h3 className="text-[14px] font-semibold text-navy">Classes with a D</h3>
            <ul className="mt-2 space-y-1">{ds.map((c, i) => <li key={`${c.id}-${i}`} className="text-[14.5px] font-semibold">{c.name}</li>)}</ul>
            <p className="mt-1.5 text-[13.5px] leading-snug text-slate2">You earned the credits, but {ds.length === 1 ? "it doesn't" : "they don't"} count for A&ndash;G. Ask your counselor if you should retake {ds.length === 1 ? "it" : "any of them"}, especially before the next level.</p></div>}
        </div>
      )}
    </section>
  );
}
