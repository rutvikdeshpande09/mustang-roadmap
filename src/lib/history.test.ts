import { describe, expect, it } from "vitest";
import { COURSES, Grade, PATHWAY_ORDER } from "@/data/mhhsData";
import { EMPTY_PROFILE, GenKind, Profile, Result, analyze, applyEdits, buildPlan, effectiveOverrides, optionsFor, planAsText, prereqMet, priorCourseIds, resolved } from "./planner";
import { History, HistoryRow, buildRemaining, classKey, finishedPlan, firstOpen, fitOf, importedFor, keepEdits, lostToD, makeUps, planFor, publicPlan, shareSnapshot, stillNeed, unfinishedYear } from "./history";
import { buildContext } from "./advisorContext";
import { classLabel } from "./planner";
import { verdict } from "../components/StillNeed";

const KINDS: GenKind[] = ["basic", "balanced", "rigor"];
const me = (p: Partial<Profile> = {}): Profile => ({ ...EMPTY_PROFILE, ...p });
/** "eng9 math1:F" → rows; the default result is C or better */
const y = (g: Grade, list: string, r: Result = "C"): HistoryRow[] => list.split(" ").map((x) => { const [id, own] = x.split(":"); return { g, id, r: (own as Result) ?? r }; });
const left = (h: History, k: GenKind = "basic", path = "engineering", p = me()) => buildRemaining(k, p, path as never, h);
const future = (h: History, k?: GenKind, path?: string, p?: Profile) => left(h, k, path, p).slots.filter((s) => !s.result);
const at = (h: History, g: Grade, k?: GenKind, path?: string) => future(h, k, path).filter((s) => s.grade === g).map((s) => s.courseId);

const NINTH = "eng9 math1 bio globalhealth pe1 ied", TENTH = "eng10 math2 chem wh pe2 poe";
const tenth: History = { grade: 10, rows: [...y(9, NINTH), ...y(10, TENTH, "now")] };
const eleventh: History = { grade: 11, rows: [...y(9, NINTH), ...y(10, "eng10 math2:F chem wh pe2 poe")] }; // hasn't entered 11th yet
const twelfth: History = { grade: 12, rows: [...y(9, "eng9 math1 bio globalhealth pe1 ied"), ...y(10, "eng10:F math2:F chem:F wh pe2 art1"), ...y(11, "eng11 math2 chem ush:F psych cul1")] };

describe("10th grader on track", () => {
  it("locks finished and current years and plans only the years left", () => {
    expect(firstOpen(tenth)).toBe(11);
    for (const k of KINDS) {
      const p = left(tenth, k);
      expect(p.slots.filter((s) => s.grade <= 10).map((s) => s.courseId)).toEqual(`${NINTH} ${TENTH}`.split(" "));
      expect(p.slots.filter((s) => s.grade <= 10).every((s) => s.result)).toBe(true);
      expect(new Set(future(tenth, k).map((s) => s.grade))).toEqual(new Set([11, 12]));
    }
  });
  it("works out the next math and language class", () => {
    expect(at(tenth, 11).some((id) => id === "math3" || id === "math3h")).toBe(true);
    const spanish: History = { grade: 10, rows: [...y(9, `${NINTH} spanish1`), ...y(10, `${TENTH} spanish2`, "now")] };
    for (const k of KINDS) { expect(at(spanish, 11, k)).toContain("spanish3"); expect(future(spanish, k).some((s) => /^(spanish[12]|french)/.test(s.courseId))).toBe(false); }
    const calc: History = { grade: 11, rows: [...y(9, "eng9 math2h bio globalhealth pe1 ied"), ...y(10, "eng10 math3h chem wh pe2 poe"), ...y(11, "eng11 apcalcab physics ush cim spanish1", "now")] };
    expect(at(calc, 12, "rigor", "engineering")).toContain("apcalcbc");
  });
  it("shows what is left and fits it all in", () => {
    const n = stillNeed(tenth, me(), "engineering");
    expect(n).toMatchObject({ creditsLeft: 110, doneCredits: 60, nowCredits: 60, yearsLeft: 2 });
    expect(n.grad).toContainEqual({ label: "English", left: "20 credits" });
    expect(n.ag).toContainEqual({ label: "C · Mathematics", left: "1 year" });
    for (const k of KINDS) expect(fitOf(tenth, left(tenth, k)), k).toMatchObject({ gradOK: true, agOK: true, ask: [] });
  });
});

describe("11th grader who didn't pass a class", () => {
  it("gives no credit for it and puts the retake in the plan", () => {
    expect(stillNeed(eleventh, me(), "engineering")).toMatchObject({ creditsLeft: 120 });
    for (const k of KINDS) {
      const p = left(eleventh, k);
      expect(at(eleventh, 11, k)).toContain("math2"); expect(at(eleventh, 12, k)).toContain("math3");
      expect(makeUps(eleventh, p)).toMatchObject([{ id: "math2", how: "retake", when: 11 }]);
      expect(fitOf(eleventh, p), k).toMatchObject({ gradOK: true, agOK: true });
    }
  });
  it("says to ask a counselor when our course list doesn't offer the class again", () => {
    const h: History = { grade: 11, rows: [...y(9, NINTH), ...y(10, "eng10:F math2 chem wh pe2 poe")] };
    const p = left(h);
    expect(makeUps(h, p)[0]).toMatchObject({ id: "eng10", how: "ask" });
    expect(fitOf(h, p).gradOK).toBe(false);
  });
});

describe("a D", () => {
  const h: History = { grade: 11, rows: [...y(9, NINTH), ...y(10, "eng10 math2 chem:D wh pe2 poe:D")] };
  it("counts for graduation but not A–G", () => {
    const a = analyze(finishedPlan(h, me(), "engineering"), {});
    expect(a.total).toBe(120);
    expect(a.grad.find((r) => r.id === "science")!.have).toBe(20);
    expect(a.ag.find((r) => r.id === "d")!.years).toBe(2); // Biology and IED, not Chemistry or POE
    expect(lostToD(h).map((c) => c.id)).toEqual(["chem", "poe"]);
  });
  it("doesn't unlock classes that need a C", () => {
    const prior = priorCourseIds(left(h), {}, 11, me());
    expect(prereqMet(COURSES.cim, prior)).toBe(false); // next CTE class
    expect(prereqMet(COURSES.math3, prior)).toBe(true);
    expect(future(h).some((s) => s.courseId === "cim")).toBe(false);
  });
  it("adds A–G but no second set of credits if the class is repeated", () => {
    const p = applyEdits(left(h), { "basic:+12-added-1": "chem" });
    const before = analyze(left(h), {}), after = analyze(p, {});
    expect(after.total).toBe(before.total);
    expect(after.ag.find((r) => r.id === "d")!.years).toBe(before.ag.find((r) => r.id === "d")!.years + 1);
  });
});

describe("12th grader who can't fit everything", () => {
  it("says so, and names what is still missing", () => {
    for (const k of KINDS) {
      const p = left(twelfth, k), f = fitOf(twelfth, p);
      expect(f.gradOK, k).toBe(false); expect(f.agOK, k).toBe(false);
      expect(f.grad.map((x) => x.label), k).toEqual(expect.arrayContaining(["English", "History"]));
      expect(f.ask.map((m) => m.id).sort(), k).toEqual(["eng10", "ush"]);
      expect(p.slots.filter((s) => s.grade === 12)).toHaveLength(7);
      expect(p.slots.filter((s) => s.grade === 12).map((s) => s.courseId), k).toContain("govecon");
    }
    expect(makeUps(twelfth, left(twelfth)).filter((m) => m.how === "done").map((m) => m.id).sort()).toEqual(["chem", "math2"]);
  });
  it("has nothing left to plan once 12th grade classes are entered", () => {
    const h: History = { ...twelfth, rows: [...twelfth.rows, ...y(12, "eng12 govecon adulting spanish1 stats yearbook", "now")] };
    expect(future(h)).toEqual([]);
    expect(stillNeed(h, me(), "cs").yearsLeft).toBe(0);
  });
});

describe("every pathway and plan", () => {
  const histories: History[] = [tenth, eleventh, twelfth,
    { grade: 9, rows: y(9, "eng9 math2h bio globalhealth pe1 band1", "now") },
    { grade: 9, rows: y(9, "eng9 math1 bio globalhealth pe1 spanish1", "now") },
    { grade: 10, rows: y(9, "eng9h math1:F bioh globalhealth pe1:F cse:D") },
    { grade: 11, rows: [...y(9, "eng9 math1 pbs globalhealth pe1 art1"), ...y(10, "eng10h math2h chemh apwh pe2 hbs french1:F"), ...y(11, "aplang math3h apbio apush medint french1 psych", "now")] },
    { grade: 12, rows: [...y(9, "eng9 math2h bio globalhealth pe1 introbiz"), ...y(10, "d_wh eng10 math3h chem pe2 intbiz"), ...y(11, "tbc1 apcalcab physics d_ush mkt chinese1")] }];
  const all = histories.flatMap((h) => PATHWAY_ORDER.flatMap((path) => KINDS.flatMap((k) => (["light", "steady", "heavy"] as const).flatMap((workload) =>
    ["art", "band", "dance"].map((creative) => { const p = me({ workload, creative, dancePE: creative === "dance" }); return { name: [h.grade, histories.indexOf(h), path, k, workload, creative].join("/"), h, p, plan: buildRemaining(k, p, path, h) }; })))));
  it("never schedules a class that was already passed", () => {
    const bad = all.filter(({ h, plan }) => { const done = new Set(h.rows.filter((r) => r.r !== "F").map((r) => classKey(r.id))); return plan.slots.some((s) => !s.result && done.has(classKey(s.courseId))); });
    expect(bad.map((x) => x.name)).toEqual([]);
  });
  it("never lists the same class twice in the years left", () => {
    expect(all.filter(({ plan }) => { const f = plan.slots.filter((s) => !s.result).map((s) => classKey(s.courseId)); return new Set(f).size !== f.length; }).map((x) => x.name)).toEqual([]);
  });
  it("offers each class in a grade that has it, with 6 or 7 classes a year", () => {
    expect(all.filter(({ plan }) => plan.slots.some((s) => !s.result && !COURSES[s.courseId].grades.includes(s.grade))).map((x) => x.name)).toEqual([]);
    expect(all.filter(({ h, plan }) => [9, 10, 11, 12].some((g) => g >= firstOpen(h) && ![6, 7].includes(plan.slots.filter((s) => s.grade === g).length))).map((x) => x.name)).toEqual([]);
    expect(all.filter(({ plan }) => new Set(plan.slots.map((s) => s.id)).size !== plan.slots.length).map((x) => x.name)).toEqual([]);
  });
  it("only leaves a prerequisite open when the class before it wasn't passed", () => {
    const bad = all.filter(({ h }) => !h.rows.some((r) => r.r === "F")).flatMap(({ name, plan, p }) => resolved(plan, {}).filter(({ slot, course }) => !slot.result && !prereqMet(course, priorCourseIds(plan, {}, slot.grade, p))).map((r) => `${name}: ${r.course.id}`));
    expect(bad).toEqual([]);
  });
  it("doesn't offer passed classes as swaps", () => {
    const p = left(tenth), slot = p.slots.find((s) => s.grade === 11 && s.cat === "science")!;
    expect(optionsFor(slot, p, {}, me()).map((c) => c.id)).not.toContain("chem");
  });
});

describe("incoming 9th graders and saved plans", () => {
  it("are unchanged when there is no class history", () => {
    for (const k of KINDS) for (const path of PATHWAY_ORDER) expect(planFor(k, me(), path, null)).toEqual(buildPlan(k, me(), path));
    const up = { 9: ["eng9"], 10: [], 11: [], 12: [] };
    expect(importedFor(up, me(), "cs", null).slots.map((s) => s.courseId)).toEqual(["eng9"]);
  });
  it("keeps later swaps and drops edits to finished years or passed classes", () => {
    expect(keepEdits({ "basic:9-math-1": "math2h", "basic:12-open-1": "guitar", "basic:11-science-1": "chemh", "basic:+10-added-1": "psych", "basic:-12-language-1": "1" }, tenth)).toEqual({ "basic:12-open-1": "guitar", "basic:-12-language-1": "1" });
  });
  it("never puts a Delta class into a finished year", () => {
    const make = (k: GenKind, p: Profile, path: never) => buildRemaining(k, p, path, tenth);
    const o = effectiveOverrides(me(), "engineering", null, {}, { ids: ["d_wh", "d_ush", "dual_psyc"], grades: { dual_psyc: 9 }, extras: [] }, make as never);
    const p = applyEdits(left(tenth), o), rows = resolved(p, o);
    expect(rows.filter((r) => r.slot.grade <= 10).map((r) => r.course.id)).toEqual(`${NINTH} ${TENTH}`.split(" "));
    expect(rows.some((r) => r.slot.grade === 11 && r.course.id === "d_ush")).toBe(true);
  });
});

describe("results never leave the browser", () => {
  const p = me({ grade: 11 });
  const flip = (r: Result): History => ({ grade: 11, rows: [...y(9, NINTH), { g: 10, id: "psych", r }, ...y(10, "eng10 math2 chem wh pe2 poe")] });
  const share = (h: History) => JSON.stringify(shareSnapshot(planFor("balanced", p, "engineering", h), {}, p, "Balanced plan"));
  it("a share link has only grade, name, level and credits", () => {
    const snap = JSON.parse(share(eleventh));
    expect(Object.keys(snap).sort()).toEqual(["label", "math", "pathway", "rows"]);
    for (const row of snap.rows) expect(Object.keys(row).sort()).toEqual(["c", "g", "n", "w"]);
    expect(snap.math).toBe("");
    expect(share(eleventh)).not.toMatch(/result|passed|lockedThrough|"[DF]"|retake/i);
  });
  it("a share link is identical whatever the result was", () => {
    expect(share(flip("D"))).toBe(share(flip("C"))); expect(share(flip("F"))).toBe(share(flip("C")));
  });
  it("a retaken class is listed once, so it can't be spotted", () => {
    const names = JSON.parse(share(eleventh)).rows.map((r: { n: string }) => r.n);
    expect(names.filter((n: string) => n.startsWith("Math 2"))).toHaveLength(1);
  });
  it("the advisor's context is identical whatever the result was", () => {
    const ctx = (h: History) => buildContext(p, {}, "engineering", null, null, h);
    expect(ctx(flip("D"))).toBe(ctx(flip("C"))); expect(ctx(flip("F"))).toBe(ctx(flip("C")));
    expect(ctx(eleventh).match(/Math 2/g)!.length).toBe(3); // once per plan
  });
  it("copied text lists classes only", () => {
    const text = (h: History) => planAsText(publicPlan(planFor("basic", p, "engineering", h), {}), {}, "");
    expect(text(flip("F"))).toBe(text(flip("C")));
    expect(text(eleventh).match(/Math 2/g)).toHaveLength(1);
  });
});

describe("a required class our list doesn't offer again", () => {
  const held = (h: History, k: GenKind, path = "business") => left(h, k, path).slots.filter((s) => s.result === "hold");
  const noMath: History = { grade: 11, rows: [...y(9, "eng9 math1 bio globalhealth pe1 introbiz"), ...y(10, "eng10 math2:F chem wh pe2 intbiz"), ...y(11, "eng11 physics ush mkt spanish1 psych", "now")] };
  const noMath1: History = { grade: 10, rows: [...y(9, "eng9 math1:F bio globalhealth pe1 introbiz"), ...y(10, "eng10 chem wh pe2 intbiz spanish1", "now")] };
  const noEng9: History = { grade: 10, rows: y(9, "eng9:F math1 bio globalhealth pe1 ied") };
  it("11th grader who didn't pass Math 2 and has no math this year: holds a spot in 12th", () => {
    for (const k of KINDS) {
      const p = left(noMath, k, "business"), s = held(noMath, k);
      expect(s.map((x) => [x.grade, x.courseId]), k).toEqual([[12, "math2"]]);
      expect(classLabel(s[0], COURSES.math2)).toBe("Math 2 retake: confirm with your counselor");
      expect(p.slots.filter((x) => x.grade === 12 && ["english", "history"].includes(x.cat)), k).toHaveLength(2); // required classes stay
      expect(analyze(p, {}).grad.find((r) => r.id === "math"), k).toMatchObject({ have: 10, met: false });
      expect(fitOf(noMath, p), k).toMatchObject({ gradOK: false, ask: [{ id: "math2", held: true, when: 12 }] });
      const v = verdict(fitOf(noMath, p), fitOf(noMath, p), 1, noMath);
      expect(v.title).toMatch(/don't all fit/); expect(v.body).toMatch(/counselor/); expect(v.body).toContain("held a spot for Math 2 in 12th grade");
    }
  });
  it("10th grader who didn't pass English 9: holds it in 10th next to English 10", () => {
    for (const k of KINDS) {
      const p = left(noEng9, k), tenthYear = p.slots.filter((s) => s.grade === 10);
      expect(held(noEng9, k, "engineering").map((x) => [x.grade, x.courseId]), k).toEqual([[10, "eng9"]]);
      expect(tenthYear.some((s) => /^eng10/.test(s.courseId)), k).toBe(true);
      expect(tenthYear.map((s) => s.cat), k).toEqual(expect.arrayContaining(["math", "science", "history", "pe"]));
      expect(analyze(p, {}).grad.find((r) => r.id === "english"), k).toMatchObject({ have: 30, met: false });
      expect(fitOf(noEng9, p).gradOK, k).toBe(false);
    }
  });
  it("holds every blocked class required by name, and puts Math 1 before Math 2", () => {
    const h: History = { grade: 10, rows: y(9, "eng9 math1:F bio:F globalhealth:F pe1:F ied") };
    for (const k of KINDS) {
      const p = left(h, k);
      expect(held(h, k, "engineering").map((s) => s.courseId).sort(), k).toEqual(["bio", "globalhealth", "math1", "pe1"]);
      const when = (id: string) => p.slots.find((s) => s.result !== "F" && classKey(s.courseId) === id)?.grade ?? 0;
      expect(when("math2"), k).toBeGreaterThan(when("math1"));
    }
  });
  it("still schedules the class itself when it is offered", () => expect(KINDS.flatMap((k) => held(eleventh, k, "engineering"))).toEqual([]));
  it("counts normally if the student swaps the held spot", () => {
    const p = left(noMath, "basic", "business"), o = { [`basic:${held(noMath, "basic")[0].id}`]: "guitar" };
    expect(analyze(p, o).total).toBe(analyze(p, {}).total + 10);
    expect(makeUps(noMath, p, o)[0]).toMatchObject({ how: "ask" });
  });
  it("shares a held class as \"confirm with counselor\" with 0 credits, and never says why", () => {
    const p = me({ grade: 11 });
    for (const [h, when] of [[noMath, [12]], [noMath1, [11, 12]]] as [History, number[]][]) {
      const prof = me({ grade: h.grade });
      for (const k of KINDS) {
        const plan = planFor(k, prof, "business", h), snap = shareSnapshot(plan, {}, prof, "x");
        const marked = snap.rows.filter((r) => /: confirm with counselor$/.test(r.n));
        expect(marked.map((r) => [r.g, r.c, r.w]), k).toEqual(when.map((g) => [g, 0, "regular"]));
        expect(snap.rows.filter((r) => /^Math [12]/.test(r.n)), k).toHaveLength(h === noMath ? 2 : marked.length); // no plain copy of a held class
        const ctx = buildContext(prof, {}, "business", null, null, h), text = planAsText(publicPlan(plan, {}), {}, "");
        for (const t of [ctx, text]) expect(t, k).toContain("Math 2: confirm with counselor (0 credits)");
        for (const t of [JSON.stringify(snap), ctx, text]) { expect(t, k).not.toMatch(/retake|not passed|failed|"result"|\bD:|hold/i); }
      }
    }
    expect(buildContext(p, {}, "business", null, null, noMath)).toContain("count for 0 credits");
    expect(buildContext(p, {}, "engineering", null, null, tenth)).not.toContain("confirm with counselor");
  });
  it("holds Math 2 as well when a held Math 1 pushes it past the last year our list offers it", () => {
    for (const k of KINDS) {
      const p = left(noMath1, k, "business"), s = held(noMath1, k);
      expect(s.map((x) => [x.grade, classLabel(x, COURSES[x.courseId])]), k).toEqual([[11, "Math 1 retake: confirm with your counselor"], [12, "Math 2: confirm with your counselor"]]);
      expect(analyze(p, {}).grad.find((r) => r.id === "math"), k).toMatchObject({ have: 0, met: false });
      expect(p.slots.filter((x) => x.grade === 12 && ["english", "history"].includes(x.cat)), k).toHaveLength(2);
      expect(p.slots.filter((x) => x.grade === 12).length, k).toBeLessThanOrEqual(7);
      const v = verdict(fitOf(noMath1, p), fitOf(noMath1, p), 2, noMath1);
      expect(v.body).toContain("Math 1 in 11th grade and Math 2 in 12th grade"); expect(v.body).toMatch(/counselor/);
    }
  });
  it("plans Math 2 normally when a later year still offers it", () => {
    const h: History = { grade: 10, rows: y(9, "eng9 math1:F bio globalhealth pe1 introbiz") };
    for (const k of KINDS) { expect(held(h, k).map((s) => s.courseId), k).toEqual(["math1"]); const m = left(h, k, "business").slots.find((s) => s.courseId === "math2"); expect([m?.grade, m?.result], k).toEqual([11, undefined]); }
  });
  it("keeps science going after a held Biology", () => {
    const h: History = { grade: 10, rows: y(9, "eng9 math1 bio:F globalhealth pe1 introbiz") };
    for (const k of KINDS) { const p = left(h, k, "business"); expect(held(h, k).map((s) => s.courseId), k).toEqual(["bio"]); expect(p.slots.find((s) => s.courseId === "chem")?.grade, k).toBeGreaterThan(10); expect(fitOf(h, p).gradOK, k).toBe(false); }
  });
});

describe("a current year that isn't all entered", () => {
  const two: History = { grade: 11, rows: [...y(9, NINTH), ...y(10, TENTH), ...y(11, "eng11 math3", "now")] };
  const says = (h: History, k: GenKind) => { const f = fitOf(h, left(h, k)); return verdict(f, f, 1, h); };
  it("11th grader with only 2 classes: asks for the rest and doesn't say requirements can't fit", () => {
    expect(unfinishedYear(two)?.text).toBe("You entered 2 of 6 classes for 11th grade. Add the rest for an accurate plan.");
    for (const k of KINDS) { expect(fitOf(two, left(two, k)).gradOK, k).toBe(false); expect(says(two, k).title, k).toBe("We can't tell yet if everything fits."); expect(says(two, k).body, k).not.toMatch(/still missing/i); }
  });
  it("gives the real answer once the student says that's all they take", () => {
    const h = { ...two, fewer: 2 };
    expect(unfinishedYear(h)).toBeNull();
    for (const k of KINDS) expect(says(h, k).title, k).toMatch(/don't all fit/);
    expect(unfinishedYear({ ...h, rows: h.rows.slice(0, -1) })?.entered).toBe(1); // asks again if the classes change
  });
  it("still warns when even a full year couldn't cover the gap", () => {
    const h: History = { grade: 12, rows: [...y(9, NINTH), ...y(12, "eng12 govecon", "now")] };
    expect(verdict(fitOf(h, left(h)), fitOf(h, left(h)), 0, h).title).toMatch(/even with 6 classes this year/);
  });
  it("says nothing about a full year", () => expect(unfinishedYear(tenth)).toBeNull());
});
