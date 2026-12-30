"use client";
import { useRef, useState } from "react";
import { ArrowLeft, ImagePlus, Plus, ShieldAlert, X } from "lucide-react";
import { COURSES, Dept, Grade } from "@/data/mhhsData";
import { ImportedPlan, courseOf, encodeCustom, matchCourseName } from "@/lib/planner";

type Row = { key: number; grade: Grade; text: string; id: string };
const ALL: Grade[] = [9, 10, 11, 12];
let uid = 1;
const OPTIONS = Object.values(COURSES).filter((c) => !c.id.startsWith("xlang")).sort((a, b) => a.name.localeCompare(b.name));

function customFor(name: string): string {
  const weight = /\bap\b|advanced placement/i.test(name) ? "ap" : /honors?/i.test(name) ? "honors" : "regular";
  return encodeCustom({ name, dept: "elective" as Dept, weight, ag: "", credits: 10 });
}
const toRow = (grade: Grade, text: string): Row => ({ key: uid++, grade, text, id: matchCourseName(text, grade) ?? customFor(text) });

/** Shrink and re-encode in the browser: smaller upload, and it drops EXIF/location data. */
async function downscale(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("load")); i.src = url; });
    for (const max of [1600, 1200, 900]) {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL("image/jpeg", 0.85);
      if (data.length < 3_500_000) return data;
    }
    throw new Error("big");
  } finally { URL.revokeObjectURL(url); }
}

/** `grades` = only these years, when a current student is adding classes they have taken. */
export default function ImportPlan({ onBuild, onCancel, grades }: { onBuild: (rows: ImportedPlan) => void; onCancel: () => void; grades?: Grade[] }) {
  const GRADES = grades ?? ALL;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const read = async (file: File) => {
    setErr(""); setBusy(true);
    try {
      const image = await downscale(file);
      setPreview(image);
      const r = await fetch("/api/parse-plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image }) });
      if (r.status === 503) throw new Error("Screenshot reading isn't switched on here yet. You can still type your classes in below.");
      if (r.status === 429) throw new Error("The reader is busy right now. Try again in a few minutes, or type your classes in below.");
      if (!r.ok) throw new Error("I couldn't read that image. Try a sharper, closer screenshot, or type your classes in below.");
      const d = (await r.json()) as { grades: Record<string, string[]> };
      const out: Row[] = GRADES.flatMap((g) => (d.grades[String(g)] ?? []).map((t) => toRow(g, t)));
      if (!out.length) throw new Error("I couldn't find any classes in that image. Try a closer screenshot, or type your classes in below.");
      setRows(out);
    } catch (e) {
      setErr(e instanceof Error && e.message.length > 12 ? e.message : "That image couldn't be processed. Try a PNG or JPG screenshot.");
    } finally { setBusy(false); }
  };

  const build = () => {
    const plan: ImportedPlan = { 9: [], 10: [], 11: [], 12: [] };
    for (const r of rows ?? []) plan[r.grade].push(r.id);
    onBuild(plan);
  };
  const upd = (key: number, patch: Partial<Row>) => setRows((rs) => rs!.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const unmatched = (rows ?? []).filter((r) => r.id.startsWith("custom:")).length;

  return (
    <div className="mx-auto max-w-[920px]">
      <button onClick={onCancel} className="btn-ghost mb-8 !px-3 !py-1.5 text-[13px]"><ArrowLeft size={14} /> Back</button>
      <p className="eyebrow">{grades ? "Classes you've taken" : "Already have a plan?"}</p>
      <h1 className="display mt-3 text-[44px] leading-[0.98] text-navy md:text-[72px]">{grades ? "Upload a screenshot." : <>Upload it. We&rsquo;ll <span className="italic text-gold">build it.</span></>}</h1>
      <p className="mt-4 max-w-[58ch] text-[16px] leading-relaxed text-slate2">
        {grades ? "Use a picture that shows class names by year. We read the names, match them to the 2026–27 course list, and let you fix anything before you continue." : "Drop in a screenshot or photo of your 4-year plan. We read the classes, match them to the 2026–27 course list, and put them in the planner, where you can edit them and ask the advisor for a review."}
      </p>

      <div className="mt-6 flex gap-3 rounded-[10px] border border-line bg-card p-4 text-[13.5px] leading-relaxed text-slate2">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-royal" aria-hidden />
        <p><b className="text-ink">Before you upload:</b> crop out your name, student ID{grades ? ", grades" : ""} and anything personal. The image is sent to an AI service to read the text, and it isn&rsquo;t stored by this site.</p>
      </div>

      {!rows && (
        <div className="mt-8">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Choose a screenshot of your plan"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ""; }} />
          <button className="btn-navy text-[15px]" disabled={busy} onClick={() => input.current?.click()}>
            <ImagePlus size={16} /> {busy ? "Reading your plan…" : "Choose a screenshot"}
          </button>
          {preview && busy && <img src={preview} alt="Your uploaded plan" className="mt-6 max-h-[260px] rounded-[8px] border border-line" />}
          {err && <p role="alert" className="mt-4 text-[14px] text-warn">{err}</p>}
          {!grades && <p className="mt-8 text-[14px] text-slate2">No screenshot?{" "}
            <button className="underline decoration-gold underline-offset-4 hover:text-ink" onClick={() => setRows(GRADES.map((g) => toRow(g, `English ${g}`)))}>Type your classes instead</button>.</p>}
        </div>
      )}

      {rows && (
        <div className="mt-8">
          <h2 className="display text-[30px] text-navy">Check what we found</h2>
          <p className="mt-1 text-[14px] text-slate2">
            Fix anything that&rsquo;s wrong. {unmatched > 0 ? `${unmatched} class${unmatched > 1 ? "es" : ""} didn't match the course list, so they'll be added as custom classes (marked unverified).` : "Everything matched the course list."}
          </p>
          <div className="mt-5 space-y-6">
            {GRADES.map((g) => (
              <section key={g} aria-label={`Grade ${g}`} className="rounded-[12px] border border-line bg-card">
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                  <h3 className="display text-[24px] text-navy">Grade {g}</h3>
                  <button className="btn-ghost !px-3 !py-1 text-[12px]" disabled={rows.filter((r) => r.grade === g).length >= 8}
                    onClick={() => setRows((rs) => [...rs!, { key: uid++, grade: g, text: "", id: "psych" }])}><Plus size={12} /> Add class</button>
                </div>
                <ul className="divide-y divide-line">
                  {rows.filter((r) => r.grade === g).map((r) => {
                    const custom = r.id.startsWith("custom:");
                    return (
                      <li key={r.key} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                        <select value={r.id} onChange={(e) => upd(r.key, { id: e.target.value })} aria-label={`Course for grade ${g}${r.text ? `, read as ${r.text}` : ""}`}
                          className="min-w-[220px] flex-1 rounded-[8px] border border-line bg-white px-3 py-2 text-[14px]">
                          {custom && <option value={r.id}>{courseOf(r.id).name} (custom, not in list)</option>}
                          {OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.name}{c.num ? ` · ${c.num}` : ""}</option>)}
                        </select>
                        {r.text && r.text.toLowerCase() !== courseOf(r.id).name.toLowerCase() && <span className="font-mono text-[11px] text-slate2">read as “{r.text}”</span>}
                        <button aria-label="Remove this class" onClick={() => setRows((rs) => rs!.filter((x) => x.key !== r.key))} className="grid h-8 w-8 place-items-center rounded-full border border-line hover:border-ink"><X size={14} /></button>
                      </li>
                    );
                  })}
                  {rows.filter((r) => r.grade === g).length === 0 && <li className="px-4 py-3 text-[13px] text-slate2">No classes listed for this year.</li>}
                </ul>
              </section>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button className="btn-navy text-[15px]" onClick={build}>{grades ? "Use these classes" : "Build in planner"}</button>
            <button className="btn-ghost" onClick={() => { setRows(null); setPreview(""); }}>Start over</button>
          </div>
        </div>
      )}
    </div>
  );
}
