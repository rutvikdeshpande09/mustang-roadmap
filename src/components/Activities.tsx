"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CLUBS, COMMITMENT_HINT, COMMUNITY, Club, Commitment, PATHWAYS, PATHWAY_ORDER, PathwayId } from "@/data/mhhsData";
import { PINNED_CLUB, Profile, matchClubs, topPathways } from "@/lib/planner";

const TIMES: Commitment[] = ["Light", "Moderate", "Intensive"];

export default function Activities({ profile, goTo, pathway }: { profile: Profile | null; goTo: (t: "planner") => void; pathway: PathwayId | null }) {
  const [path, setPath] = useState<PathwayId | "all">("all");
  const [time, setTime] = useState<Commitment | "all">("all");
  const [grade, setGrade] = useState<number | "all">("all");
  const [open, setOpen] = useState<string | null>(null);

  const ranked = useMemo(() => (profile ? matchClubs(profile, pathway) : [...CLUBS].sort((a, b) => Number(b.id === PINNED_CLUB) - Number(a.id === PINNED_CLUB)).map((c) => ({ ...c, score: c.id === PINNED_CLUB ? 100 : 0, why: c.id === PINNED_CLUB ? "Featured club: a great one to check out." : undefined }))), [profile, pathway]);
  const tops = profile ? topPathways(profile) : [];
  const topIds = new Set([PINNED_CLUB, ...(profile ? ranked.filter((c) => c.score >= 4).slice(0, 6).map((c) => c.id) : [])]);
  const list = ranked.filter((c) => c.id === PINNED_CLUB ||
    (path === "all" || c.pathways.includes(path)) && (time === "all" || !c.commitment || c.commitment === time) && (grade === "all" || !c.grades || c.grades.includes(grade)));
  const community = COMMUNITY.filter((c) => path === "all" || c.pathways.includes(path));

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="eyebrow">Clubs, teams & community</p>
          <h1 className="display mt-3 text-[48px] leading-[0.98] text-navy md:text-[84px]">Find where you <span className="italic text-gold">belong</span> on campus.</h1>
        </div>
        <p className="self-end text-[15px] leading-relaxed text-slate2 lg:col-span-4">
          {profile
            ? <>Ranked for your top pathways: <b className="text-ink">{tops.map((t) => PATHWAYS[t].name).join(" · ")}</b>. Filter below.</>
            : <>Filter by pathway, time commitment and grade. <button onClick={() => goTo("planner")} className="underline decoration-gold underline-offset-4 hover:text-ink">Take the quiz</button> to rank these for you.</>}
        </p>
      </div>

      <div className="mt-10 grid gap-5 border-y border-line py-5 md:grid-cols-[1fr_auto_auto]">
        <FilterGroup label="Pathway">
          <Chip on={path === "all"} onClick={() => setPath("all")}>All</Chip>
          {PATHWAY_ORDER.map((p) => <Chip key={p} on={path === p} onClick={() => setPath(p)}>{PATHWAYS[p].name}</Chip>)}
        </FilterGroup>
        <FilterGroup label="Time">
          <Chip on={time === "all"} onClick={() => setTime("all")}>Any</Chip>
          {TIMES.map((t) => <Chip key={t} on={time === t} onClick={() => setTime(t)}>{t}</Chip>)}
        </FilterGroup>
        <FilterGroup label="Grade">
          <Chip on={grade === "all"} onClick={() => setGrade("all")}>All</Chip>
          {[9, 10, 11, 12].map((g) => <Chip key={g} on={grade === g} onClick={() => setGrade(g)}>{g}</Chip>)}
        </FilterGroup>
      </div>

      <p className="eyebrow mt-6" aria-live="polite">{list.length} {list.length === 1 ? "match" : "matches"}</p>
      <motion.ul layout className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {list.map((c) => <ClubCard key={c.id} club={c} top={topIds.has(c.id)} open={open === c.id} toggle={() => setOpen(open === c.id ? null : c.id)} />)}
        </AnimatePresence>
      </motion.ul>
      {list.length === 0 && <p className="mt-10 text-slate2">Nothing matches all three filters. Try widening one. Ask Leadership about starting a new club.</p>}

      <section className="mt-20" aria-labelledby="community">
        <div className="mb-5 flex items-end justify-between">
          <h2 id="community" className="display text-[36px] leading-none text-navy">Beyond campus</h2>
          <p className="eyebrow hidden sm:block">Availability changes — verify before you commit</p>
        </div>
        <ul className="border-t border-ink">
          {community.map((c) => (
            <li key={c.title} className="grid gap-1 border-b border-line py-4 md:grid-cols-[1fr_1.3fr] md:gap-8">
              <span className="text-[15px] font-semibold">{c.title}</span>
              <span className="text-[14px] leading-relaxed text-slate2">{c.desc}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><p className="eyebrow mb-2">{label}</p><div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>{children}</div></div>;
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button className="chip" aria-pressed={on} onClick={onClick}>{children}</button>;
}

function ClubCard({ club, top, open, toggle }: { club: Club & { why?: string }; top: boolean; open: boolean; toggle: () => void }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
      className={`rounded-[12px] border bg-card ${top ? "border-gold" : "border-line"}`}>
      <button onClick={toggle} aria-expanded={open} className="block w-full p-5 text-left">
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">{club.kind}</span>
          {top && <span className="rounded-[3px] bg-gold px-1.5 py-[2px] font-mono text-[10px] font-semibold uppercase text-navy">Matches you</span>}
        </div>
        <h3 className="display mt-2 text-[26px] leading-[1.1] text-navy">{club.name}</h3>
        {club.blurb && <p className="mt-2 text-[14px] leading-relaxed text-slate2">{club.blurb}</p>}
        {club.advisor && <p className="mt-2 text-[12.5px] text-slate2">Advisor: {club.advisor}</p>}
        {club.why && <p className="mt-2 text-[12.5px] font-medium text-[#8a6a10]">{club.why}</p>}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-slate2">
          {club.commitment && <span>{club.commitment} · {COMMITMENT_HINT[club.commitment]}</span>}
          <span>{club.grades ? `Grades ${club.grades.length === 4 ? "9–12" : club.grades.join(", ")}` : "Open to all grades"}</span>
        </div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <dl className="space-y-3 border-t border-line p-5 text-[13.5px] leading-relaxed">
              {club.gain && <div><dt className="eyebrow">What you gain</dt><dd className="mt-1">{club.gain}</dd></div>}
              <div><dt className="eyebrow">How to join</dt><dd className="mt-1">{club.join}</dd></div>
              {club.pathways.length > 0 && <div><dt className="eyebrow">Related pathways</dt><dd className="mt-1">{club.pathways.map((p) => PATHWAYS[p].name).join(" · ")}</dd></div>}
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
