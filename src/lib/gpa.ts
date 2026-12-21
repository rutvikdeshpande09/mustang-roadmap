import type { Course } from "@/data/mhhsData";

export const GRADES = ["A", "B", "C", "D", "F"] as const;
export type LetterGrade = (typeof GRADES)[number];
export const POINTS: Record<LetterGrade, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 };

export interface GpaRow { grade: number; course: Course; letter: LetterGrade; credits: number }

const isHonors = (c: Course) => c.weight !== "regular";
const isAG = (c: Course) => Object.values(c.ag).some((v) => (v ?? 0) > 0);

/** Credit-weighted average. `bonus` adds a point for honors/AP when allowed. */
function avg(rows: GpaRow[], bonusOf: (r: GpaRow) => number): number | null {
  const cr = rows.reduce((a, r) => a + r.credits, 0);
  if (!cr) return null;
  return rows.reduce((a, r) => a + (POINTS[r.letter] + bonusOf(r)) * r.credits, 0) / cr;
}

/**
 * Estimates only. Honors/AP bonus for UC/CSU is capped at 8 semesters (5 credits = 1 semester),
 * only counts for C or better, and UC allows at most 4 of those from grade 10.
 */
function capped(rows: GpaRow[], grade10Cap: boolean): (r: GpaRow) => number {
  const left = new Map<GpaRow, number>();
  let total = 8, g10 = grade10Cap ? 4 : 8;
  for (const r of [...rows].sort((a, b) => a.grade - b.grade)) {
    if (!isHonors(r.course) || r.course.ucWeighted === false || POINTS[r.letter] < 2) continue;
    const sem = r.credits / 5;
    let give = Math.min(sem, total);
    if (r.grade === 10) give = Math.min(give, g10);
    total -= give; if (r.grade === 10) g10 -= give;
    left.set(r, give / sem);
  }
  return (r) => left.get(r) ?? 0;
}

export function computeGpa(rows: GpaRow[]) {
  const unweighted = avg(rows, () => 0);
  const weighted = avg(rows, (r) => (isHonors(r.course) && r.letter !== "F" ? 1 : 0));
  const ag = rows.filter((r) => isAG(r.course));
  const uc = ag.filter((r) => r.grade === 10 || r.grade === 11);
  const csu = ag.filter((r) => r.grade >= 10);
  return {
    unweighted, weighted,
    ucStyle: avg(uc, capped(uc, true)),
    csuStyle: avg(csu, capped(csu, false)),
    agBelowC: ag.filter((r) => POINTS[r.letter] < 2).map((r) => r.course.name),
  };
}
