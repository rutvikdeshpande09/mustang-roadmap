import { describe, expect, it } from "vitest";
import { computeGpa, GpaRow } from "./gpa";
import type { Course } from "@/data/mhhsData";

const course = (weight: Course["weight"], ag: Course["ag"] = {}): Course => ({ weight, ag } as Course);
const row = (grade: number, c: Course, letter: GpaRow["letter"], credits = 10): GpaRow => ({ grade, course: c, letter, credits });

describe("computeGpa", () => {
  it("returns nulls with no classes", () => {
    const r = computeGpa([]);
    expect(r.unweighted).toBeNull(); expect(r.weighted).toBeNull(); expect(r.ucStyle).toBeNull(); expect(r.csuStyle).toBeNull();
  });
  it("unweighted is the credit-weighted 4.0 average", () => {
    const r = computeGpa([row(9, course("regular"), "A"), row(9, course("regular"), "C")]);
    expect(r.unweighted).toBeCloseTo(3);
  });
  it("school weighted adds 1 for Honors/AP but not for an F", () => {
    expect(computeGpa([row(9, course("ap"), "A")]).weighted).toBeCloseTo(5);
    expect(computeGpa([row(9, course("honors"), "F")]).weighted).toBeCloseTo(0);
  });
  it("credits weight the average", () => {
    expect(computeGpa([row(9, course("regular"), "A", 10), row(9, course("regular"), "C", 5)]).unweighted).toBeCloseTo((40 + 10) / 15);
  });
  it("UC-style ignores grade 9 and 12 and non A–G classes", () => {
    const ag = { a: 10 } as Course["ag"];
    const r = computeGpa([row(9, course("regular", ag), "F"), row(10, course("regular", ag), "A"), row(12, course("regular", ag), "F"), row(11, course("regular"), "F")]);
    expect(r.ucStyle).toBeCloseTo(4);
  });
  it("CSU-style includes grade 12", () => {
    const ag = { a: 10 } as Course["ag"];
    expect(computeGpa([row(10, course("regular", ag), "A"), row(12, course("regular", ag), "C")]).csuStyle).toBeCloseTo(3);
  });
  it("honors bonus needs a C or better and is capped at 8 semesters", () => {
    const ag = { a: 10 } as Course["ag"];
    expect(computeGpa([row(11, course("ap", ag), "D")]).csuStyle).toBeCloseTo(1);
    const many = [10, 11, 12].flatMap((g) => [row(g, course("ap", ag), "A"), row(g, course("ap", ag), "A"), row(g, course("ap", ag), "A")]);
    const r = computeGpa(many); // 9 year-long AP = 18 semesters, only 8 earn the bonus
    expect(r.csuStyle).toBeLessThan(5); expect(r.csuStyle).toBeGreaterThan(4);
  });
  it("UC-style gives at most 4 bonus semesters from grade 10", () => {
    const ag = { a: 10 } as Course["ag"];
    const r = computeGpa([row(10, course("ap", ag), "A"), row(10, course("ap", ag), "A"), row(10, course("ap", ag), "A")]);
    expect(r.ucStyle).toBeCloseTo((5 + 5 + 4) / 3);
  });
  it("lists A–G classes below a C", () => {
    const r = computeGpa([{ grade: 10, course: { weight: "regular", ag: { a: 10 }, name: "Geometry" } as unknown as Course, letter: "D", credits: 10 }]);
    expect(r.agBelowC).toEqual(["Geometry"]);
  });
});
