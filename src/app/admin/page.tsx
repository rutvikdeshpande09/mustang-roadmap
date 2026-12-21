import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Usage — Mustang Roadmap", robots: { index: false, follow: false }, referrer: "no-referrer" };

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const NAMES: Record<string, string> = {
  print_basic: "Essentials exported", print_balanced: "Balanced exported", print_rigor: "High-Rigor exported", print_mine: "My plan exported", print_all: "All plans exported",
  share_basic: "Essentials shared", share_balanced: "Balanced shared", share_rigor: "High-Rigor shared", share_mine: "My plan shared", gpa_opened: "GPA planner opened",
};

export default async function Admin({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const { key } = await searchParams;
  const want = process.env.ADMIN_KEY, url = process.env.NEXT_PUBLIC_SUPABASE_URL, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!want || want.length < 16 || !key || !same(key, want)) notFound();
  const rows: { day: string; kind: string; n: number }[] = [];
  let shares = 0, error = "", uniqueTotal: number | null = null;
  const visitsByDay: Record<string, number> = {};
  if (url && svc) {
    const sb = createClient(url, svc, { auth: { persistSession: false } });
    const since = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
    const [vs, vt] = await Promise.all([
      sb.from("visitors").select("vid", { count: "exact", head: true }),
      sb.from("visits").select("day").gte("day", since).limit(20000),
    ]);
    if (!vs.error) uniqueTotal = vs.count ?? 0;
    if (!vt.error) for (const r of vt.data ?? []) visitsByDay[String(r.day)] = (visitsByDay[String(r.day)] ?? 0) + 1;
    const [u, s] = await Promise.all([
      sb.from("usage_counts").select("day, kind, n").gte("day", new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10)),
      sb.from("shared_plans").select("token", { count: "exact", head: true }).eq("revoked", false),
    ]);
    if (u.error) error = "Run supabase/usage.sql first."; else rows.push(...(u.data as typeof rows));
    shares = s.count ?? 0;
  }
  const total: Record<string, number> = {}, perDay: Record<string, number> = {};
  for (const r of rows) { total[r.kind] = (total[r.kind] ?? 0) + Number(r.n); perDay[r.day] = (perDay[r.day] ?? 0) + Number(r.n); }
  const days = Object.keys(perDay).sort().slice(-14);
  const max = Math.max(1, ...days.map((d) => perDay[d]));
  const vDays = Object.keys(visitsByDay).sort().slice(-14);
  const vMax = Math.max(1, ...vDays.map((d) => visitsByDay[d]));
  const visitTotal = Object.values(visitsByDay).reduce((a, b) => a + b, 0);
  return (
    <main className="mx-auto max-w-[760px] p-6 text-ink">
      <h1 className="display text-[32px] text-navy">Usage, last 30 days</h1>
      <p className="mt-1 text-[13px] text-slate2">Totals only. Nothing here can point to one student: no names, ids, IPs or plan contents are stored.</p>
      {error && <p className="mt-3 text-[13px] text-red-700">{error}</p>}
      <p className="mt-4 text-[14px]"><b>{uniqueTotal ?? "—"}</b> different browsers have visited in total. <b>{visitTotal}</b> visits (one per browser per day) in the last 30 days.</p>
      <p className="mt-1 text-[14px]"><b>{shares}</b> shared links currently active.</p>
      <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.12em] text-slate2">Visits per day (browsers, last 14 days with visits)</h2>
      <div className="mt-2 flex h-24 items-end gap-1" role="img" aria-label="Visits per day">
        {vDays.map((d) => <div key={d} title={`${d}: ${visitsByDay[d]}`} className="flex-1 bg-navy" style={{ height: `${(visitsByDay[d] / vMax) * 100}%` }} />)}
      </div>
      <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.12em] text-slate2">Feature use</h2>
      <ul className="mt-2 space-y-1">
        {Object.keys(NAMES).map((k) => <li key={k} className="flex justify-between border-b border-line py-1 text-[14px]"><span>{NAMES[k]}</span><b>{total[k] ?? 0}</b></li>)}
      </ul>
      <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.12em] text-slate2">Actions per day (last 14 days with activity)</h2>
      <div className="mt-2 flex h-32 items-end gap-1" role="img" aria-label="Actions per day">
        {days.map((d) => <div key={d} title={`${d}: ${perDay[d]}`} className="flex-1 bg-royal" style={{ height: `${(perDay[d] / max) * 100}%` }} />)}
      </div>
    </main>
  );
}
