"use client";
import { useState } from "react";
import { X } from "lucide-react";
import { getSupabase, unsafeText } from "@/lib/supabase";

const YEARS = [2027, 2028, 2029, 2030, 2031];

export default function AccountModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [handle, setHandle] = useState(""); const [year, setYear] = useState(2029); const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setMsg("");
    const sb = getSupabase(); if (!sb) return;
    if (mode === "up") {
      if (!/^[A-Za-z0-9_]{3,20}$/.test(handle) || unsafeText(handle)) return setErr("Pick a nickname of 3–20 letters, numbers or underscores. Don't use your real name or anything that looks like an email or link.");
      if (!age) return setErr("You need to be 13 or older to create an account.");
      if (password.length < 8) return setErr("Use a password of at least 8 characters.");
    }
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error; onClose();
      } else {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { handle, class_year: year, age13: "true" } } });
        if (error) throw error;
        if (data.session) onClose(); else setMsg("Almost done: check your email and click the confirmation link, then sign in.");
      }
    } catch (x) {
      const m = x instanceof Error ? x.message : "";
      setErr(/duplicate|unique|already/i.test(m) ? "That nickname or email is already taken." : /13 or older/i.test(m) ? "You need to be 13 or older to create an account." : m || "Something went wrong. Try again.");
    } finally { setBusy(false); }
  };

  const field = "w-full rounded-[8px] border border-line bg-white px-3 py-2.5 text-[14px] outline-none focus:border-navy";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label="Account">
      <form onSubmit={submit} className="w-full max-w-[420px] rounded-[14px] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <h2 className="display text-[32px] leading-none text-navy">{mode === "in" ? "Sign in" : "Create an account"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full border border-line hover:border-ink"><X size={16} /></button>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-slate2">Save your plan across devices and join your class-year forum.</p>

        <div className="mt-5 space-y-3">
          <label className="block text-[13px] font-medium">Email<input className={field} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block text-[13px] font-medium">Password<input className={field} type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {mode === "up" && (<>
            <label className="block text-[13px] font-medium">Forum nickname
              <input className={field} required maxLength={20} value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="e.g. blue_mustang" />
              <span className="mt-1 block text-[12px] font-normal text-slate2">Shown on your posts. Please don&rsquo;t use your real name.</span></label>
            <label className="block text-[13px] font-medium">Graduating class
              <select className={field} value={year} onChange={(e) => setYear(Number(e.target.value))}>{YEARS.map((y) => <option key={y} value={y}>Class of {y}</option>)}</select></label>
            <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-1" checked={age} onChange={(e) => setAge(e.target.checked)} /> I&rsquo;m 13 or older.</label>
          </>)}
        </div>

        {err && <p role="alert" className="mt-4 text-[13px] text-warn">{err}</p>}
        {msg && <p role="status" className="mt-4 text-[13px] text-navy">{msg}</p>}
        <button className="btn-navy mt-5 w-full justify-center text-[15px]" disabled={busy}>{busy ? "One moment…" : mode === "in" ? "Sign in" : "Sign up"}</button>
        <p className="mt-4 text-center text-[13px] text-slate2">
          {mode === "in" ? "New here?" : "Already have an account?"}{" "}
          <button type="button" className="underline decoration-gold underline-offset-4 hover:text-ink" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(""); setMsg(""); }}>{mode === "in" ? "Create an account" : "Sign in"}</button>
        </p>
        <p className="mt-3 text-[11.5px] leading-relaxed text-slate2">Your email is only used to sign in. Forum posts show your nickname and class year only. Your saved plan is stored with your account.</p>
      </form>
    </div>
  );
}
