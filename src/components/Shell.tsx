"use client";
import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { Compass, Users, Trophy, Flag, MessagesSquare } from "lucide-react";
import { useStored } from "@/lib/useStored";
import { ImportedPlan, Profile, applyEdits, buildImported, buildPlan, planAsText, topPathways } from "@/lib/planner";
import { accountsConfigured, getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/useAccount";
import { PathwayId } from "@/data/mhhsData";
import Planner from "./Planner";
import Activities from "./Activities";
import Athletics from "./Athletics";
import ClubGuide from "./ClubGuide";
import Advisor from "./Advisor";
import Community from "./Community";
import AccountModal from "./AccountModal";
import Logo from "./Logo";

const TABS = [
  { id: "planner", label: "4-Year Planner", short: "Planner", icon: Compass, no: "01" },
  { id: "activities", label: "Clubs & Pathways", short: "Clubs", icon: Users, no: "02" },
  { id: "athletics", label: "Athletics", short: "Sports", icon: Trophy, no: "03" },
  { id: "guide", label: "Start a Club", short: "Guide", icon: Flag, no: "04" },
  { id: "community", label: "Community", short: "Forum", icon: MessagesSquare, no: "05" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function Shell() {
  const [tab, setTab] = useState<TabId>("planner");
  const [profile, setProfile, profileReady] = useStored<Profile | null>("mr:profile", null);
  const [overrides, setOverrides] = useStored<Record<string, string>>("mr:overrides", {});
  const [pathway, setPathway] = useStored<PathwayId | null>("mr:pathway", null);
  const [imported, setImported] = useStored<ImportedPlan | null>("mr:imported", null);

  const { me, ready: accountReady, signOut } = useAccount();
  const [accountOpen, setAccountOpen] = useState(false);
  const [synced, setSynced] = useState(false);

  // Save to / load from the account when signed in
  useEffect(() => {
    if (!me) { setSynced(false); return; }
    const sb = getSupabase(); if (!sb || !profileReady) return;
    (async () => {
      const { data } = await sb.from("saved_plans").select("data").eq("user_id", me.id).maybeSingle();
      const cloud = data?.data as { profile: Profile | null; overrides: Record<string, string>; pathway: PathwayId | null; imported: ImportedPlan | null } | undefined;
      if (cloud?.profile && (!profile || window.confirm("Load the plan saved to your account? That replaces the plan on this device. (Cancel keeps this device's plan and saves it to your account.)"))) {
        setProfile(cloud.profile); setOverrides(cloud.overrides ?? {}); setPathway(cloud.pathway ?? null); setImported(cloud.imported ?? null);
      }
      setSynced(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id, profileReady]);
  useEffect(() => {
    if (!me || !synced || !profile) return;
    const t = setTimeout(() => { getSupabase()?.from("saved_plans").upsert({ user_id: me.id, data: { profile, overrides, pathway, imported }, updated_at: new Date().toISOString() }); }, 1500);
    return () => clearTimeout(t);
  }, [me, synced, profile, overrides, pathway, imported]);

  const planSummary = () => {
    if (!profile) return "";
    const active = pathway ?? topPathways(profile)[0];
    const plan = applyEdits(imported ? buildImported(imported, active) : buildPlan("balanced", profile, active), overrides);
    return planAsText(plan, overrides, "My plan");
  };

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

        <main className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 md:px-8 md:pt-12">
          {tab === "planner" && <Planner profile={profile} setProfile={setProfile} overrides={overrides} setOverrides={setOverrides} pathway={pathway} setPathway={setPathway} imported={imported} setImported={setImported} goTo={go} />}
          {tab === "activities" && <Activities profile={profile} goTo={go} />}
          {tab === "athletics" && <Athletics />}
          {tab === "guide" && <ClubGuide profile={profile} pathway={pathway} />}
          {tab === "community" && <Community me={me} ready={accountReady} openAccount={() => setAccountOpen(true)} planSummary={planSummary} />}
        </main>

        {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
        <Advisor profile={profile} overrides={overrides} pathway={pathway} imported={imported} />

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-6 text-[12px] leading-relaxed text-slate2 md:px-8">
            <p>
              Planning aid only — not an official MHHS or LUSD document. Always confirm courses, prerequisites and graduation status with your counselor and in Aeries.
              Course titles beyond the published pathway sequences are representative and may differ from the current Course Catalog.
            </p>
            <p className="font-mono text-[11px]">Your quiz answers and plan are saved in this browser, and in your account only if you sign in. They also leave your device when you ask the AI advisor (your question, answers and plan) or upload a screenshot (the image is read by an AI service and not stored here).</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
