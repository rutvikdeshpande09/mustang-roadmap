import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string) {
  const now = Date.now(); const h = hits.get(ip);
  if (!h || now - h.t > 3_600_000) { hits.set(ip, { n: 1, t: now }); return false; }
  h.n++; return h.n > 10;
}

const PROMPT = `This image is a high-school 4-year course plan (a table or list of classes by grade level: 9th/Freshman, 10th/Sophomore, 11th/Junior, 12th/Senior).
Read every course name you can see and return ONLY a JSON object, with no commentary and no markdown, in exactly this shape:
{"grades":{"9":["Course name"],"10":[],"11":[],"12":[]}}
Rules: keep the course names as written; keep "AP" and "Honors" in the name; one array entry per class; skip blank cells, teacher names, student names, ID numbers and grades. If a grade column is missing, return an empty array for it. If this is not a course plan, return {"grades":{"9":[],"10":[],"11":[],"12":[]}}.`;

export async function POST(req: NextRequest) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const ip = (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()) || "anon";
  if (limited(ip)) return NextResponse.json({ error: "busy" }, { status: 429 });

  let image = "";
  try { image = String((await req.json()).image ?? ""); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > 4_000_000) return NextResponse.json({ error: "bad_image" }, { status: 400 });

  const model = process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model, max_tokens: 1500, temperature: 0,
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: image } }] }],
      }),
    });
    if (!r.ok) return NextResponse.json({ error: r.status === 429 ? "busy" : "upstream" }, { status: r.status === 429 ? 429 : 502 });
    const text: string = (await r.json()).choices?.[0]?.message?.content ?? "";
    const m = text.replace(/<think>[\s\S]*?<\/think>/g, "").match(/\{[\s\S]*\}/);
    if (!m) return NextResponse.json({ error: "unreadable" }, { status: 422 });
    const raw = JSON.parse(m[0])?.grades ?? {};
    const grades: Record<string, string[]> = {};
    for (const g of ["9", "10", "11", "12"]) {
      const arr = Array.isArray(raw[g]) ? raw[g] : [];
      grades[g] = arr.filter((x: unknown) => typeof x === "string").map((x: string) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 9);
    }
    return NextResponse.json({ grades });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
