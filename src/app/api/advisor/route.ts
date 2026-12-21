import { NextRequest, NextResponse } from "next/server";
import { SYSTEM_PROMPT } from "@/lib/advisorContext";

export const runtime = "nodejs";

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string) {
  const now = Date.now(); const h = hits.get(ip);
  if (!h || now - h.t > 3_600_000) { hits.set(ip, { n: 1, t: now }); return false; }
  h.n++; return h.n > 30;
}

type Msg = { role: "user" | "assistant"; content: string };

/** Provider is chosen by whichever key is set: Groq (free), Gemini (free), then Anthropic. */
async function generate(system: string, msgs: Msg[]): Promise<string | null> {
  const { GROQ_API_KEY, GEMINI_API_KEY, ANTHROPIC_API_KEY } = process.env;

  if (GROQ_API_KEY) {
    const models = [process.env.GROQ_MODEL || "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
    let lastStatus = 0;
    for (const model of models) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${GROQ_API_KEY}` },
        body: JSON.stringify({ model, max_tokens: 1500, temperature: 0.5, reasoning_effort: "low", messages: [{ role: "system", content: system }, ...msgs] }),
      });
      if (r.ok) return (await r.json()).choices?.[0]?.message?.content?.trim() ?? "";
      lastStatus = r.status;
    }
    throw new Error(lastStatus === 429 ? "busy" : "upstream");
  }
  if (GEMINI_API_KEY) {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 700, temperature: 0.5 },
      }),
    });
    if (!r.ok) throw new Error("upstream");
    const d = await r.json();
    return (d.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
  }
  if (ANTHROPIC_API_KEY) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 700, system, messages: msgs }),
    });
    if (!r.ok) throw new Error("upstream");
    const d = await r.json();
    return (d.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("\n").trim();
  }
  return null;
}

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY)
    return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const ip = (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()) ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let body: { messages?: { role: string; content: string }[]; context?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }

  const msgs = (body.messages ?? []).slice(-10)
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role as Msg["role"], content: m.content.slice(0, 1500) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const context = String(body.context ?? "").slice(0, 6000);

  try {
    const text = await generate(`${SYSTEM_PROMPT}\n\n<student_context>\n${context}\n</student_context>`, msgs);
    return NextResponse.json({ text: text ? text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "") : "Sorry, I couldn't come up with an answer. Try rephrasing." });
  } catch (e) {
    const busy = e instanceof Error && e.message === "busy";
    return NextResponse.json({ error: busy ? "busy" : "upstream" }, { status: busy ? 429 : 502 });
  }
}
