import { analyzeBackground } from "./insights";
import {
  AG_AREAS, AGArea, COURSES, Course, DEPT_LABEL, Dept, GRAD_REQS, Grade, PATHWAYS, PATHWAY_ORDER,
  PathwayId, QUIZ, SCHEDULE_RULES, CLUBS, Club, DELTA_OPTIONS,
} from "@/data/mhhsData";

export type GenKind = "basic" | "balanced" | "rigor";
export type PlanKind = GenKind | "mine";
/** The plan each "How busy do you want to be?" answer opens. */
export const planForWorkload = (w: string): GenKind => (w === "heavy" ? "rigor" : w === "steady" ? "balanced" : "basic");
/** Honors/AP classes per year each option is built around. For High-Rigor this only guides what we suggest; it is not shown as a limit. */
export const WEIGHT_CAPS: Record<PlanKind, Record<number, number>> = {
  basic: { 9: 2, 10: 2, 11: 2, 12: 2 },
  balanced: { 9: 3, 10: 3, 11: 4, 12: 4 },
  rigor: { 9: 3, 10: 4, 11: 5, 12: 5 },
  mine: { 9: 5, 10: 5, 11: 5, 12: 5 },
};
export type SlotCat =
  | "english" | "math" | "science" | "history" | "bundle" | "pe" | "health"
  | "language" | "pathway" | "open";

export interface Profile {
  subjects: string[]; careers: string[]; math: string; workload: string;
  language: string; languageOther?: string; background?: string; creative: string; vibe: string[];
  /** 9–12 for a current student; missing for an incoming 9th grader */ grade?: Grade;
  /** use a dance class for the second year of PE (needs a PE waiver) */ dancePE?: boolean;
}
export const EMPTY_PROFILE: Profile = {
  subjects: [], careers: [], math: "m1", workload: "steady", language: "spanish", languageOther: "", background: "", creative: "art", vibe: [],
};

/** How a class went. "now" = taking it this year. Stays in the browser: see history.ts. */
export type Result = "C" | "D" | "F" | "now";

export interface Slot {
  id: string;            // stable within a plan: `${grade}-${cat}-${n}`
  grade: Grade;
  cat: SlotCat;
  label: string;
  courseId: string;
  seventh?: boolean;
  /** set only on classes from a finished or current year, which are locked */
  result?: Result | "hold"; // "hold" = a retake spot our grade list doesn't offer that year: 0 credits until a counselor confirms it
}
export interface Plan { /** last grade that is locked */ lockedThrough?: number;  kind: PlanKind; pathway: PathwayId; slots: Slot[]; outside?: { language: string }; dancePE?: boolean }

/* ─────────── Pathway scoring ─────────── */

export function scorePathways(p: Profile): { id: PathwayId; score: number }[] {
  const score: Record<string, number> = {};
  for (const id of PATHWAY_ORDER) score[id] = 0;
  for (const step of QUIZ) {
    if (step.id !== "subjects" && step.id !== "careers") continue;
    const picked = p[step.id];
    for (const o of step.options) if (picked.includes(o.id)) {
      for (const [k, v] of Object.entries(o.weights ?? {})) score[k] += v as number;
    }
  }
  for (const [k, v] of Object.entries(analyzeBackground(p.background ?? "").pathways)) score[k] += v as number;
  return PATHWAY_ORDER.map((id) => ({ id, score: score[id] }))
    .sort((a, b) => b.score - a.score || PATHWAY_ORDER.indexOf(a.id) - PATHWAY_ORDER.indexOf(b.id));
}
export function topPathways(p: Profile): PathwayId[] {
  const s = scorePathways(p);
  if (s[0].score === 0) return ["humanities", "business", "cs"];
  return s.slice(0, 3).map((x) => x.id);
}

/* ─────────── Plan generation ─────────── */

type Spec = { cat: SlotCat; label: string; seventh?: boolean };
const T6: Record<Grade, Spec[]> = {
  9: [{ cat: "english", label: "English" }, { cat: "math", label: "Math" }, { cat: "science", label: "Science" }, { cat: "bundle", label: "History + Health" }, { cat: "pe", label: "PE" }, { cat: "pathway", label: "Pathway" }],
  10: [{ cat: "english", label: "English" }, { cat: "math", label: "Math" }, { cat: "science", label: "Science" }, { cat: "history", label: "History" }, { cat: "pe", label: "PE" }, { cat: "pathway", label: "Pathway" }],
  11: [{ cat: "english", label: "English" }, { cat: "math", label: "Math" }, { cat: "science", label: "Science" }, { cat: "history", label: "History" }, { cat: "pathway", label: "Pathway" }, { cat: "language", label: "World Language" }],
  12: [{ cat: "english", label: "English" }, { cat: "history", label: "History" }, { cat: "pathway", label: "Pathway" }, { cat: "language", label: "World Language" }, { cat: "health", label: "Living Skills" }, { cat: "open", label: "Open Elective" }],
};
const T7: Record<Grade, Spec[]> = {
  9: T6[9],
  10: [{ cat: "english", label: "English" }, { cat: "math", label: "Math" }, { cat: "science", label: "Science" }, { cat: "history", label: "History" }, { cat: "pe", label: "PE" }, { cat: "pathway", label: "Pathway" }, { cat: "language", label: "World Language", seventh: true }],
  11: [{ cat: "english", label: "English" }, { cat: "math", label: "Math" }, { cat: "science", label: "Science" }, { cat: "history", label: "History" }, { cat: "pathway", label: "Pathway" }, { cat: "language", label: "World Language" }, { cat: "open", label: "Open Elective", seventh: true }],
  12: [{ cat: "english", label: "English" }, { cat: "math", label: "Math" }, { cat: "science", label: "Science" }, { cat: "history", label: "History" }, { cat: "pathway", label: "Pathway" }, { cat: "language", label: "World Language" }, { cat: "health", label: "Living Skills", seventh: true }],
};

/** [base, weighted-upgrade|null] per grade 9..12 (index 0..3) */
type Pair = [string, string | null];
function mathSeq(placement: string, kind: GenKind): (Pair | null)[] {
  const bal: Record<string, (Pair | null)[]> = {
    m1: [["math1", null], ["math2", "math2h"], ["math3", "math3h"], null],
    m2: [["math2h", null], ["math3", "math3h"], ["precalc", null], null],
  };
  const rig: Record<string, Pair[]> = {
    // Math 3 Honors goes straight to AP Calculus AB (2026–27 catalog); Pre-Calculus is optional
    m1: [["math1", null], ["math2h", null], ["math3h", null], ["apcalcab", null]],
    m2: [["math2h", null], ["math3h", null], ["apcalcab", null], ["apcalcbc", null]],
  };
  if (placement === "m3") placement = "m2"; // Math 3 is not offered in 9th grade
  return (kind === "rigor" ? rig : bal)[placement] ?? bal.m1;
}

function isWeighted(id: string) { return COURSES[id].weight !== "regular"; }

export function buildPlan(kind: GenKind, profile: Profile, pathwayId: PathwayId): Plan {
  const pathway = PATHWAYS[pathwayId];
  const rigor = kind === "rigor";
  const seven = rigor && profile.workload !== "light";
  const template = seven ? T7 : T6;
  const math = mathSeq(profile.math, kind);
  const lang = profile.language === "other" ? "xlang" : profile.language;
  const variant = ["band", "choir", "orch", "theater", "dance"].includes(profile.creative) ? profile.creative : "theater";

  // science: sequential picks for the 3rd/4th year
  const sciPrefs = rigor
    ? pathwayId === "biomed" ? ["apbio", "apchem"]
    // AP Physics C needs Physics Honors, which needs Math 3 Honors: only reachable if you start in Math 2
    : pathwayId === "engineering" ? (profile.math === "m1" ? ["physics", "physh"] : ["physics", "appc"])
    : pathway.lean === "stem" ? ["physics", "apchem"] : ["apes", "apbio"]
    : kind === "balanced" ? (pathway.lean === "stem" ? ["physics", "apes"] : ["earth", "apes"])
    : pathway.lean === "stem" ? ["physics", "earth"] : ["earth", "physics"];
  const sci3 = sciPrefs[0], sci4 = sciPrefs[1];

  // language years: with 7 periods start in 10th, otherwise 11th
  const langYear = (g: Grade) => (seven ? g - 9 : g - 10);

  // the 'open' slot: VAPA if the pathway doesn't already cover it
  const langDone = profile.language === "done";
  const perfCreative = ["band", "choir", "orch", "theater", "dance"].includes(profile.creative) ? profile.creative : null;
  const covered = pathway.vapa;
  const usedMathMax = Math.max(...math.filter(Boolean).map((m) => COURSES[m![0]].mathLevel ?? 0));
  // free slots (open electives, or world-language slots freed by outside credit) fill in this order
  const dancePE = !!profile.dancePE && profile.creative === "dance";
  const danceInPE = dancePE && pathwayId !== "performing"; // the dance pathway already has a dance class every year
  let perfLevel = danceInPE ? 4 : 0; const perfGrades = new Set<number>();
  const inPathway = new Set(pathway.seq.flatMap((x) => x.options)); // so an elective never repeats a pathway class
  const misc: string[] = [...(covered
    ? [...(usedMathMax < 4 && !seven ? ["stats"] : []), "psych", "leadership", "online", "yearbook"]
    : perfCreative ? ["psych", "leadership", "online", "yearbook"] : ["art1", "psych", "leadership", "online", "yearbook"]), "crimjust", "guitar"].filter((c) => !inPathway.has(c));
  const nextOpen = (g: Grade): string => {
    if (!covered && perfCreative && !perfGrades.has(g) && perfLevel < 4) { perfGrades.add(g); return `${perfCreative}${++perfLevel}`; }
    const i = misc.findIndex((c) => c !== "stats" || g === 12); // Statistics needs Math 3 done in an earlier year
    return (i >= 0 ? misc.splice(i, 1)[0] : undefined) ?? "psych";
  };

  const slots: Slot[] = [];
  const upgradeCandidates: Record<number, { slot: Slot; up: string }[]> = { 9: [], 10: [], 11: [], 12: [] };
  const counters: Record<string, number> = {};

  for (const g of [9, 10, 11, 12] as Grade[]) {
    for (const raw of template[g]) {
      const spec = raw.cat === "language" && langDone ? { ...raw, cat: "open" as SlotCat, label: "Open Elective" }
        : raw.cat === "pe" && g === 10 && dancePE ? { ...raw, cat: "open" as SlotCat, label: danceInPE ? "Dance (counts for PE)" : "Open Elective" } : raw;
      const n = (counters[`${g}-${spec.cat}`] = (counters[`${g}-${spec.cat}`] ?? 0) + 1);
      let base = ""; let up: string | null = null;
      switch (spec.cat) {
        case "english": base = `eng${g}`; up = COURSES[base].upgrade ?? null; break;
        case "math": { const pr = math[g - 9]; if (pr) { base = pr[0]; up = pr[1]; } break; }
        case "science":
          if (g === 9) base = "bio"; else if (g === 10) base = "chem"; else if (g === 11) base = sci3; else base = sci4;
          up = COURSES[base].upgrade ?? null; break;
        case "bundle": base = "globalhealth"; break;
        case "history": base = g === 10 ? "wh" : g === 11 ? "ush" : "govecon"; up = COURSES[base].upgrade ?? null; break;
        case "pe": base = g === 9 ? "pe1" : "pe2"; break;
        case "health": base = "adulting"; break;
        case "language": { const y = Math.max(1, Math.min(3, langYear(g))); base = `${lang}${y}`; up = COURSES[base].upgrade ?? null; break; }
        case "pathway": {
          const step = pathway.seq.find((s) => s.grade === g);
          if (!step) { base = nextOpen(g); up = COURSES[base].upgrade ?? null; break; } // pathway has no course this year
          let opts = step.options;
          if (pathwayId === "performing") opts = opts.filter((o) => o.startsWith(variant));
          base = kind !== "basic" ? opts.filter(isWeighted).slice(-1)[0] ?? opts[0] : opts[0];
          break;
        }
        case "open": {
          base = spec.label === "Dance (counts for PE)" ? "dance1" : nextOpen(g);
          up = COURSES[base].upgrade ?? null; break;
        }
      }
      if (!base) { // math slot unused in this plan
        base = "stats";
      }
      const slot: Slot = { id: `${g}-${spec.cat}-${n}`, grade: g, cat: spec.cat, label: spec.label, courseId: base, seventh: spec.seventh };
      slots.push(slot);
      if (up && !isWeighted(base)) upgradeCandidates[g].push({ slot, up });
    }
  }

  // Apply Honors/AP upgrades by priority until this option's per-year weight target is reached
  {
    const order: SlotCat[] = pathway.lean === "humanities"
      ? ["english", "history", "language", "math", "science", "open"]
      : pathway.lean === "stem"
        ? ["math", "science", "english", "history", "language", "open"]
        : ["english", "math", "science", "history", "language", "open"];
    for (const g of [9, 10, 11, 12] as Grade[]) {
      let count = slots.filter((s) => s.grade === g && isWeighted(s.courseId)).length;
      const cands = upgradeCandidates[g].sort((a, b) => order.indexOf(a.slot.cat) - order.indexOf(b.slot.cat));
      let aps = slots.filter((s) => s.grade === g && COURSES[s.courseId].weight === "ap").length;
      for (const c of cands) {
        if (count >= WEIGHT_CAPS[kind][g]) break;
        const isAP = COURSES[c.up].weight === "ap";
        if (isAP && aps >= SCHEDULE_RULES.maxApPerYear) continue; // the classes that matter most to the pathway come first in `order`
        if (c.up === "physh" && !slots.some((s) => s.grade < g && s.courseId === "math3h")) continue;
        c.slot.courseId = c.up; count++; if (isAP) aps++;
      }
      // still below target: swap generic electives for AP electives (AP Psychology, AP Human Geography, AP Seminar)
      if (kind !== "basic") {
        const generic = new Set(["psych", "leadership", "online", "yearbook", "stats"]);
        const apPool = ["appsych", "aphg", "apsem"].filter((id) => COURSES[id].grades.includes(g) && !slots.some((s) => s.courseId === id));
        for (const s of slots.filter((x) => x.grade === g && x.cat === "open" && generic.has(x.courseId))) {
          if (count >= WEIGHT_CAPS[kind][g] || aps >= SCHEDULE_RULES.maxApPerYear || !apPool.length) break;
          s.courseId = apPool.shift()!; count++; aps++;
        }
      }
    }
  }
  return { kind, pathway: pathwayId, slots, outside: langDone ? { language: profile.languageOther?.trim() || "a world language" } : undefined, dancePE };
}

/* ─────────── Analysis ─────────── */

/* ─────────── Custom courses & edits ─────────── */

const customCache = new Map<string, Course>();
export function encodeCustom(c: { name: string; dept: Dept; weight: Course["weight"]; ag: AGArea | ""; credits: number }): string {
  return "custom:" + JSON.stringify({ n: c.name.slice(0, 60), d: c.dept, w: c.weight, a: c.ag, c: c.credits });
}
export function courseOf(id: string): Course {
  if (!id.startsWith("custom:")) return COURSES[id];
  const hit = customCache.get(id); if (hit) return hit;
  const x = JSON.parse(id.slice(7)) as { n: string; d: Dept; w: Course["weight"]; a: AGArea | ""; c: number };
  const c: Course = {
    id, name: x.n, dept: x.d, grades: [9, 10, 11, 12], weight: x.w, credits: { [x.d]: x.c }, ag: x.a ? { [x.a]: x.c } : {},
    desc: "A custom course you added.", verified: false, note: "Custom course — confirm it exists at MHHS and counts toward the area you expect.",
  };
  customCache.set(id, c); return c;
}

/** Apply the student's added / removed classes on top of a generated plan. */
export function applyEdits(plan: Plan, overrides: Record<string, string>): Plan {
  const k = plan.kind;
  const removed = new Set<string>(); const added: Slot[] = [];
  for (const [key, val] of Object.entries(overrides)) {
    if (!key.startsWith(`${k}:`)) continue;
    const rest = key.slice(k.length + 1);
    if (plan.lockedThrough && parseInt(rest.replace(/^[-+]/, ""), 10) <= plan.lockedThrough) continue; // finished years can't be edited
    if (rest.startsWith("-")) removed.add(rest.slice(1));
    else if (rest.startsWith("+")) { const id = rest.slice(1); added.push({ id, grade: parseInt(id, 10) as Grade, cat: "open", label: "Added class", courseId: val }); }
  }
  const slots = [...plan.slots.filter((s) => !removed.has(s.id)), ...added].sort((a, b) => a.grade - b.grade);
  return { ...plan, slots };
}
export function nextAddedId(overrides: Record<string, string>, kind: PlanKind, grade: Grade): string {
  let n = 1; while (`${kind}:+${grade}-added-${n}` in overrides) n++;
  return `${grade}-added-${n}`;
}

export function gradeStats(plan: Plan, overrides: Record<string, string>, grade: Grade) {
  const rows = resolved(plan, overrides).filter((r) => r.slot.grade === grade);
  const ss = rows.map((r) => r.slot), courses = rows.map((r) => r.course);
  const credits = ss.reduce((a, s, i) => a + (s.result === "F" || s.result === "hold" ? 0 : sumCredits(courses[i])), 0);
  const weighted = courses.filter((c) => c.weight !== "regular").length;
  const outsideDay = courses.filter((c) => c.source === "delta").length; // taken outside the school day
  const outsideWeighted = courses.filter((c) => c.source && c.weight !== "regular").length; // Delta classes you chose are not counted against the target
  const cap = plan.kind === "rigor" ? null : WEIGHT_CAPS[plan.kind][grade]; // "Challenge me" has no Honors/AP limit
  const aps = courses.filter((c) => c.weight === "ap").length;
  const has = (id: string) => courses.some((c) => c.id === id);
  const periods = ss.length - outsideDay;
  return {
    credits, weighted, periods, outsideDay, cap, over: cap !== null && weighted - outsideWeighted > cap,
    aps, manyAPs: aps > SCHEDULE_RULES.maxApPerYear, hardPair: has("apchem") && has("appc"), short: Math.max(0, 6 - periods),
  };
}
export const sumCredits = (c: Course) => Object.values(c.credits).reduce((a, b) => a + (b ?? 0), 0);

export function resolved(plan: Plan, overrides: Record<string, string>): { slot: Slot; course: Course }[] {
  return plan.slots.map((s) => {
    const swapped = overrides[`${plan.kind}:${s.id}`];
    // a held spot swapped for another class is a normal planned class
    return { slot: s.result === "hold" && swapped && swapped !== s.courseId ? { ...s, result: undefined } : s, course: courseOf(swapped ?? s.courseId) };
  });
}
/** Class name for the student's own screen and printout. Never use it for anything shared: the label gives a result away. */
export const classLabel = (slot: Slot, course: Course) => (slot.result === "hold" ? `${course.name}${slot.label === "Retake" ? " retake" : ""}: confirm with your counselor` : course.name);
/** The same for anything that leaves the browser: it says to check the class, never why. */
export const publicLabel = (slot: Slot, course: Course) => (slot.result === "hold" ? `${course.name}: confirm with counselor` : course.name);

/**
 * The classes that earn something. A class that wasn't passed earns nothing, a D earns credits but no A–G,
 * and repeating a class you passed never counts its credits twice.
 */
function countedCourses(plan: Plan, overrides: Record<string, string>): Course[] {
  const rows = resolved(plan, overrides);
  if (!rows.some((r) => r.slot.result)) return rows.map((r) => r.course);
  const passed = new Map(rows.filter((r) => r.slot.result && r.slot.result !== "F" && r.slot.result !== "hold").map((r) => [r.course.id, r.slot.result!]));
  return rows.flatMap(({ slot, course }) => {
    if (slot.result === "F" || slot.result === "hold") return [];
    if (slot.result === "D") return [{ ...course, ag: {} }];
    if (slot.result) return [course];
    const before = course.id.startsWith("custom:") ? undefined : passed.get(course.id);
    return before === "D" ? [{ ...course, credits: {} }] : before ? [] : [course];
  });
}

export function analyze(plan: Plan, overrides: Record<string, string>) {
  const list = countedCourses(plan, overrides);
  const earned: Record<Dept, number> = { english: 0, math: 0, science: 0, history: 0, language: 0, vapa: 0, pe: 0, health: 0, elective: 0 };
  for (const c of list) for (const [d, v] of Object.entries(c.credits)) earned[d as Dept] += v as number;
  // An approved PE waiver plus one year of dance covers the second PE year (10 credits at most)
  const danceWaiver = !!plan.dancePE && list.some((c) => /^dance\d$|^hiphop$/.test(c.id));
  const need = (id: string) => GRAD_REQS.find((r) => r.id === id)!.credits - (id === "pe" && danceWaiver ? 10 : 0);
  const langVapa = Math.min(10, earned.language + earned.vapa);
  const used =
    Math.min(earned.english, need("english")) + Math.min(earned.math, need("math")) +
    Math.min(earned.science, need("science")) + Math.min(earned.history, need("history")) +
    langVapa + Math.min(earned.pe, need("pe")) + Math.min(earned.health, need("health"));
  const total = list.reduce((a, c) => a + sumCredits(c), 0);
  const electives = total - used;
  const grad = [
    { id: "english", label: "English", have: earned.english, need: need("english") },
    { id: "math", label: "Math", have: earned.math, need: need("math") },
    { id: "science", label: "Science", have: earned.science, need: need("science") },
    { id: "history", label: "History", have: earned.history, need: need("history") },
    { id: "language", label: "Language / VAPA", have: earned.language + earned.vapa, need: 10 },
    { id: "pe", label: danceWaiver ? "PE (dance covers year 2)" : "PE", have: earned.pe, need: need("pe") },
    { id: "health", label: "Health / Living", have: earned.health, need: need("health") },
    { id: "elective", label: "Electives", have: electives, need: need("elective") },
  ].map((r) => ({ ...r, met: r.have >= r.need }));

  const agEarned: Record<AGArea, number> = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0 };
  for (const c of list) for (const [a, v] of Object.entries(c.ag)) agEarned[a as AGArea] += v as number;
  // UC counts surplus a–f courses toward the area g college-prep elective
  for (const a of AG_AREAS) if (a.id !== "g") agEarned.g += Math.max(0, agEarned[a.id] - a.required * 10);
  if (plan.lockedThrough) { // A–G language years must be in the same language
    const per: Record<string, number> = {};
    for (const c of list) if (c.ag.e) { const l = c.id.startsWith("custom:") ? c.id : c.id.replace(/\d$/, ""); per[l] = (per[l] ?? 0) + c.ag.e; }
    agEarned.g -= Math.max(0, agEarned.e - 20); agEarned.e = Math.max(0, ...Object.values(per)); agEarned.g += Math.max(0, agEarned.e - 20);
  }
  if (plan.outside) agEarned.e += 20; // provisional: outside-school language, pending counselor verification
  const ag = AG_AREAS.map((a) => {
    const years = agEarned[a.id] / 10;
    const status: "met" | "rec" | "gap" = years >= a.recommended ? "rec" : years >= a.required ? "met" : "gap";
    return { ...a, years, status };
  });
  const gradOK = grad.every((g) => g.met) && total >= SCHEDULE_RULES.totalCredits;
  const agOK = ag.every((a) => a.status !== "gap");
  return { total, grad, ag, gradOK, agOK, outside: plan.outside, danceWaiver };
}

/* ─────────── Swap options & prerequisites ─────────── */

const PLACEMENT_SATISFIES: Record<string, string[]> = { m1: [], m2: ["math1"], m3: ["math1", "math2"] };

export function priorCourseIds(plan: Plan, overrides: Record<string, string>, grade: Grade, profile: Profile): Set<string> {
  const s = new Set<string>(PLACEMENT_SATISFIES[profile.math] ?? []);
  for (const { slot, course } of resolved(plan, overrides)) {
    if (slot.grade >= grade || slot.result === "hold") continue;
    if (slot.result) for (const id of placedPast(course)) s.add(id);
    if (slot.result === "F") continue;
    const ids = [course.id, ...(slot.result ? standsFor(course.id) : [])];
    for (const id of ids) s.add(slot.result === "D" ? `D:${id}` : id);
  }
  return s;
}
/** Earlier levels you must have finished or skipped to be placed in this math or language class. */
function placedPast(c: Course): string[] {
  if (c.dept === "math" && c.mathLevel) return ["math1", "math2"].slice(0, Math.max(0, c.mathLevel - 1));
  if (c.dept === "language" && /^[a-z]+\d$/.test(c.id)) return Array.from({ length: Number(c.id.slice(-1)) - 1 }, (_, i) => c.id.slice(0, -1) + (i + 1));
  return [];
}
/** MHHS classes that a Delta class, or Tech Business Communications, takes the place of. */
export function standsFor(id: string): string[] {
  return id === "tbc1" ? ["eng11"] : id === "tbc2" ? ["eng12"] : DELTA_OPTIONS.find((o) => o.courseId === id)?.replaces ?? [];
}
/** Our data asks for a C or better: every CTE pathway class, and any class whose prerequisite says so. */
export const needsC = (c: Course) => (!!c.pathway && PATHWAYS[c.pathway].cte) || /\b[BC] or (better|higher)/i.test(c.prereqText ?? "");
export function prereqMet(course: Course, prior: Set<string>) {
  if (!course.prereq || course.prereq.length === 0) return true;
  return course.prereq.some((p) => prior.has(p) || (prior.has(`D:${p}`) && !needsC(course)));
}
/** Classes finished with a C or better, or being taken now. */
export const passedIds = (plan: Plan) => new Set(plan.slots.filter((s) => s.result === "C" || s.result === "now").map((s) => s.courseId));

export function optionsFor(slot: Slot, plan: Plan, overrides: Record<string, string>, profile: Profile): Course[] {
  const done = passedIds(plan);
  const all = Object.values(COURSES).filter((c) => !c.source && !done.has(c.id));
  const g = slot.grade;
  const fits = (c: Course) => c.grades.includes(g);
  const pathway = PATHWAYS[plan.pathway];
  switch (slot.cat) {
    case "english": {
      // Tech Business Communications counts as English; don't offer it again if another slot already has it
      const elsewhere = new Set(resolved(plan, overrides).filter((x) => x.slot.id !== slot.id).map((x) => x.course.id));
      return all.filter((c) => c.dept === "english" && fits(c) && !(c.pathway && elsewhere.has(c.id)));
    }
    case "math": return all.filter((c) => c.dept === "math" && fits(c));
    case "science": return all.filter((c) => c.dept === "science" && fits(c));
    case "history": return all.filter((c) => c.dept === "history" && fits(c) && c.id !== "globalhealth");
    case "bundle": return [COURSES.globalhealth];
    case "pe": return all.filter((c) => c.dept === "pe" && fits(c));
    case "health": return [COURSES.adulting];
    case "language": return all.filter((c) => c.dept === "language" && fits(c));
    case "pathway": {
      const step = pathway.seq.find((s) => s.grade === g);
      return (step?.options ?? []).filter((o) => !done.has(o)).map((o) => COURSES[o]);
    }
    case "open":
      return all.filter((c) => fits(c) && (!c.pathway || c.pathway === "performing") && ["elective", "vapa", "language", "math", "science"].includes(c.dept) && c.id !== "globalhealth")
        .concat(all.filter((c) => c.pathway && c.pathway !== plan.pathway && c.pathway !== "performing" && c.tier === "Introductory" && fits(c) && c.pathway !== "humanities"));
  }
}

/* ─────────── Club matching ─────────── */

export const PINNED_CLUB = "mustang-made";

export function matchClubs(profile: Profile, active?: PathwayId | null): (Club & { score: number; why?: string })[] {
  // the pathway chosen in the planner counts most; then the quiz favourites
  const tops = active ? [active, ...topPathways(profile).filter((p) => p !== active)] : topPathways(profile);
  const bg = analyzeBackground(profile.background ?? "");
  return CLUBS.map((c) => {
    let score = 0; let why: string | undefined;
    if (bg.clubs[c.id]) { score += 3; why = bg.clubs[c.id]; }
    for (const v of bg.vibe) if (c.tags.includes(v)) score += 0.5;
    tops.forEach((p, i) => {
      if (!c.pathways.includes(p)) return;
      const focus = c.pathways.length <= 2 ? 1 : 0.5; // clubs built for a pathway beat general ones
      score += (i === 0 ? 6 : Math.max(0, 3 - i)) * focus;
      if (i === 0 && c.kind === "Career (CTSO)") { score += 4; why ??= `The career club for ${PATHWAYS[p].name}.`; } // DECA, HOSA, SkillsUSA, TSA
      else if (i === 0 && !why && focus === 1) why = `Fits ${PATHWAYS[p].name}.`;
    });
    for (const v of profile.vibe) if (c.tags.includes(v)) score += 1;
    if (c.id === PINNED_CLUB) { score += 100; why = "Featured club: a great one to check out."; }
    return { ...c, score, why };
  }).sort((a, b) => b.score - a.score);
}

/* ─────────── Export helpers ─────────── */

export function planAsText(plan: Plan, overrides: Record<string, string>, name: string): string {
  const lines = [`${name || "Student"} — MHHS 4-Year Plan (${plan.kind === "basic" ? "Essentials / A–G" : plan.kind === "balanced" ? "Balanced" : plan.kind === "mine" ? "My plan" : "High-Rigor"})`, `Pathway: ${PATHWAYS[plan.pathway].name}`, ""];
  for (const g of [9, 10, 11, 12] as Grade[]) {
    lines.push(`Grade ${g}`);
    resolved(plan, overrides).filter((x) => x.slot.grade === g).forEach((x, i) => {
      const w = x.course.weight === "ap" ? " (AP)" : x.course.weight === "honors" ? " (Honors)" : "";
      lines.push(`  ${i + 1}. ${publicLabel(x.slot, x.course)}${x.slot.result === "hold" ? " (0 credits)" : w}`);
    });
    lines.push("");
  }
  return lines.join("\n");
}

/* ─────────── Imported ("my own") plan ─────────── */

export type ImportedPlan = Record<number, string[]>; // grade → course ids (catalog ids or custom:…)

const norm = (t: string) => t.toLowerCase().replace(/u\.s\.?/g, "us").replace(/&/g, " and ").replace(/\bi{1,3}\b/g, (m) => String(m.length)).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const STOP = new Set(["and", "the", "of", "to", "in", "a", "course", "class", "period"]);
const toks = (t: string) => norm(t).split(" ").filter((w) => w && !STOP.has(w)).map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

/** Best catalog match for a free-text course name (screenshot text), or null if nothing is close. */
export function matchCourseName(raw: string, grade?: number): string | null {
  const n = norm(raw).replace(/^eng\b/, "english").replace(/\balg(ebra)? ?2\b/, "algebra 2");
  if (!n) return null;
  const num = raw.match(/\b\d{3}\b/)?.[0];
  if (/^(pe|p e|physical education|physical ed)\b/.test(n)) return grade === 9 ? "pe1" : "pe2";
  const wantAP = /\bap\b|advanced placement/.test(n), wantH = /\bhonors?\b|\bh\b$/.test(n);
  const a = new Set(toks(n).filter((w) => w !== "ap" && w !== "honor" && w !== "h"));
  let best: { id: string; score: number } | null = null;
  for (const c of Object.values(COURSES)) {
    if (c.id.startsWith("xlang")) continue;
    if (c.source && !/delta|pols|econ|hist c|engl c|psyc|\baj\b/.test(n)) continue;
    if (num && c.num && c.num.split(" + ").includes(num)) { return c.id; }
    const nameToks = new Set(toks(c.name).filter((w) => w !== "ap" && w !== "honor"));
    if (!nameToks.size || !a.size) continue;
    let hit = 0, wordHit = 0; a.forEach((w) => { if (nameToks.has(w)) { hit++; if (!/^\d+$/.test(w)) wordHit++; } });
    if (wordHit === 0) continue; // a number alone ("2") is not enough
    let score = (hit / Math.max(a.size, nameToks.size)) * 10;
    if (wantAP === (c.weight === "ap")) score += 1.5; else score -= 2;
    if (wantH === (c.weight === "honors")) score += 1; else score -= wantH ? 1 : 2.5;
    if (grade && c.grades.includes(grade)) score += 0.5;
    if (norm(c.name) === n) score += 5;
    if (!best || score > best.score) best = { id: c.id, score };
  }
  return best && best.score >= 6 ? best.id : null;
}

const DEPT_SLOT: Partial<Record<Dept, SlotCat>> = { english: "english", math: "math", science: "science", history: "history", language: "language", pe: "pe", health: "health" };

/** Turn imported course ids into a Plan whose slots work with the same swap/add/remove tools. */
export function buildImported(rows: ImportedPlan, pathwayId: PathwayId): Plan {
  const slots: Slot[] = [];
  for (const g of [9, 10, 11, 12] as Grade[]) {
    (rows[g] ?? []).forEach((id, i) => {
      const c = courseOf(id);
      const cat: SlotCat = c.id === "globalhealth" ? "bundle" : c.pathway ? "pathway" : DEPT_SLOT[c.dept] ?? "open";
      slots.push({ id: `${g}-${cat}-${i + 1}`, grade: g, cat, label: DEPT_LABEL[c.dept] ?? "Class", courseId: id, seventh: i >= 6 });
    });
  }
  return { kind: "mine", pathway: pathwayId, slots };
}

/** The pathway whose courses appear most in an imported plan. */
export function guessPathway(rows: ImportedPlan): PathwayId | null {
  const n: Record<string, number> = {};
  for (const ids of Object.values(rows)) for (const id of ids) { const p = courseOf(id)?.pathway; if (p) n[p] = (n[p] ?? 0) + 1; }
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return (top?.[0] as PathwayId) ?? null;
}

/* ─────────── Delta College / outside courses ─────────── */

export interface OutsideState { ids: string[]; grades: Record<string, number>; extras: string[] }
export const EMPTY_OUTSIDE: OutsideState = { ids: [], grades: {}, extras: [] };

/**
 * The student's overrides plus the Delta choices: each pick replaces the MHHS class it stands in for
 * (in every plan option) or, for on-campus electives, adds a class in the chosen grade.
 */
export function effectiveOverrides(
  profile: Profile | null, pathway: PathwayId | null, imported: ImportedPlan | null,
  overrides: Record<string, string>, outside: OutsideState,
  make: (kind: GenKind, profile: Profile, pathway: PathwayId) => Plan = buildPlan, makeMine: (rows: ImportedPlan, pathway: PathwayId) => Plan = buildImported,
): Record<string, string> {
  if (!outside.ids.length) return overrides;
  const eff = { ...overrides };
  const active = pathway ?? (profile ? topPathways(profile)[0] : "humanities");
  const plans: Plan[] = [];
  if (profile) for (const k of ["basic", "balanced", "rigor"] as const) plans.push(make(k, profile, active));
  if (imported) plans.push(makeMine(imported, active));
  for (const base of plans) {
    const plan = applyEdits(base, overrides);
    const rows = resolved(plan, overrides);
    for (const id of outside.ids) {
      const opt = DELTA_OPTIONS.find((o) => o.id === id); if (!opt) continue;
      if (opt.replaces) {
        const hit = rows.find((r) => !r.slot.result && (opt.replaces!.includes(r.course.id) || opt.replaces!.includes(overrides[`${plan.kind}:${r.slot.id}`] ?? "")));
        if (hit) eff[`${plan.kind}:${hit.slot.id}`] = opt.courseId;
      } else {
        const g = outside.grades[id] ?? 11;
        eff[`${plan.kind}:+${g}-outside-${id}`] = opt.courseId;
      }
    }
  }
  return eff;
}
