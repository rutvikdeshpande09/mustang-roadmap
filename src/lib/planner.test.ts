import { describe, expect, it } from "vitest";
import { COURSES, Grade, PATHWAY_ORDER, PRIORITIES, SCHEDULE_RULES } from "@/data/mhhsData";
import { EMPTY_PROFILE, GenKind, Plan, Profile, analyze, applyEdits, buildPlan, effectiveOverrides, gradeStats, optionsFor, planForWorkload, prereqMet, priorCourseIds, resolved } from "./planner";

const GRADES: Grade[] = [9, 10, 11, 12];
const profile = (p: Partial<Profile> = {}): Profile => ({ ...EMPTY_PROFILE, ...p });
const ids = (p: Plan, g: Grade) => p.slots.filter((s) => s.grade === g).map((s) => s.courseId);

const cases: { name: string; kind: GenKind; p: Profile; plan: Plan }[] = [];
for (const kind of ["basic", "balanced", "rigor"] as const) for (const pathway of PATHWAY_ORDER) for (const math of ["m1", "m2"])
  for (const workload of ["light", "steady", "heavy"]) for (const language of ["spanish", "done"]) for (const [creative, dancePE] of [["art", false], ["band", false], ["dance", false], ["dance", true]] as const) {
    const p = profile({ math, workload, language, creative, dancePE });
    cases.push({ name: [kind, pathway, math, workload, language, creative, dancePE].join("/"), kind, p, plan: buildPlan(kind, p, pathway) });
  }
const failing = (bad: (c: (typeof cases)[number]) => boolean) => cases.filter(bad).map((c) => c.name);

describe("every generated plan", () => {
  it("meets graduation requirements", () => expect(failing((c) => !analyze(c.plan, {}).gradOK)).toEqual([]));
  it("has at least 6 classes a year", () => expect(failing((c) => GRADES.some((g) => gradeStats(c.plan, {}, g).short > 0))).toEqual([]));
  it("suggests at most 3 APs a year", () => expect(failing((c) => GRADES.some((g) => gradeStats(c.plan, {}, g).aps > SCHEDULE_RULES.maxApPerYear))).toEqual([]));
  it("never pairs AP Chemistry with AP Physics C", () => expect(failing((c) => GRADES.some((g) => gradeStats(c.plan, {}, g).hardPair))).toEqual([]));
  it("does not repeat a class", () => expect(failing((c) => { const l = c.plan.slots.map((s) => s.courseId); return new Set(l).size !== l.length; })).toEqual([]));
  it("respects math and science prerequisites", () => {
    const bad = new Set<string>();
    for (const c of cases) for (const { slot, course } of resolved(c.plan, {}))
      if (["math", "science"].includes(course.dept) && !prereqMet(course, priorCourseIds(c.plan, {}, slot.grade, c.p))) bad.add(`${c.name}: ${slot.grade} ${course.id}`);
    expect([...bad]).toEqual([]);
  });
});

describe("student feedback", () => {
  it("opens the plan that matches the workload answer", () => {
    expect([planForWorkload("light"), planForWorkload("steady"), planForWorkload("heavy")]).toEqual(["basic", "balanced", "rigor"]);
  });
  it("Challenge me reaches AP Calculus AB in 11th and BC in 12th from Math 2", () => {
    const p = buildPlan("rigor", profile({ math: "m2", workload: "heavy" }), "engineering");
    expect(ids(p, 11)).toEqual(expect.arrayContaining(["apcalcab", "physh"]));
    expect(ids(p, 12)).toEqual(expect.arrayContaining(["apcalcbc", "appc"]));
    expect(p.slots.some((s) => s.courseId === "precalc")).toBe(false);
  });
  it("engineering from Math 2 includes every class listed as essential", () => {
    const got = buildPlan("rigor", profile({ math: "m2", workload: "heavy" }), "engineering").slots.map((s) => s.courseId);
    expect(got).toEqual(expect.arrayContaining(PRIORITIES.engineering!.essential));
  });
  it("has no Honors/AP limit on High-Rigor", () => {
    const p = buildPlan("rigor", profile({ workload: "heavy" }), "engineering");
    expect(gradeStats(p, {}, 11)).toMatchObject({ cap: null, over: false });
  });
  it("dance can cover the second PE year, but only while a dance class is in the plan", () => {
    const p = buildPlan("balanced", profile({ creative: "dance", dancePE: true }), "engineering");
    expect(ids(p, 10)).toContain("dance1"); expect(ids(p, 10)).not.toContain("pe2");
    expect(analyze(p, {}).gradOK).toBe(true);
    const slot = p.slots.find((s) => s.courseId === "dance1")!;
    expect(analyze(p, { [`balanced:${slot.id}`]: "art1" }).gradOK).toBe(false);
  });
  it("flags a year left short by Delta classes", () => {
    const prof = profile({ workload: "light" });
    const o = effectiveOverrides(prof, "engineering", null, {}, { ids: ["d_ush", "d_eng11"], grades: {}, extras: [] });
    expect(gradeStats(buildPlan("balanced", prof, "engineering"), o, 11)).toMatchObject({ periods: 4, short: 2, outsideDay: 2 });
  });
  it("Tech Business Communications 1 and 2 can replace English 11 and 12", () => {
    const prof = profile({ workload: "light" });
    const base = buildPlan("basic", prof, "business");
    const got = base.slots.map((s) => s.courseId);
    expect(got).toEqual(expect.arrayContaining(["intbiz", "tbc1", "tbc2"]));
    for (const { slot, course } of resolved(base, {})) if (course.pathway === "business") expect(prereqMet(course, priorCourseIds(base, {}, slot.grade, prof)), course.id).toBe(true);
    const english = (g: Grade) => base.slots.find((s) => s.grade === g && s.cat === "english")!;
    // removing both English classes still meets English for graduation and UC/CSU area B
    const o = { [`basic:-${english(11).id}`]: "removed", [`basic:-${english(12).id}`]: "removed" };
    const a = analyze(applyEdits(base, o), o);
    expect(a.grad.find((r) => r.id === "english")).toMatchObject({ have: 40, met: true });
    expect(a.ag.find((r) => r.id === "b")!.years).toBe(4);
    // offered as an English swap, unless it is already in the plan
    expect(optionsFor(english(11), base, {}, prof).map((c) => c.id)).not.toContain("tbc1");
    const other = buildPlan("balanced", prof, "business");
    expect(optionsFor(other.slots.find((s) => s.id === english(11).id)!, other, {}, prof).map((c) => c.id)).toContain("tbc1");
  });
  it("Marketing and Entrepreneurship follow the catalog, and every business plan meets its prerequisites", () => {
    expect(COURSES.mkt).toMatchObject({ grades: [10, 11, 12], prereq: ["introbiz"] });
    expect(COURSES.entre).toMatchObject({ grades: [11, 12], prereq: ["mkt"] });
    for (const workload of ["light", "steady", "heavy"] as const) for (const kind of ["basic", "balanced", "rigor"] as const) {
      const prof = profile({ workload });
      const base = buildPlan(kind, prof, "business");
      for (const { slot, course } of resolved(base, {})) if (course.pathway === "business") {
        expect(course.grades, `${kind} ${course.id}`).toContain(slot.grade);
        expect(prereqMet(course, priorCourseIds(base, {}, slot.grade, prof)), `${kind} ${course.id}`).toBe(true);
      }
    }
    // Essentials has no Marketing, so swapping to Entrepreneurship there warns about the prerequisite; Balanced has it
    const met = (kind: GenKind) => prereqMet(COURSES.entre, priorCourseIds(buildPlan(kind, profile(), "business"), {}, 12, profile()));
    expect(met("basic")).toBe(false);
    expect(met("balanced")).toBe(true);
  });
  it("only lists real courses as priorities", () => {
    for (const p of Object.values(PRIORITIES)) for (const id of [...p.essential, ...p.nice, ...p.depends.flatMap((d) => d.ids)]) expect(COURSES[id], id).toBeTruthy();
  });
});
