"use client";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "./supabase";

export interface Me { id: string; handle: string; classYear: number }

/** Current signed-in user (with their forum handle and class year), or null. */
export function useAccount() {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async (uid: string | null) => {
    const sb = getSupabase();
    if (!sb || !uid) { setMe(null); setReady(true); return; }
    const { data } = await sb.from("profiles").select("handle, class_year").eq("id", uid).maybeSingle();
    setMe(data ? { id: uid, handle: data.handle, classYear: data.class_year } : null);
    setReady(true);
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setReady(true); return; }
    sb.auth.getSession().then(({ data }) => load(data.session?.user.id ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => { load(session?.user.id ?? null); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const signOut = useCallback(async () => { await getSupabase()?.auth.signOut(); setMe(null); }, []);
  return { me, ready, signOut };
}
