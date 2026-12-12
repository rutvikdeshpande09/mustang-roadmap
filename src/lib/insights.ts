import type { PathwayId } from "@/data/mhhsData";

export interface Insights {
  pathways: Partial<Record<PathwayId, number>>;
  vibe: string[];
  /** club id → reason shown to the student */
  clubs: Record<string, string>;
  bullets: string[];
  tips: string[];
}

interface Rule {
  re: RegExp; pathways?: Partial<Record<PathwayId, number>>; vibe?: string[]; clubs?: string[];
  bullet: string; tip?: string;
}

const RULES: Rule[] = [
  { re: /robot|arduino|lego|vex\b|3d.?print|\bcad\b|engineer|build(ing)? (things|models)/i, pathways: { engineering: 3, cs: 1 }, vibe: ["build", "compete"], clubs: ["robotics", "skillsusa", "scibowl"], bullet: "Hands-on building experience points toward Engineering and Robotics." },
  { re: /\bcod(e|ing|er)\b|python|java(script)?\b|scratch|programming|hackathon|github|website|\bapps?\b|game dev/i, pathways: { cs: 3 }, vibe: ["build"], clubs: ["hackathon", "robotics"], bullet: "Coding experience points toward Computer Science.", tip: "Ask your counselor whether your coding background lets you move past an intro course or into AP CS Principles sooner." },
  { re: /hospital|clinic|nurs(e|ing)|doctor|medical|first aid|\bcpr\b|red cross|cancer|anatomy|biolog|pre-?med|health/i, pathways: { biomed: 3 }, vibe: ["serve"], clubs: ["hosa", "redcross", "acs"], bullet: "Health and medical interest points toward Biomedical Science and HOSA." },
  { re: /volunteer|community service|food bank|service hours|temple|church|gurdwara|mosque|charity|fundrais/i, vibe: ["serve"], clubs: ["keyclub", "nhs"], bullet: "Community service is a strength — Key Club and NHS value it.", tip: "Keep a log of your service hours with dates and a supervisor contact; NHS and scholarships ask for it." },
  { re: /business|\bsell(ing)?\b|etsy|startup|entrepreneur|lemonade|stock|invest|budget|marketing|brand/i, pathways: { business: 3 }, vibe: ["lead"], clubs: ["deca"], bullet: "Business and entrepreneurship activity points toward the Business pathway and DECA." },
  { re: /cook|bak(e|ing)|\bchef\b|kitchen|recipe|catering/i, pathways: { culinary: 3 }, clubs: ["skillsusa"], bullet: "Cooking and baking point toward Culinary Arts." },
  { re: /video|film|edit(ing)?|photograph|photo\b|animat|illustrat|graphic|draw(ing)?|youtube|design/i, pathways: { digital: 2 }, vibe: ["create"], clubs: ["skillsusa", "asb"], bullet: "Visual and media work points toward Digital Arts & Video Production." },
  { re: /piano|violin|guitar|cello|flute|clarinet|trumpet|drum|\bsing|choir|\bband\b|orchestra|music|danc(e|ing)|ballet|bharatanatyam|kathak|theat(er|re)|drama|acting/i, pathways: { performing: 3 }, vibe: ["create"], clubs: ["navakala", "classicaldance", "asb"], bullet: "Music, dance or theater experience points toward the Performing Arts pathway.", tip: "Tell the band, choir, orchestra or drama teacher about your experience — placement above level 1 is sometimes possible." },
  { re: /debate|speech|essay|writing|poetry|journal|mock trial|model un|\bmun\b|\blaw\b|lawyer|politic|spelling bee|history bee/i, pathways: { humanities: 3 }, vibe: ["compete", "lead"], clubs: ["yale", "speechdebate", "mun", "acadeca"], bullet: "Speaking, writing or debate points toward Humanities & Law and Mock Trial/MUN." },
  { re: /math (olympiad|competition|club|team)|\bamc\b|mathcounts|olympiad|science fair|chess|rubik/i, pathways: { engineering: 1, cs: 1, biomed: 1 }, vibe: ["compete"], clubs: ["scibowl", "acadeca"], bullet: "Academic competitions suit Science Bowl, Math Club and Academic Decathlon.", tip: "Ask about a math placement review — competition success can support starting at a higher math level." },
  { re: /soccer|basketball|swim|track|cross country|running|football|baseball|softball|tennis|golf|volleyball|water polo|wrestl|cheer|athlet|\bsports?\b/i, vibe: ["sport"], bullet: "You play sports — check the Athletics tab for tryout dates and prep tips.", tip: "Get your sports physical done early; start conditioning before your season's tryouts." },
  { re: /captain|president|officer|student council|team lead|\bleader/i, vibe: ["lead"], clubs: ["asb", "nhs", "deca"], bullet: "Leadership experience fits ASB Leadership, NHS and club officer roles." },
  { re: /award|\bwon\b|first place|champion|medal|honor roll|straight a|top of my class/i, vibe: ["compete"], bullet: "Strong achievements suggest the High-Rigor plan may fit you — still keep to about two Honors/AP classes a year." },
  { re: /tutor|teach|mentor/i, vibe: ["serve", "lead"], clubs: ["keyclub", "nhs"], bullet: "Tutoring and mentoring show leadership and service — NHS and Key Club look for that." },
];

export function analyzeBackground(text: string): Insights {
  const out: Insights = { pathways: {}, vibe: [], clubs: {}, bullets: [], tips: [] };
  const t = (text ?? "").trim();
  if (!t) return out;
  for (const r of RULES) {
    const m = t.match(r.re);
    if (!m) continue;
    for (const [k, v] of Object.entries(r.pathways ?? {})) out.pathways[k as PathwayId] = (out.pathways[k as PathwayId] ?? 0) + (v as number);
    for (const v of r.vibe ?? []) if (!out.vibe.includes(v)) out.vibe.push(v);
    for (const c of r.clubs ?? []) out.clubs[c] ??= `Because you mentioned “${m[0].trim()}”`;
    out.bullets.push(`“${m[0].trim()}” → ${r.bullet}`);
    if (r.tip) out.tips.push(r.tip);
  }
  return out;
}
