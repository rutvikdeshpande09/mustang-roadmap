"use client";
/** Adds one to an anonymous daily counter (a feature name only: no id, no plan contents). */
export function bump(kind: string) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || /^(localhost|127\.)/.test(location.hostname)) return;
    fetch(`${url}/rest/v1/rpc/bump_usage`, {
      method: "POST", keepalive: true,
      headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}` },
      body: JSON.stringify({ k: kind }),
    }).catch(() => {});
  } catch { /* ignore */ }
}
