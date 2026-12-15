"use client";
import { useEffect } from "react";

// Anonymous visit counter. Sends a random per-browser id (no name, email or IP) to the
// owner's private database, at most once a day per browser. Nothing is shown to visitors.
export default function Track() {
  useEffect(() => {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) return;
      if (/^(localhost|127\.)/.test(location.hostname)) return;
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem("mr:v-day") === today) return;
      let id = localStorage.getItem("mr:v-id");
      if (!id) {
        id = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
        localStorage.setItem("mr:v-id", id);
      }
      fetch(`${url}/rest/v1/rpc/track_visit`, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}` },
        body: JSON.stringify({ vid: id }),
        keepalive: true,
      }).then((r) => { if (r.ok) localStorage.setItem("mr:v-day", today); }).catch(() => {});
    } catch { /* ignore */ }
  }, []);
  return null;
}
