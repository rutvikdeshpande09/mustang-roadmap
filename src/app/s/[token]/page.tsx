import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import type { SharedSnapshot } from "@/app/api/share/route";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Shared plan — Mustang Roadmap",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

async function load(token: string): Promise<SharedSnapshot | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data } = await sb.from("shared_plans").select("snapshot").eq("token", token).eq("revoked", false).gt("expires_at", new Date().toISOString()).maybeSingle();
  return (data?.snapshot as SharedSnapshot) ?? null;
}

export default async function SharedPlan({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const plan = await load(token);
  if (!plan) {
    return (
      <main className="mx-auto max-w-[640px] p-8 text-ink">
        <h1 className="display text-[34px] text-navy">This link isn&apos;t available</h1>
        <p className="mt-3 text-[15px] text-slate2">The student may have turned it off, or it has expired. Ask them to send a new one.</p>
        <a href="/" className="btn-navy mt-6 inline-flex">Open Mustang Roadmap</a>
      </main>
    );
  }
  const grades = [9, 10, 11, 12];
  return (
    <main className="mx-auto max-w-[1000px] p-5 text-ink md:p-8">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate2">Mountain House High School · Shared, read-only plan</p>
      <h1 className="display mt-1 text-[34px] leading-none text-navy">{plan.label}</h1>
      <p className="mt-2 text-[13px] text-slate2">{plan.pathway && <>Pathway: {plan.pathway} · </>}{plan.math && <>Math start: {plan.math}</>}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {grades.map((g) => {
          const rows = plan.rows.filter((r) => r.g === g);
          const cr = rows.reduce((a, r) => a + r.c, 0);
          return (
            <section key={g} className="border border-line bg-white p-3">
              <h2 className="border-b border-ink pb-1 font-mono text-[10px] uppercase tracking-[0.1em]">Grade {g} · {cr} cr</h2>
              <ol className="mt-2 space-y-1.5">
                {rows.map((r, i) => (
                  <li key={i} className="text-[13px] leading-snug">{r.n}{r.w !== "regular" && <b className="ml-1 font-mono text-[10px]">{r.w === "ap" ? "AP" : "H"}</b>}<span className="ml-1 font-mono text-[10px] text-slate2">{r.c}cr</span></li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      <p className="mt-6 text-[12px] text-slate2">Planning aid only — not an official MHHS document. This page shows courses only: no name, email or student ID.</p>
      <div className="no-print mt-4 flex flex-wrap gap-2">
        <PrintButton />
        <a href="/" className="btn-ghost">Make your own plan</a>
      </div>
    </main>
  );
}
