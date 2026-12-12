"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ATHLETICS_NOTE, SPORTS, Season } from "@/data/mhhsData";

const SEASONS: Season[] = ["Fall", "Winter", "Spring"];
type G = "All" | "Boys" | "Girls";

export default function Athletics() {
  const [season, setSeason] = useState<Season>("Fall");
  const [gender, setGender] = useState<G>("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const matches = SPORTS.filter((s) => (gender === "All" || s.gender === gender) && s.sport.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = q.trim() ? matches : matches.filter((s) => s.season === season);
  // merge boys/girls into one row per sport
  const rows = Array.from(new Set(shown.map((s) => s.sport))).map((sport) => ({ sport, teams: shown.filter((s) => s.sport === sport) }));
  const count = (s: Season) => new Set(SPORTS.filter((x) => x.season === s && (gender === "All" || x.gender === gender)).map((x) => x.sport)).size;

  return (
    <div>
      <p className="eyebrow">Mustang athletics</p>
      <h1 className="display mt-3 max-w-[14ch] text-[48px] leading-[0.98] text-navy md:text-[84px]">Is your sport <span className="italic text-gold">here</span>?</h1>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-5 border-y border-line py-5">
        <div role="tablist" aria-label="Season" className="relative inline-flex rounded-full border border-line bg-white p-1">
          {SEASONS.map((s) => (
            <button key={s} role="tab" aria-selected={season === s && !q} onClick={() => { setSeason(s); setQ(""); }}
              className={`relative z-10 rounded-full px-5 py-2 text-[13px] font-semibold transition-colors ${season === s && !q ? "text-white" : "text-slate2 hover:text-ink"}`}>
              {season === s && !q && <motion.span layoutId="seasonpill" className="absolute inset-0 -z-10 rounded-full bg-navy" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              {s} <span className="ml-1 font-mono text-[10px] opacity-70">{count(s)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Gender">
          {(["All", "Boys", "Girls"] as G[]).map((g) => <button key={g} className="chip" aria-pressed={gender === g} onClick={() => setGender(g)}>{g}</button>)}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a sport…" aria-label="Search sports" className="w-44 rounded-full border border-line bg-white px-4 py-2 text-[13px] outline-none focus:border-navy" />
        </div>
      </div>

      <ul className="mt-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {rows.map(({ sport, teams }) => {
            const id = sport; const isOpen = open === id;
            return (
              <motion.li key={sport} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 36 }} className="border-b border-line">
                <button onClick={() => setOpen(isOpen ? null : id)} aria-expanded={isOpen}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-4 py-5 text-left md:grid-cols-[1.2fr_1fr_1fr_auto]">
                  <span className="display text-[32px] leading-none text-navy md:text-[40px]">{sport}</span>
                  <span className="hidden gap-1.5 md:flex">{teams.map((t) => <span key={t.gender} className="rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-slate2">{t.gender}</span>)}</span>
                  <span className="hidden font-mono text-[11px] text-slate2 md:block">{q.trim() ? teams[0].season + " · " : ""}{teams[0].selection}</span>
                  <span className="font-mono text-[18px] text-slate2" aria-hidden>{isOpen ? "–" : "+"}</span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="grid gap-6 pb-6 md:grid-cols-2">
                        {teams.map((t) => (
                          <div key={t.gender} className="rounded-[10px] border border-line bg-card p-4">
                            <p className="eyebrow">{t.gender} · {t.season}</p>
                            <p className="mt-2 flex flex-wrap gap-1.5">{t.levels.map((l) => <span key={l} className="rounded-[3px] bg-goldsoft px-2 py-0.5 font-mono text-[11px] text-navy">{l}</span>)}</p>
                            <p className="mt-3 font-mono text-[11px] uppercase text-slate2">{t.selection === "Tryouts" ? "Tryouts / selection" : "Open roster — no cuts"}</p>
                            <p className="mt-1 text-[13.5px] leading-relaxed">{t.tip}</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {rows.length === 0 && <p className="mt-10 text-slate2">No team matches. Not listed? Ask the athletic office — some programs are offered based on turnout.</p>}
      <p className="mt-8 max-w-[70ch] text-[12.5px] leading-relaxed text-slate2">{ATHLETICS_NOTE}</p>
    </div>
  );
}
