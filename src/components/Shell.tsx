"use client";
import { useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { Compass, Users, Trophy, Flag } from "lucide-react";
import { useStored } from "@/lib/useStored";
import { Profile } from "@/lib/planner";
import { PathwayId } from "@/data/mhhsData";
import Planner from "./Planner";
import Activities from "./Activities";
import Athletics from "./Athletics";
import ClubGuide from "./ClubGuide";
import Advisor from "./Advisor";
import Logo from "./Logo";

const TABS = [
  { id: "planner", label: "4-Year Planner", short: "Planner", icon: Compass, no: "01" },
  { id: "activities", label: "Clubs & Pathways", short: "Clubs", icon: Users, no: "02" },
  { id: "athletics", label: "Athletics", short: "Sports", icon: Trophy, no: "03" },
  { id: "guide", label: "Start a Club", short: "Guide", icon: Flag, no: "04" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function Shell() {
  const [tab, setTab] = useState<TabId>("planner");
  const [profile, setProfile] = useStored<Profile | null>("mr:profile", null);
  const [overrides, setOverrides] = useStored<Record<string, string>>("mr:overrides", {});
  const [pathway, setPathway] = useStored<PathwayId | null>("mr:pathway", null);

  const go = (t: TabId) => { setTab(t); window.scrollTo({ top: 0 }); };

  return (
    <MotionConfig reducedMotion="user">
      <div className="no-print min-h-screen">
        <header className="sticky top-0 z-30 border-b border-line border-t-[4px] border-t-royal bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-6 px-5 py-3 md:px-8">
            <button onClick={() => go("planner")} className="flex items-center gap-3 text-left" aria-label="Mustang Roadmap home">
              <Logo size={34} />
              <span className="display text-[26px] leading-none text-navy">Mustang Roadmap</span>
              <span className="eyebrow hidden self-end sm:inline">Mountain House High School</span>
            </button>
            <nav aria-label="Primary" className="flex gap-1">
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id} onClick={() => go(t.id)} aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-2 px-3 py-2 text-[13px] font-medium transition-colors ${active ? "text-navy" : "text-slate2 hover:text-ink"}`}
                  >
                    <t.icon size={15} strokeWidth={1.75} className="hidden md:block" />
                    <span className="hidden lg:inline">{t.label}</span>
                    <span className="lg:hidden">{t.short}</span>
                    {active && <motion.span layoutId="navline" className="absolute inset-x-2 -bottom-[13px] h-[2px] bg-gold" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 md:px-8 md:pt-12">
          {tab === "planner" && <Planner profile={profile} setProfile={setProfile} overrides={overrides} setOverrides={setOverrides} pathway={pathway} setPathway={setPathway} goTo={go} />}
          {tab === "activities" && <Activities profile={profile} goTo={go} />}
          {tab === "athletics" && <Athletics />}
          {tab === "guide" && <ClubGuide profile={profile} pathway={pathway} />}
        </main>

        <Advisor profile={profile} overrides={overrides} pathway={pathway} />

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-6 text-[12px] leading-relaxed text-slate2 md:px-8">
            <p>
              Planning aid only — not an official MHHS or LUSD document. Always confirm courses, prerequisites and graduation status with your counselor and in Aeries.
              Course titles beyond the published pathway sequences are representative and may differ from the current Course Catalog.
            </p>
            <p className="font-mono text-[11px]">Your quiz answers and plan are saved only in this browser. They leave your device only if you ask the AI advisor, which sends your question, answers and plan to an AI service.</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
