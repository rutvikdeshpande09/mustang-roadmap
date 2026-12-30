import { COURSES, Course, DELTA_OPTIONS, GRAD_REQS, Grade, PATHWAYS, PathwayId, SCHEDULE_RULES } from "@/data/mhhsData";
import {
  GenKind, ImportedPlan, Plan, PlanKind, Profile, Result, Slot, analyze, applyEdits, buildImported, buildPlan, courseOf, prereqMet, priorCourseIds, publicLabel, resolved, sumCredits,
} from "./planner";

/**
 * What a current student has finished and is taking now.
 *
 * PRIVACY: results (C or better / D / not passed) are kept in this browser only. Anything that leaves the browser
 * (share links, the advisor, accounts) must go through publicRows / publicPlan, never through a raw plan.
 */
export interface HistoryRow { g: Grade; id: string; r: Result }
export interface History { grade: Grade; rows: HistoryRow[]; /** "I'm only taking this many classes this year", confirmed by the student */ fewer?: number }

export const FULL_YEAR = 6;
/** This year has fewer than 6 classes entered, and the student hasn't said that's all of them. */
export function unfinishedYear(h: History): { entered: number; text: string } | null {
  const entered = h.rows.filter((r) => r.g === h.grade).length;
  if (entered >= FULL_YEAR || h.fewer === entered) return null;
  return { entered, text: `You entered ${entered} of ${FULL_YEAR} classes for ${h.grade}th grade. Add the rest for an accurate plan.` };
}

const GRADES: Grade[] = [9, 10, 11, 12];
const LANGS = ["spanish", "french", "chinese", "xlang"];
const PERF = /^(band|choir|orch|theater|dance)(\d)$/;

/** First year still to plan. This year counts as set once the student has entered its classes. 13 = nothing left. */
export const firstOpen = (h: History): number => (h.rows.some((r) => r.g === h.grade) ? h.grade + 1 : h.grade);
export const historyLanguage = (h: History | null): string | null => {
  const level = (l: string) => Math.max(0, ...(h?.rows ?? []).map((r) => (r.id.startsWith(l) && /\d$/.test(r.id) ? Number(r.id.slice(-1)) : 0)));
  const best = [...LANGS].sort((a, b) => level(b) - level(a))[0];
  return level(best) > 0 ? best : null;
};

/* ─────────── "Is this the same class?" ─────────── */

const REGULAR: Record<string, string> = {};
// Physics Honors is a second physics class, not the honors version of Physics in the Universe
for (const c of Object.values(COURSES)) if (c.upgrade && c.id !== "physics") REGULAR[c.upgrade] = c.id;
/** Same key = the same class at another level, or its Delta version. */
export function classKey(id: string): string {
  const base = DELTA_OPTIONS.find((o) => o.courseId === id)?.replaces?.[0] ?? id;
  return REGULAR[base] ?? base;
}

/** Classes the requirements depend on one by one, so an unrelated class can't stand in for them. */
function requiredByName(id: string): boolean {
  const c = courseOf(id), key = classKey(id);
  // Biology is the only life science class in our science list, and every other PE class builds on Freshman PE
  return ["english", "history", "health"].includes(c.dept) || ["math1", "math2", "globalhealth", "bio", "pe1"].includes(key);
}

/* ─────────── Building the years that are left ─────────── */

function lockedSlots(h: History, pathway: PathwayId): Slot[] {
  const rows = [...h.rows].filter((r) => r.g < firstOpen(h)).sort((a, b) => a.g - b.g);
  const byGrade: ImportedPlan = { 9: [], 10: [], 11: [], 12: [] };
  for (const r of rows) byGrade[r.g].push(r.id);
  const n: Record<number, number> = {};
  return buildImported(byGrade, pathway).slots.map((s, i) => ({ ...s, id: `${s.grade}-done-${(n[s.grade] = (n[s.grade] ?? 0) + 1)}`, seventh: undefined, result: rows[i].r }));
}

/** Everything finished and in progress, with nothing planned after it. */
export function finishedPlan(h: History, profile: Profile, pathway: PathwayId, kind: PlanKind = "basic"): Plan {
  return {
    kind, pathway, slots: lockedSlots(h, pathway), lockedThrough: firstOpen(h) - 1, dancePE: profile.dancePE,
    outside: profile.language === "done" && !historyLanguage(h) ? { language: profile.languageOther?.trim() || "a world language" } : undefined,
  };
}

const ELECTIVES = ["psych", "yearbook", "crimjust", "journ1", "law", "online", "leadership", "workexp", "guitar", "art1", "cer1"];

/** What can go in one year, given everything before it. */
function picker(plan: Plan, g: Grade, kind: GenKind, profile: Profile, h: History) {
  const prior = priorCourseIds(plan, {}, g, profile);
  const used = new Set(plan.slots.filter((s) => s.result !== "F").map((s) => classKey(s.courseId)));
  // after a D or a class that wasn't passed, plan the regular level in that subject
  const steady = (dept: string) => !h.rows.some((r) => (r.r === "F" || r.r === "D") && courseOf(r.id).dept === dept);
  const has = (...ids: string[]) => ids.some((id) => prior.has(id) || prior.has(`D:${id}`));
  const free = (id: string) => !!COURSES[id] && COURSES[id].grades.includes(g) && !used.has(classKey(id));
  const can = (id: string) => free(id) && prereqMet(COURSES[id], prior);
  const first = (ids: string[]) => ids.find(can) ?? null;

  const heldNow = (id: string) => plan.slots.some((s) => s.result === "hold" && s.grade === g && s.courseId === id);
  const heldBefore = (id: string) => plan.slots.some((s) => s.result === "hold" && s.grade < g && s.courseId === id);
  const math = (suggested?: string): string | null => {
    if (heldNow("math1") || heldNow("math2")) return null; // one step of the sequence at a time
    // keep the level buildPlan suggested, unless the student is retaking that class
    const level = (id: string) => (suggested && classKey(suggested) === classKey(id) && steady("math") && can(suggested) ? suggested : id);
    const honors = (id: string) => (kind === "rigor" && steady("math") && can(`${id}h`) ? `${id}h` : level(id));
    const past3 = has("math3", "math3h", "precalc", "apcalcab", "apcalcbc", "stats", "apstats");
    if (past3) {
      const calc = has("apcalcab", "apcalcbc");
      return first(kind === "rigor" ? ["apcalcbc", "apcalcab", ...(calc ? [] : ["precalc"]), "apstats", "stats"] : [...(calc ? [] : ["precalc"]), "stats"]);
    }
    if (has("math2", "math2h")) return can("math3") ? honors("math3") : null;
    if (has("math1")) return can("math2") ? honors("math2") : null;
    // Math 1 not passed: our list only has it in 9th grade, so keep the sequence going and let the prerequisite warning show
    return can("math1") ? "math1" : free("math2") ? "math2" : null;
  };
  const language = (): string | null => {
    const lang = historyLanguage(h) ?? (profile.language === "done" ? null : profile.language === "other" ? "xlang" : profile.language);
    if (!lang) return null;
    const next = [1, 2, 3, 4].find((n) => !has(`${lang}${n}`) && !used.has(`${lang}${n}`));
    return next && (next < 4 || kind === "rigor") && can(`${lang}${next}`) ? `${lang}${next}` : null;
  };
  const science = (suggested?: string): string | null =>
    first([...h.rows.filter((r) => r.r === "F" && courseOf(r.id).dept === "science").map((r) => classKey(r.id)), ...(suggested ? [...(steady("science") ? [suggested] : []), classKey(suggested)] : []), "bio", "chem", "physics", "earth", "apes"].filter((id) => steady("science") || COURSES[id].weight === "regular"))
      ?? (heldBefore("bio") && free("chem") ? "chem" : null); // like Math 2 after a held Math 1: keep going, and the prerequisite note shows
  const pathway = (): string | null => {
    const seq = PATHWAYS[plan.pathway].seq;
    const mine = plan.slots.map((s) => PERF.exec(s.courseId)?.[1]).find(Boolean) ?? (PERF.test(`${profile.creative}1`) ? profile.creative : "theater");
    const pick = (ids: string[]) => {
      const ok = ids.filter((id) => (plan.pathway === "performing" ? id.startsWith(mine) : true) && can(id));
      return (kind === "basic" ? ok[0] : ok.filter((id) => COURSES[id].weight !== "regular").slice(-1)[0] ?? ok[0]) ?? null;
    };
    const now = seq.find((s) => s.grade === g);
    return (now && pick(now.options)) ?? seq.filter((s) => !s.options.some((o) => used.has(classKey(o)))).map((s) => pick(s.options)).find(Boolean) ?? null;
  };
  const open = (suggested?: string): string | null => {
    const perf = suggested && PERF.exec(suggested);
    return first([...(perf ? [1, 2, 3, 4].map((n) => `${perf[1]}${n}`) : suggested ? [suggested] : []), ...ELECTIVES]);
  };
  const pe = () => first(["pe2", "pe2lf", "pe2rs", "pe2yg"]) ?? (heldBefore("pe1") && free("pe2") ? "pe2" : null);
  return { free, can, has, first, steady, math, language, science, pathway, open, pe };
}

/** Lower is better. Graduation gaps always outweigh A–G gaps, which outweigh a class missing its prerequisite. */
function gapScore(plan: Plan, profile: Profile): number {
  const a = analyze(plan, {});
  const grad = a.grad.reduce((n, r) => n + Math.max(0, r.need - r.have) * (r.id === "elective" ? 0.5 : 1), 0) + Math.max(0, SCHEDULE_RULES.totalCredits - a.total) * 0.2; // named subjects before electives
  const ag = a.ag.reduce((n, r) => n + Math.max(0, r.required - r.years), 0);
  let unmet = 0;
  for (const g of GRADES) { const prior = priorCourseIds(plan, {}, g, profile); unmet += plan.slots.filter((s) => s.grade === g && !s.result && !prereqMet(courseOf(s.courseId), prior)).length; }
  return grad * 1000 + ag * 1000 + unmet * 200;
}

/** buildPlan for a current student: finished years stay as they were, and only the years left are planned. */
export function buildRemaining(kind: GenKind, profile: Profile, pathway: PathwayId, h: History): Plan {
  const start = firstOpen(h);
  const ahead = h.rows.some((r) => r.r !== "F" && (courseOf(r.id).mathLevel ?? 0) > r.g - 8);
  const base = buildPlan(kind, { ...profile, math: ahead ? "m2" : "m1", language: historyLanguage(h) ?? profile.language }, pathway);
  const plan: Plan = { ...finishedPlan(h, profile, pathway, kind) };

  const kept = new Set(h.rows.filter((r) => r.r !== "F").map((r) => classKey(r.id)));
  const redo = Array.from(new Set(h.rows.filter((r) => r.r === "F" && requiredByName(r.id)).map((r) => classKey(r.id)))).filter((id) => COURSES[id] && !kept.has(id));
  const hold = (id: string, g: Grade): Slot => {
    const d = COURSES[id].dept;
    return { id: `${g}-retake-${id}`, grade: g, cat: (["english", "math", "science", "history", "pe", "health"].includes(d) ? d : "open") as Slot["cat"], label: "Retake", courseId: id, result: "hold" };
  };

  for (const g of GRADES.filter((x) => x >= start)) {
    const waiting = (id: string) => redo.includes(id) && !COURSES[id].grades.some((x) => x >= g) && !plan.slots.some((s) => s.courseId === id && s.result !== "F");
    for (const s of base.slots.filter((x) => x.grade === g)) {
      const p = picker(plan, g, kind, profile, h);
      let id: string | null;
      // Math 1 and Freshman PE come before everything else in their subject, so the retake takes that subject's spot
      const firstStep = s.cat === "math" && !p.has("math2", "math2h") ? "math1" : s.cat === "pe" ? "pe1" : null;
      if (firstStep && waiting(firstStep)) { plan.slots.push(hold(firstStep, g)); continue; }
      switch (s.cat) {
        case "math": id = p.math(s.courseId); break;
        case "language": id = p.language(); break;
        case "science": id = p.science(s.courseId); break;
        case "pathway": id = p.pathway(); break;
        case "pe": { const need = analyze(plan, {}).grad.find((r) => r.id === "pe")!; id = need.met ? null : p.free("pe1") ? "pe1" : p.pe() ?? (p.free("pe2") ? "pe2" : null); break; }
        case "open": id = p.open(s.courseId); break;
        // English, history and health go by grade level. After a class that wasn't passed, plan the regular level.
        default: { const reg = classKey(s.courseId); id = !p.free(reg) ? null : p.steady(s.cat) && p.can(s.courseId) ? s.courseId : reg; }
      }
      const spare = !id;
      id ??= p.open();
      if (id) plan.slots.push(spare ? { ...s, cat: "open", label: "Open Elective", courseId: id } : { ...s, courseId: id });
    }
    placeRetakes(g);
  }
  return coverGaps(plan, kind, profile, h, start);

  /** A required class that wasn't passed always gets a spot: the class itself if this year offers it, or a held one if no later year does. */
  function placeRetakes(g: Grade) {
    // Math 2 comes after Math 1 and graduation needs both, so a held Math 1 can push Math 2 past the last year our list offers it
    const next = !redo.includes("math2") && plan.slots.some((s) => s.result === "hold" && s.courseId === "math1" && s.grade < g) ? ["math2"] : [];
    for (const id of [...redo, ...next]) {
      if (plan.slots.some((s) => s.result !== "F" && classKey(s.courseId) === id) || COURSES[id].grades.some((x) => x > g)) continue;
      if (id === "math2" && plan.slots.some((s) => s.result === "hold" && s.grade === g && s.courseId === "math1") && g < 12) continue; // Math 1 first
      const here = plan.slots.filter((s) => s.grade === g);
      const out = (["open", "language", "pathway"] as const).map((cat) => here.filter((s) => s.cat === cat).pop()).find(Boolean);
      if (!out && here.length >= 7) continue; // no room: try the next year
      const p = picker({ ...plan, slots: plan.slots.filter((s) => s !== out) }, g, kind, profile, h);
      const offered = next.includes(id) ? p.free(id) : p.can(id);
      const slot: Slot = { ...hold(id, g), ...(next.includes(id) ? { id: `${g}-next-${id}`, label: "Math" } : {}), result: offered ? undefined : "hold", seventh: out ? out.seventh : here.length >= 6 };
      plan.slots = out ? plan.slots.map((s) => (s === out ? slot : s)) : [...plan.slots, slot];
    }
  }
}

/** Swap electives, or add a 7th class, until requirements are covered or nothing more helps. */
function coverGaps(input: Plan, kind: GenKind, profile: Profile, h: History, start: number): Plan {
  let plan = input, score = gapScore(plan, profile);
  const COST: Partial<Record<Slot["cat"], number>> = { open: 1, pathway: 3, language: 4 };
  for (let round = 0; round < 24 && score > 0; round++) {
    let best: { plan: Plan; score: number; cost: number } | null = null;
    for (const g of GRADES.filter((x) => x >= start)) {
      const here = plan.slots.filter((s) => s.grade === g);
      const spots: { cost: number; at?: Slot }[] = [...here.filter((s) => COST[s.cat]).map((s) => ({ cost: COST[s.cat]!, at: s })), ...(here.length < 7 ? [{ cost: 2 }] : [])];
      for (const spot of spots) {
        const rest: Plan = { ...plan, slots: plan.slots.filter((s) => s !== spot.at) };
        const p = picker(rest, g, kind, profile, h);
        const ideas: [string | null, Slot["cat"], string][] = [
          [p.math(), "math", "Math"], [p.science(), "science", "Science"], [p.language(), "language", "World Language"], [p.pe(), "pe", "PE"],
          [p.can("adulting") ? "adulting" : null, "health", "Living Skills"], [p.first(["art1", "cer1", "guitar"]), "open", "Visual & Performing Arts"], [p.open(), "open", "Open Elective"],
        ];
        for (const [id, cat, label] of ideas) {
          if (!id || id === spot.at?.courseId) continue;
          const slot: Slot = spot.at ? { ...spot.at, cat, label, courseId: id } : { id: `${g}-extra-1`, grade: g, cat, label, courseId: id, seventh: here.length >= 6 };
          const next: Plan = { ...rest, slots: spot.at ? plan.slots.map((s) => (s === spot.at ? slot : s)) : [...plan.slots, slot].sort((a, b) => a.grade - b.grade) };
          const sc = gapScore(next, profile);
          if (sc < score && (!best || sc < best.score || (sc === best.score && spot.cost < best.cost))) best = { plan: next, score: sc, cost: spot.cost };
        }
      }
    }
    if (!best) break;
    plan = best.plan; score = best.score;
  }
  return plan;
}

/** The suggested plan for anyone: today's builder for incoming 9th graders, the years left for everyone else. */
export const planFor = (kind: GenKind, profile: Profile, pathway: PathwayId, h: History | null): Plan => (h ? buildRemaining(kind, profile, pathway, h) : buildPlan(kind, profile, pathway));
/** An uploaded plan, with finished years taken from what the student told us. */
export function importedFor(rows: ImportedPlan, profile: Profile | null, pathway: PathwayId, h: History | null): Plan {
  const plan = buildImported(rows, pathway);
  if (!h || !plan.slots.length) return plan;
  const done = finishedPlan(h, profile ?? ({} as Profile), pathway, "mine");
  return { ...done, slots: [...done.slots, ...plan.slots.filter((s) => s.grade >= firstOpen(h))] };
}

/** Keep the student's swaps that still make sense after they change their class history. */
export function keepEdits(overrides: Record<string, string>, h: History): Record<string, string> {
  const passed = new Set(h.rows.filter((r) => r.r === "C" || r.r === "now").map((r) => classKey(r.id)));
  return Object.fromEntries(Object.entries(overrides).filter(([k, v]) => parseInt(k.split(":")[1].replace(/^[-+]/, ""), 10) >= firstOpen(h) && !passed.has(classKey(v))));
}

/* ─────────── What you still need ─────────── */

export interface Need { label: string; left: string }
export interface StillNeed { creditsLeft: number; doneCredits: number; nowCredits: number; yearsLeft: number; grad: Need[]; ag: Need[] }
const years = (n: number) => `${n} ${n === 1 ? "year" : "years"}`;
const gradLeft = (a: ReturnType<typeof analyze>): Need[] => a.grad.filter((r) => !r.met).map((r) => ({ label: r.label, left: `${r.need - r.have} credits` }));
const agLeft = (a: ReturnType<typeof analyze>): Need[] => a.ag.filter((r) => r.status === "gap").map((r) => ({ label: `${r.id.toUpperCase()} · ${r.name}`, left: years(r.required - r.years) }));

/** Counts finished classes, plus this year's as if they end with a C or better. */
export function stillNeed(h: History, profile: Profile, pathway: PathwayId): StillNeed {
  const plan = finishedPlan(h, profile, pathway);
  const a = analyze(plan, {});
  const nowCredits = plan.slots.filter((s) => s.result === "now").reduce((n, s) => n + sumCredits(courseOf(s.courseId)), 0);
  return { creditsLeft: Math.max(0, SCHEDULE_RULES.totalCredits - a.total), doneCredits: a.total - nowCredits, nowCredits, yearsLeft: 13 - firstOpen(h), grad: gradLeft(a), ag: agLeft(a) };
}

export interface MakeUp { id: string; grade: Grade; name: string; how: "done" | "retake" | "covered" | "ask"; when?: Grade; held?: boolean; text: string }
/** Every class that wasn't passed, and what happens to it in this plan. */
export function makeUps(h: History, plan: Plan, overrides: Record<string, string> = {}): MakeUp[] {
  const rows = resolved(plan, overrides), a = analyze(plan, overrides);
  return h.rows.filter((r) => r.r === "F").map((r) => {
    const c = courseOf(r.id), key = classKey(r.id);
    const base = { id: r.id, grade: r.g, name: c.name };
    const again = rows.filter((x) => x.slot.result !== "F" && x.slot.result !== "hold" && classKey(x.course.id) === key).sort((x, y) => x.slot.grade - y.slot.grade)[0];
    if (again?.slot.result === "now") return { ...base, how: "retake" as const, when: again.slot.grade, text: "You're retaking it this year." };
    if (again?.slot.result) return { ...base, how: "done" as const, text: "You already made this up." };
    if (again) return { ...base, how: "retake" as const, when: again.slot.grade, text: `Retake it in ${again.slot.grade}th grade. It's in this plan.` };
    const spot = rows.find((x) => x.slot.result === "hold" && x.course.id === key);
    if (spot) return { ...base, how: "ask" as const, held: true, when: spot.slot.grade, text: `We held a spot in ${spot.slot.grade}th grade, but our course list doesn't offer it that year. Confirm with your counselor. Its credits aren't counted yet.` };
    const byName = requiredByName(r.id);
    const met = a.gradOK || (a.grad.find((x) => x.id === c.dept)?.met && !["elective", "vapa", "language"].includes(c.dept));
    if (!byName && met) return { ...base, how: "covered" as const, text: "You don't have to repeat it to graduate. Other classes in this plan cover the credits." };
    return { ...base, how: "ask" as const, text: "We can't place this in the years you have left. Ask your counselor how to make it up." };
  });
}
/** Classes with a D that would otherwise count for A–G, unless they've been retaken. */
export function lostToD(h: History): Course[] {
  return h.rows.filter((r) => r.r === "D" && Object.keys(courseOf(r.id).ag).length > 0 && !h.rows.some((x) => x !== r && (x.r === "C" || x.r === "now") && classKey(x.id) === classKey(r.id))).map((r) => courseOf(r.id));
}

export interface Fit { gradOK: boolean; agOK: boolean; grad: Need[]; ag: Need[]; ask: MakeUp[]; /** credits and A–G years still missing */ short: number; agShort: number; /** spots held for a counselor to confirm */ held: string[] }
/** Does this plan cover everything? Call it on the suggested plan to see what can't fit in the time left. */
export function fitOf(h: History, plan: Plan, overrides: Record<string, string> = {}): Fit {
  const a = analyze(plan, overrides);
  const ask = makeUps(h, plan, overrides).filter((m) => m.how === "ask");
  const grad = gradLeft(a);
  if (a.total < SCHEDULE_RULES.totalCredits && !grad.length) grad.push({ label: "Total credits", left: `${SCHEDULE_RULES.totalCredits - a.total} credits` });
  const short = Math.max(SCHEDULE_RULES.totalCredits - a.total, a.grad.reduce((n, r) => n + Math.max(0, r.need - r.have), 0));
  const agShort = a.ag.reduce((n, r) => n + Math.max(0, r.required - r.years), 0);
  const held = resolved(plan, overrides).filter((r) => r.slot.result === "hold").map((r) => `${r.course.name} in ${r.slot.grade}th grade`);
  return { short, agShort, held, gradOK: a.gradOK && !ask.length, agOK: a.agOK, grad, ag: agLeft(a), ask };
}
export const requirementNote = (id: string) => GRAD_REQS.find((r) => r.id === id)?.grad ?? "";

/* ─────────── What may leave the browser ─────────── */

/** The plan's classes with every result removed. A class listed twice is kept once, so a retake doesn't give a result away. */
export function publicRows(plan: Plan, overrides: Record<string, string>): { slot: Slot; course: Course }[] {
  const rows = resolved(plan, overrides);
  return rows
    .filter((r) => !r.slot.result || !rows.some((x) => x.slot.grade > r.slot.grade && classKey(x.course.id) === classKey(r.course.id)))
    .map(({ slot, course }) => ({ slot: slot.result === "hold"
      ? { id: `${slot.grade}-held-${course.id}`, grade: slot.grade, cat: slot.cat, label: "Held", courseId: course.id, seventh: slot.seventh, result: "hold" as const } // only says "confirm with counselor": 0 credits, no reason
      : { id: slot.id, grade: slot.grade, cat: slot.cat, label: slot.label, courseId: course.id, seventh: slot.seventh }, course }));
}
/** A plan with no results in it. Use with empty overrides: they are already applied. */
export function publicPlan(plan: Plan, overrides: Record<string, string>): Plan {
  return { kind: plan.kind, pathway: plan.pathway, outside: plan.outside, dancePE: plan.dancePE, slots: publicRows(plan, overrides).map((r) => r.slot) };
}
const MATH_START: Record<string, string> = { m1: "Integrated Math 1", m2: "Integrated Math 2" };
export const mathStart = (p: Profile) => (p.grade ? "" : MATH_START[p.math] ?? "Integrated Math 3");
/** Exactly what a share link stores. */
export function shareSnapshot(plan: Plan, overrides: Record<string, string>, profile: Profile, label: string) {
  return {
    label, pathway: PATHWAYS[plan.pathway].name, math: mathStart(profile),
    rows: publicRows(plan, overrides).map(({ slot, course }) => ({ g: slot.grade, n: publicLabel(slot, course), w: course.weight, c: slot.result === "hold" ? 0 : sumCredits(course) })),
  };
}
export const editedPlan = (kind: GenKind, profile: Profile, pathway: PathwayId, h: History | null, overrides: Record<string, string>) => applyEdits(planFor(kind, profile, pathway, h), overrides);
