"use client";
import { useEffect, useMemo, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { Compass, Users, Trophy, MessagesSquare } from "lucide-react";
import { useStored } from "@/lib/useStored";
import { EMPTY_OUTSIDE, ImportedPlan, OutsideState, Profile, effectiveOverrides } from "@/lib/planner";
import { History, importedFor, planFor } from "@/lib/history";
import { accountsConfigured, getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/useAccount";
import { PathwayId } from "@/data/mhhsData";
import Planner from "./Planner";
import Activities from "./Activities";
import Athletics from "./Athletics";
import Advisor from "./Advisor";
import AccountModal from "./AccountModal";
import Advice from "./Advice";
import Logo from "./Logo";

const TABS = [
  { id: "planner", label: "4-Year Planner", short: "Planner", icon: Compass, no: "01" },
  { id: "activities", label: "Clubs & Pathways", short: "Clubs", icon: Users, no: "02" },
  { id: "athletics", label: "Athletics", short: "Sports", icon: Trophy, no: "03" },
  { id: "advice", label: "Advice Board", short: "Advice", icon: MessagesSquare, no: "04" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function Shell() {
  const [tab, setTab] = useState<TabId>("planner");
  const [profile, setProfile, profileReady] = useStored<Profile | null>("mr:profile", null);
  const [overrides, setOverrides] = useStored<Record<string, string>>("mr:overrides", {});
  const [pathway, setPathway] = useStored<PathwayId | null>("mr:pathway", null);
  const [imported, setImported] = useStored<ImportedPlan | null>("mr:imported", null);
  const [outside, setOutside] = useStored<OutsideState>("mr:outside", EMPTY_OUTSIDE);
  // Finished classes and results. Browser only: never add this to the account save below, a share link or an API call.
  const [history, setHistory] = useStored<History | null>("mr:history", null);
  const effOverrides = useMemo(() => effectiveOverrides(profile, pathway, imported, overrides, outside,
    (k, p, path) => planFor(k, p, path, history), (rows, path) => importedFor(rows, profile, path, history)), [profile, pathway, imported, overrides, outside, history]);

  const { me, signOut } = useAccount();
  const [accountOpen, setAccountOpen] = useState(false);
  const [synced, setSynced] = useState(false);

  // Save to / load from the account when signed in
  useEffect(() => {
    if (!me) { setSynced(false); return; }
    const sb = getSupabase(); if (!sb || !profileReady) return;
    (async () => {
      const { data } = await sb.from("saved_plans").select("data").eq("user_id", me.id).maybeSingle();
      const cloud = data?.data as { profile: Profile | null; overrides: Record<string, string>; pathway: PathwayId | null; imported: ImportedPlan | null; outside?: OutsideState } | undefined;
      if (cloud?.profile && (!profile || window.confirm("Load the plan saved to your account? That replaces the plan on this device. (Cancel keeps this device's plan and saves it to your account.)"))) {
        setProfile(cloud.profile); setOverrides(cloud.overrides ?? {}); setPathway(cloud.pathway ?? null); setImported(cloud.imported ?? null); setOutside(cloud.outside ?? EMPTY_OUTSIDE);
      }
      setSynced(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id, profileReady]);
  useEffect(() => {
    if (!me || !synced || !profile) return;
    const t = setTimeout(() => { getSupabase()?.from("saved_plans").upsert({ user_id: me.id, data: { profile, overrides, pathway, imported, outside }, updated_at: new Date().toISOString() }); }, 1500);
    return () => clearTimeout(t);
  }, [me, synced, profile, overrides, pathway, imported, outside]);

  const go = (t: TabId) => { setTab(t); window.scrollTo({ top: 0 }); };

  return (
    <MotionConfig reducedMotion="user">
      <div className="no-print min-h-screen">
        <header className="sticky top-0 z-30 border-b border-line border-t-[4px] border-t-royal bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3 md:px-8">
            <button onClick={() => go("planner")} className="flex items-center gap-3 text-left" aria-label="Mustang Roadmap home">
              <Logo size={42} />
              <span className="display text-[26px] leading-none text-navy">Mustang Roadmap</span>
              <span className="eyebrow hidden self-end sm:inline">Mountain House High School</span>
            </button>
            <nav aria-label="Primary" className="order-3 -mx-2 flex w-full gap-1 overflow-x-auto lg:order-none lg:mx-0 lg:w-auto lg:overflow-visible">
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id} onClick={() => go(t.id)} aria-current={active ? "page" : undefined}
                    className={`relative flex shrink-0 items-center gap-2 px-3 py-2 text-[13px] font-medium transition-colors ${active ? "text-navy" : "text-slate2 hover:text-ink"}`}
                  >
                    <t.icon size={15} strokeWidth={1.75} className="hidden md:block" />
                    <span className="hidden lg:inline">{t.label}</span>
                    <span className="lg:hidden">{t.short}</span>
                    {active && <motion.span layoutId="navline" className="absolute inset-x-2 bottom-0 h-[2px] bg-gold lg:-bottom-[13px]" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                  </button>
                );
              })}
            </nav>
            {accountsConfigured && (
              me
                ? <div className="flex items-center gap-2"><span className="hidden font-mono text-[11px] text-slate2 md:inline">{me.handle} · &rsquo;{String(me.classYear).slice(2)}</span><button className="btn-ghost !px-3 !py-1.5 text-[12px]" onClick={signOut}>Sign out</button></div>
                : <button className="btn-ghost !px-3 !py-1.5 text-[12px]" onClick={() => setAccountOpen(true)}>Sign in</button>
            )}
          </div>
        </header>

        <div className="relative">
        <div className="waves" aria-hidden />
        <main className="relative z-10 mx-auto max-w-[1320px] px-5 pb-24 pt-8 md:px-8 md:pt-12">
          {tab === "planner" && <Planner profile={profile} setProfile={setProfile} overrides={effOverrides} setOverrides={setOverrides} pathway={pathway} setPathway={setPathway} history={history} setHistory={setHistory} imported={imported} setImported={setImported} outside={outside} setOutside={setOutside} goTo={go} />}
          {tab === "activities" && <Activities profile={profile} goTo={go} pathway={pathway} />}
          {tab === "athletics" && <Athletics />}
          {tab === "advice" && <Advice />}
        </main>
        </div>

        {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
        <Advisor profile={profile} overrides={effOverrides} pathway={pathway} imported={imported} outside={outside} history={history} />

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-6 text-[12px] leading-relaxed text-slate2 md:px-8">
            <p>
              Planning aid only — not an official MHHS or LUSD document. Always confirm courses, prerequisites and graduation status with your counselor and in Aeries.
              Course titles beyond the published pathway sequences are representative and may differ from the current Course Catalog.
            </p>
            <p className="font-mono text-[11px]">Your quiz answers and plan are saved in this browser, and in your account only if you sign in. Class results (C or better, D, not passed) stay in this browser only. Your answers and plan also leave your device when you ask the AI advisor (your question, answers and plan) upload a screenshot (the image is read by an AI service and not stored here), or post on the Advice Board (anonymous; the text is checked by an AI service first). Shared links save only the course list (no name, email or student ID) and expire after 90 days. The site also counts visits and feature use anonymously (a random ID or totals only, no name, email or IP).</p>
            <p className="pt-1 text-[13px] font-medium text-ink">Made by Rutvik D.</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
