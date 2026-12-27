import { OFFICIAL_CLUBS } from "./clubs";
/**
 * MHHS data layer — everything a counselor or student might update each year lives here.
 *
 * VERIFICATION NOTE: Graduation rules, the pathway sequences named in the project brief,
 * club/sport names and the 2-Honors/AP guidance come from the brief. Course titles flagged
 * `verified: false`, sport seasons, club time-commitments and tryout tips are representative
 * and MUST be checked against the current MHHS Course Catalog / Athletics page before
 * the app is shared with students.
 */

/* ───────────────────────────── Types ───────────────────────────── */

export type Dept =
  | "english" | "math" | "science" | "history" | "language"
  | "vapa" | "pe" | "health" | "elective";
export type Weight = "regular" | "honors" | "ap";
export type AGArea = "a" | "b" | "c" | "d" | "e" | "f" | "g";
export type Tier = "Introductory" | "Concentrator" | "Capstone";
export type PathwayId =
  | "biomed" | "cs" | "engineering" | "business" | "culinary"
  | "digital" | "performing" | "humanities";
export type Grade = 9 | 10 | 11 | 12;

export interface Course {
  id: string;
  name: string;
  dept: Dept;
  grades: number[];
  weight: Weight;
  /** credits earned per department (10 = one year-long course) */
  credits: Partial<Record<Dept, number>>;
  /** credits counted toward each UC/CSU A–G area */
  ag: Partial<Record<AGArea, number>>;
  prereq?: string[]; // any-of
  prereqText?: string;
  upgrade?: string; // weighted version id
  desc: string;
  pathway?: PathwayId;
  tier?: Tier;
  mathLevel?: number;
  verified: boolean;
  note?: string;
  /** MHHS course number from the course list */
  num?: string;
  /** taken at Delta College: "delta" = outside the school day, "dual" = taught on the MHHS campus */
  source?: "delta" | "dual";
  /** whether UC/CSU weights it (honors/AP are always weighted in the MHHS GPA) */
  ucWeighted?: boolean;
}

export interface PathwayStep { grade: Grade; tier: Tier; options: string[] }
export interface Pathway {
  id: PathwayId;
  name: string;
  tagline: string;
  cte: boolean;
  lean: "stem" | "mixed" | "humanities";
  /** completing this pathway also satisfies the 1-year VAPA requirement */
  vapa: boolean;
  careers: string[];
  seq: PathwayStep[];
}

/* ───────────────────────── Rules & requirements ───────────────────────── */

export const SCHEDULE_RULES = {
  periods: "6 classes + Flex period (7th class optional)",
  totalCredits: 230,
  creditsPerYearCourse: 10,
  minGrade: "C or better",
  minGradeWhy:
    "A grade of C or above is required for UC/CSU A–G credit and to advance to the next level of a CTE pathway.",
  gpa: { regular: 4.0, weighted: 5.0 },
  maxWeightedPerYear: 2,
  /** 2026–27 Course Catalog: "a maximum of 2-3 AP courses per year" */
  maxApPerYear: 3,
  weightedNote:
    "MHHS recommends no more than 2 Honors/AP courses per year. An A in Honors/AP earns 5.0 instead of 4.0.",
};

export const GRAD_REQS: {
  id: string; label: string; grad: string; ag: string; credits: number;
}[] = [
  { id: "english", label: "English", grad: "4 years", ag: "4 years", credits: 40 },
  { id: "math", label: "Math", grad: "2 years through Math 1B+", ag: "3 years through Math 3 (4 recommended)", credits: 20 },
  { id: "science", label: "Science", grad: "3 years: 2 Physical + 1 Life science", ag: "2 years of lab science (3 recommended)", credits: 30 },
  { id: "history", label: "History / Social Science", grad: "3.5 years", ag: "2 years", credits: 35 },
  { id: "language", label: "World Language or VAPA", grad: "1 year (or VAPA)", ag: "2 years, same language (3 recommended)", credits: 10 },
  { id: "vapa", label: "Visual & Performing Arts", grad: "1 year", ag: "1 year", credits: 0 },
  { id: "pe", label: "Physical Education", grad: "2 years", ag: "—", credits: 20 },
  { id: "health", label: "Health / Living Skills", grad: "1.5 years (e.g. Adulting 101)", ag: "—", credits: 15 },
  { id: "elective", label: "Electives", grad: "60 credits", ag: "1 year college-prep elective", credits: 60 },
];

export const AG_AREAS: { id: AGArea; name: string; required: number; recommended: number }[] = [
  { id: "a", name: "History / Social Science", required: 2, recommended: 2 },
  { id: "b", name: "English", required: 4, recommended: 4 },
  { id: "c", name: "Mathematics", required: 3, recommended: 4 },
  { id: "d", name: "Laboratory Science", required: 2, recommended: 3 },
  { id: "e", name: "World Language", required: 2, recommended: 3 },
  { id: "f", name: "Visual & Performing Arts", required: 1, recommended: 1 },
  { id: "g", name: "College-Prep Elective", required: 1, recommended: 1 },
];

export const DEPT_LABEL: Record<Dept, string> = {
  english: "English", math: "Math", science: "Science", history: "History",
  language: "Language", vapa: "VAPA", pe: "PE", health: "Health", elective: "Elective",
};

/* ───────────────────────────── Courses ─────────────────────────────
 * Source: "MHHS Anticipated Course List 2026-2027". That list is subject to change with enrollment,
 * staffing and administrative decisions — always check the Course Catalog on the MHHS counseling page.
 * `num` is the MHHS course number. Prerequisites below are typical; the catalog is authoritative.
 */

export const DATA_SOURCES = {
  courses: "MHHS Anticipated Course List 2026–2027 (subject to change)",
  clubs: "MHHS Official Club List and Club Handbook",
};

const DEFAULT_AG: Partial<Record<Dept, AGArea>> = {
  english: "b", math: "c", science: "d", history: "a", language: "e", vapa: "f", elective: "g",
};

interface Opts {
  w?: Weight; cr?: Course["credits"]; ag?: Course["ag"]; pre?: string[]; preText?: string;
  up?: string; pathway?: PathwayId; tier?: Tier; lvl?: number; verified?: boolean; note?: string;
  noAG?: boolean; num?: string; uc?: boolean;
}
const mk = (id: string, name: string, dept: Dept, grades: number[], desc: string, o: Opts = {}): Course => ({
  id, name, dept, grades, desc,
  weight: o.w ?? "regular",
  credits: o.cr ?? { [dept]: 10 },
  ag: o.noAG ? {} : o.ag ?? (DEFAULT_AG[dept] ? { [DEFAULT_AG[dept]!]: 10 } : {}),
  prereq: o.pre, prereqText: o.preText, upgrade: o.up, pathway: o.pathway, tier: o.tier,
  mathLevel: o.lvl, verified: o.verified ?? true, note: o.note, num: o.num, ucWeighted: o.uc,
});
const ALLG = [9, 10, 11, 12];

const core: Course[] = [
  // English
  mk("eng9", "English 9", "english", [9], "Foundations of literary analysis and argument writing.", { num: "200", up: "eng9h" }),
  mk("eng9h", "English 9 Honors", "english", [9], "Faster pace, deeper texts, more independent writing.", { num: "210", w: "honors", uc: false }),
  mk("eng10", "English 10", "english", [10], "World literature, research and rhetoric.", { num: "201", up: "eng10h", pre: ["eng9", "eng9h"], preText: "English 9" }),
  mk("eng10h", "English 10 Honors", "english", [10], "Advanced world literature and composition.", { num: "211", w: "honors", uc: true, pre: ["eng9", "eng9h"], preText: "English 9" }),
  mk("eng11", "English 11", "english", [11], "American literature and expository writing.", { num: "202", up: "aplang", pre: ["eng10", "eng10h"], preText: "English 10" }),
  mk("aplang", "AP English Language and Composition", "english", [11], "College-level rhetoric and argument. AP exam in May.", { num: "222", w: "ap", uc: true, pre: ["eng10", "eng10h"], preText: "English 10 (Honors recommended)" }),
  mk("eng12", "English 12", "english", [12], "Senior composition, literature and college/career writing.", { num: "203", up: "aplit", pre: ["eng11", "aplang"], preText: "English 11" }),
  mk("aplit", "AP English Literature and Composition", "english", [12], "College-level literary analysis. AP exam in May.", { num: "223", w: "ap", uc: true, pre: ["eng11", "aplang"], preText: "English 11" }),

  // Math (Math 1 → 2 → 3)
  mk("math1", "Math 1", "math", [9], "Linear and exponential functions, geometry foundations.", { num: "301", lvl: 1 }),
  mk("math2", "Math 2", "math", [10, 11], "Quadratics, geometry and probability.", { num: "302", lvl: 2, up: "math2h", pre: ["math1"], preText: "Math 1 (or 8th-grade placement)" }),
  mk("math2h", "Math 2 Honors", "math", [9, 10, 11], "Accelerated Math 2 — the Math 2 option for 9th graders.", { num: "312", lvl: 2, w: "honors", uc: false, pre: ["math1"], preText: "Math 1 (or 8th-grade placement)" }),
  mk("math3", "Math 3", "math", [10, 11, 12], "Polynomial, rational and trigonometric functions. Completes A–G math (area C).", { num: "303", lvl: 3, up: "math3h", pre: ["math2", "math2h"], preText: "Math 2" }),
  mk("math3h", "Math 3 Honors", "math", [10, 11, 12], "Accelerated Math 3 that leads into Pre-Calculus.", { num: "313", lvl: 3, w: "honors", uc: false, pre: ["math2", "math2h"], preText: "Math 2" }),
  mk("mathent", "Advanced Entrepreneurial Math", "math", [11, 12], "Applied math for business and entrepreneurship.", { num: "370", lvl: 4 }),
  mk("precalc", "Pre-Calculus", "math", [11, 12], "Functions, trigonometry, series — the 4th year of math UC recommends.", { num: "304", lvl: 4, pre: ["math3", "math3h"], preText: "Math 3" }),
  mk("stats", "Statistics", "math", [11, 12], "Data, probability and inference. A strong 4th math for most majors.", { num: "305", lvl: 4, up: "apstats", pre: ["math3", "math3h"], preText: "Math 3" }),
  mk("apstats", "AP Statistics", "math", [11, 12], "College-level statistics. AP exam in May.", { num: "325", lvl: 4, w: "ap", uc: true, pre: ["math3", "math3h"], preText: "Math 3" }),
  mk("apcalcab", "AP Calculus AB", "math", [11, 12], "Limits, derivatives, integrals. AP exam in May.", { num: "326", lvl: 5, w: "ap", uc: true, pre: ["math3h", "precalc"], preText: "Math 3 Honors or Pre-Calculus (C or better both semesters)" }),
  mk("apcalcbc", "AP Calculus BC", "math", [12], "Calculus AB topics plus series and more. AP exam in May.", { num: "327", lvl: 6, w: "ap", uc: true, pre: ["apcalcab"], preText: "AP Calculus AB (C or better both semesters)" }),

  // Science
  mk("bio", "Biology", "science", [9], "Cells, genetics, evolution and ecology with lab work.", { num: "400", up: "bioh" }),
  mk("bioh", "Biology Honors", "science", [9], "Deeper molecular biology and lab design.", { num: "410", w: "honors", uc: false }),
  mk("apbio", "AP Biology", "science", [11, 12], "College-level biology. AP exam in May.", { num: "420", w: "ap", uc: true, pre: ["chem", "chemh"], preText: "Biology (or Principles of Biomedical Science) and Chemistry, B or better" }),
  mk("chem", "Chemistry", "science", [10, 11, 12], "Matter, reactions and the periodic table with labs.", { num: "405", up: "chemh", pre: ["bio", "bioh", "pbs"], preText: "Biology or Principles of Biomedical Science" }),
  mk("chemh", "Chemistry Honors", "science", [10, 11, 12], "Quantitative chemistry and lab investigation.", { num: "415", w: "honors", uc: true, pre: ["bio", "bioh", "pbs"], preText: "Biology or Principles of Biomedical Science" }),
  mk("apchem", "AP Chemistry", "science", [11, 12], "College-level chemistry. AP exam in May.", { num: "425", w: "ap", uc: true, pre: ["chem", "chemh"], preText: "Chemistry and Math 3, B or better" }),
  mk("physics", "Physics in the Universe", "science", [10, 11, 12], "Motion, energy, waves and the universe, with labs.", { num: "406", up: "physh", pre: ["bio", "bioh"], preText: "Biology" }),
  mk("physh", "Physics Honors", "science", [11, 12], "Accelerated physics with more math.", { num: "416", w: "honors", uc: true, pre: ["math3h", "precalc", "apcalcab"], preText: "Math 3 Honors or higher" }),
  mk("appc", "AP Physics C: Mechanics", "science", [11, 12], "Calculus-based mechanics. AP exam in May.", { num: "426", w: "ap", uc: true, pre: ["physh"], preText: "Physics Honors (B or better), and AP Calculus AB at the same time or earlier" }),
  mk("earth", "Earth & Space Science", "science", [10, 11, 12], "Earth systems, astronomy and climate.", { num: "408" }),
  mk("apes", "AP Environmental Science", "science", [11, 12], "College-level environmental science. AP exam in May.", { num: "427", w: "ap", uc: true, pre: ["bio", "bioh", "chem", "chemh"], preText: "Biology and Chemistry" }),

  // History / Social Science (3.5 years = 5 + 10 + 10 + 10)
  mk("globalhealth", "Global Studies + Health", "history", [9], "Two paired semesters: Global Studies (history, area A) and Health.", {
    num: "100 + 101", cr: { history: 5, health: 5 }, ag: { a: 5, g: 5 },
  }),
  mk("wh", "World History", "history", [10], "Global history from early modern period to today.", { num: "102", up: "apwh" }),
  mk("apwh", "AP World History", "history", [10], "College-level world history. AP exam in May.", { num: "122", w: "ap", uc: true }),
  mk("aphg", "AP Human Geography", "history", [10, 11, 12], "College-level human geography. AP exam in May.", { num: "142", w: "ap", uc: true }),
  mk("ush", "U.S. History", "history", [11], "From Reconstruction to the present.", { num: "103", up: "apush" }),
  mk("apush", "AP U.S. History", "history", [11], "College-level U.S. history. AP exam in May.", { num: "123", w: "ap", uc: true }),
  mk("govecon", "Government + Economics", "history", [12], "Two paired semesters: Government (area A) and Economics (area G).", { num: "104 + 105", up: "apgov", ag: { a: 5, g: 5 } }),
  mk("apgov", "AP Government & Politics + AP Macroeconomics", "history", [12], "Two paired AP semesters. AP exams in May.", { num: "124 + 125", w: "ap", uc: true, ag: { a: 5, g: 5 } }),

  // PE & Health
  mk("pe1", "PE Course 1: Freshman PE", "pe", [9], "Fitness, team sports and lifelong wellness.", { num: "800", noAG: true }),
  mk("pe2", "PE Course 2: Team Sports", "pe", [10, 11, 12], "Team-sport skills and conditioning.", { num: "801", pre: ["pe1"], preText: "PE Course 1", noAG: true }),
  mk("pe2hp", "PE Course 2: Human Performance", "pe", [10, 11, 12], "Training, fitness science and performance.", { num: "802", pre: ["pe1"], preText: "PE Course 1", noAG: true }),
  mk("pe2lf", "PE Course 2: Lifetime Fitness", "pe", [10, 11, 12], "Lifelong fitness habits.", { num: "803", pre: ["pe1"], preText: "PE Course 1", noAG: true }),
  mk("pe2rs", "PE Course 2: Racquet Sports", "pe", [10, 11, 12], "Badminton, tennis and other racquet sports.", { num: "804", pre: ["pe1"], preText: "PE Course 1", noAG: true }),
  mk("pe2yg", "PE Course 2: Yoga", "pe", [10, 11, 12], "Yoga, flexibility and mindfulness.", { num: "805", pre: ["pe1"], preText: "PE Course 1", noAG: true }),
  mk("adulting", "Adulting 101", "health", [12], "Money, health, relationships and independent-living skills.", { num: "106", ag: { g: 10 } }),

  // Visual arts & other VAPA
  mk("art1", "Art 1", "vapa", ALLG, "Drawing, painting and design fundamentals.", { num: "600" }),
  mk("art2", "Art 2", "vapa", [10, 11, 12], "Continuing studio art.", { num: "601", pre: ["art1"], preText: "Art 1" }),
  mk("art3", "Art 3", "vapa", [11, 12], "Advanced studio art.", { num: "602", pre: ["art2"], preText: "Art 2" }),
  mk("apart", "AP Studio Art: Drawing", "vapa", [11, 12], "Portfolio-based college-level art. AP portfolio in May.", { num: "620", w: "ap", uc: true }),
  mk("cer1", "Ceramics 1", "vapa", ALLG, "Hand-building and wheel throwing.", { num: "610" }),
  mk("cer2", "Ceramics 2", "vapa", [10, 11, 12], "Continuing ceramics.", { num: "611", pre: ["cer1"], preText: "Ceramics 1" }),
  mk("cer3", "Ceramics 3", "vapa", [11, 12], "Advanced ceramics.", { num: "612", pre: ["cer2"], preText: "Ceramics 2" }),
  mk("guitar", "Guitar", "vapa", ALLG, "Beginning to intermediate guitar.", { num: "676" }),
  mk("stage1", "Stagecraft 1 (application)", "vapa", ALLG, "Backstage and technical theater. Application required.", { num: "663" }),
  mk("hiphop", "Hip Hop Dance", "vapa", [11, 12], "Hip hop technique and choreography. Not A–G approved.", { num: "652", noAG: true }),

  // Electives (non-pathway)
  mk("law", "Law and Society (Mock Trial)", "elective", ALLG, "Legal system, trial procedure and Mock Trial preparation.", { num: "743" }),
  mk("journ1", "Journalism 1", "elective", ALLG, "Reporting, writing and publication design.", { num: "750" }),
  mk("journ2", "Journalism 2", "elective", [10, 11, 12], "Advanced reporting and editing.", { num: "751", pre: ["journ1"], preText: "Journalism 1" }),
  mk("yearbook", "Yearbook / Publications", "elective", ALLG, "Photography, layout and storytelling for the yearbook.", { num: "752" }),
  mk("psych", "Psychology + Sociology", "elective", [10, 11, 12], "Two paired semesters on behavior and society.", { num: "740 + 742" }),
  mk("appsych", "AP Psychology", "elective", [10, 11, 12], "College-level psychology. AP exam in May.", { num: "741", w: "ap", uc: true }),
  mk("crimjust", "Criminal Justice", "elective", [10, 11, 12], "How the criminal-justice system works.", { num: "753" }),
  mk("leadership", "Leadership (application)", "elective", ALLG, "ASB Leadership: plan events, run Club Rush, support clubs. Application required.", { num: "760" }),
  mk("workexp", "Exploratory Work Experience", "elective", [11, 12], "Career exploration with work-based learning.", { num: "761" }),
  mk("apsem", "AP Seminar (AP Capstone)", "elective", [10, 11, 12], "Research and argument skills; first course of the AP Capstone Diploma.", { num: "766", w: "ap", uc: true, ag: { b: 10 } }),
  mk("apres", "AP Research", "elective", [11, 12], "Independent research project. AP Seminar is the prerequisite.", { num: "765", w: "ap", uc: true, pre: ["apsem"], preText: "AP Seminar" }),
  mk("online", "Mustang Online / Early College elective", "elective", [10, 11, 12], "Online and dual-enrollment college-credit options. Ask your counselor which are open to you.", { verified: false, note: "See the Early College Pathway and Mustang Online pages on the MHHS site." }),
];

/* World languages — generated per language. Other languages ("xlang") are not MHHS courses. */
const LANGS: Record<string, { label: string; nums: string[] }> = {
  spanish: { label: "Spanish", nums: ["500", "501", "502", "520"] },
  french: { label: "French", nums: ["504", "505", "506", "524"] },
  chinese: { label: "Chinese", nums: ["508", "509", "510", "511"] },
  xlang: { label: "Other World Language", nums: ["", "", ""] },
};
const XNOTE = "Not an MHHS course. Ask your counselor whether MHHS offers it, or whether a proficiency assessment, community college or online option can count — and what UC/CSU will accept.";
const langCourses: Course[] = Object.entries(LANGS).flatMap(([id, { label, nums }]) => {
  const x = id === "xlang";
  const list = [
    mk(`${id}1`, `${label} 1`, "language", ALLG, `Beginning ${label}: speaking, listening, reading and writing.`, { num: nums[0] }),
    mk(`${id}2`, `${label} 2`, "language", [10, 11, 12], `Continuing ${label} with expanded grammar and conversation.`, { num: nums[1], pre: [`${id}1`], preText: `${label} 1` }),
    mk(`${id}3`, `${label} 3`, "language", [11, 12], `Intermediate ${label}. A 3rd year is recommended for UC.`, { num: nums[2], pre: [`${id}2`], preText: `${label} 2` }),
  ];
  if (!x) list.push(mk(`${id}4`, `AP ${label}`, "language", [12], `College-level ${label}. AP exam in May.`, { num: nums[3], w: "ap", uc: true, pre: [`${id}3`], preText: `${label} 3`, verified: id !== "french" }));
  return x ? list.map((c) => ({ ...c, verified: false, note: XNOTE })) : list;
});

/* Performing arts — five disciplines × four years. Ensemble course titles repeat by year at MHHS. */
export const PERFORMING_VARIANTS: Record<string, string> = {
  band: "Band", choir: "Choir", orch: "Orchestra", theater: "Drama", dance: "Dance",
};
const PERF_COURSES: Record<string, { names: string[]; nums: string[] }> = {
  band: { names: ["Concert Band", "Symphonic Band", "Symphonic Band (year 3)", "Symphonic Band (year 4)"], nums: ["681", "672", "672", "672"] },
  choir: { names: ["Concert Choir", "Concert Choir (year 2)", "Chamber Choir (audition)", "Chamber Choir (year 4)"], nums: ["670", "670", "671", "671"] },
  orch: { names: ["Beginning Orchestra", "Orchestra", "Advanced Orchestra (audition)", "Advanced Orchestra (year 4)"], nums: ["682", "673", "678", "678"] },
  theater: { names: ["Drama 1", "Drama 2", "Advanced Drama", "Advanced Drama (year 4)"], nums: ["660", "661", "662", "662"] },
  dance: { names: ["Beginning Dance", "Intermediate Dance", "Advanced Dance (audition)", "Advanced Dance (year 4)"], nums: ["650", "651", "653", "653"] },
};
const TIER_BY_LEVEL: Tier[] = ["Introductory", "Concentrator", "Concentrator", "Capstone"];
const performing: Course[] = Object.keys(PERFORMING_VARIANTS).flatMap((id) =>
  [1, 2, 3, 4].map((lvl) =>
    mk(`${id}${lvl}`, PERF_COURSES[id].names[lvl - 1], "vapa", ALLG,
      lvl === 1 ? `Entry-level ${PERFORMING_VARIANTS[id].toLowerCase()} — a good place to start.` : `Year ${lvl} of ${PERFORMING_VARIANTS[id].toLowerCase()}: more advanced repertoire, performances and leadership.`,
      {
        num: PERF_COURSES[id].nums[lvl - 1], pathway: "performing", tier: TIER_BY_LEVEL[lvl - 1], pre: lvl > 1 ? [`${id}${lvl - 1}`] : undefined,
        preText: lvl > 1 ? PERF_COURSES[id].names[lvl - 2] : undefined, verified: lvl <= 2,
        note: "Ensemble courses repeat by year, and some levels need an audition. Confirm your placement with the teacher.",
      })
  )
);

/* CTE pathway courses (areas per the 2026–27 list) */
const cte: Course[] = [
  // Biomedical Science (PLTW) — A–G area D
  mk("pbs", "Principles of Biomedical Science Honors", "elective", ALLG, "Investigate a medical mystery through hands-on lab and case work.", { num: "411", w: "honors", uc: true, ag: { d: 10 }, pathway: "biomed", tier: "Introductory" }),
  mk("hbs", "Human Body Systems Honors", "elective", [10, 11, 12], "Explore body systems and how they work together.", { num: "412", w: "honors", uc: true, ag: { d: 10 }, pathway: "biomed", tier: "Concentrator", pre: ["pbs"], preText: "Principles of Biomedical Science (C or better)" }),
  mk("medint", "Medical Interventions Honors", "elective", [11, 12], "Follow a patient through diagnosis, treatment and recovery.", { num: "413", w: "honors", uc: true, ag: { d: 10 }, pathway: "biomed", tier: "Concentrator", pre: ["hbs"], preText: "Human Body Systems (C or better)" }),
  mk("bioinnov", "Biomedical Innovation", "elective", [12], "Capstone: design a solution to a real health challenge.", { num: "414", ag: { d: 10 }, pathway: "biomed", tier: "Capstone", pre: ["medint"], preText: "Medical Interventions (C or better)" }),

  // Computer Science (PLTW)
  mk("cse", "Computer Science Essentials", "elective", ALLG, "Programming, computing systems and the impact of tech.", { num: "720", ag: { d: 10 }, pathway: "cs", tier: "Introductory" }),
  mk("gamedes", "Game Design", "elective", [10, 11, 12], "Design and build playable games.", { num: "724", pathway: "cs", tier: "Concentrator", pre: ["cse"], preText: "Computer Science Essentials" }),
  mk("apcsp", "AP Computer Science Principles", "elective", [10, 11, 12], "Breadth course: algorithms, data, the internet. AP exam in May.", { num: "721", w: "ap", uc: true, ag: { d: 10 }, pathway: "cs", tier: "Concentrator", pre: ["cse"], preText: "Computer Science Essentials" }),
  mk("apcsa", "AP Computer Science A", "elective", [11, 12], "Java programming and data structures. AP exam in May.", { num: "722", w: "ap", uc: true, ag: { c: 10 }, pathway: "cs", tier: "Concentrator", pre: ["apcsp", "gamedes", "cse"], preText: "AP CS Principles, Game Design or CS Essentials" }),
  mk("apcyber", "AP Cybersecurity", "elective", [11, 12], "Defend systems and data. AP exam in May.", { num: "726", w: "ap", uc: true, ag: { d: 10 }, pathway: "cs", tier: "Concentrator", pre: ["apcsp", "gamedes", "cse"], preText: "A prior computer science course" }),
  mk("appliedcs", "Applied Computer Science", "elective", [12], "Capstone: build a project with a real client or team.", { num: "725", pathway: "cs", tier: "Capstone", pre: ["apcsa", "apcyber"], preText: "AP Computer Science A or AP Cybersecurity" }),

  // Engineering (PLTW) — A–G area D
  mk("ied", "Intro to Engineering Design Honors", "elective", ALLG, "CAD modeling and the engineering design process.", { num: "710", w: "honors", uc: true, ag: { d: 10 }, pathway: "engineering", tier: "Introductory" }),
  mk("poe", "Principles of Engineering Honors", "elective", [10, 11, 12], "Mechanisms, energy, materials and control systems.", { num: "711", w: "honors", uc: true, ag: { d: 10 }, pathway: "engineering", tier: "Concentrator", pre: ["ied"], preText: "Intro to Engineering Design" }),
  mk("cim", "Computer Integrated Manufacturing Honors", "elective", [11, 12], "Robotics, CNC and automated manufacturing.", { num: "712", w: "honors", uc: true, ag: { d: 10 }, pathway: "engineering", tier: "Concentrator", pre: ["poe"], preText: "Principles of Engineering" }),
  mk("edd", "Engineering Design & Development Honors", "elective", [12], "Capstone: research, design and test a solution with an advisor.", { num: "713", w: "honors", uc: true, ag: { d: 10 }, pathway: "engineering", tier: "Capstone", pre: ["cim"], preText: "Computer Integrated Manufacturing" }),

  // Business
  mk("introbiz", "Introduction to Business", "elective", ALLG, "Entrepreneurship, marketing and personal finance basics.", { num: "700", pathway: "business", tier: "Introductory" }),
  mk("sbe", "School Based Enterprise", "elective", [10, 11, 12], "Run a real student-operated business.", { num: "705", pathway: "business", tier: "Concentrator", pre: ["introbiz"], preText: "Introduction to Business" }),
  mk("intbiz", "Intermediate Business Honors", "elective", [10, 11, 12], "Deeper business strategy, finance and operations.", { num: "708", w: "honors", uc: false, pathway: "business", tier: "Concentrator", pre: ["introbiz"], preText: "Introduction to Business" }),
  mk("tbc1", "Tech Business Communications 1 Honors", "english", [11, 12], "Professional writing, presentations and business technology. Counts as English, not just an elective.", { num: "709", w: "honors", uc: true, pathway: "business", tier: "Concentrator", pre: ["intbiz"], preText: "Intermediate Business Honors", note: "Can take the place of English 11 (2026–27 Course Catalog). If you have both, you can remove English 11 to make room for another class. Check with your counselor first." }),
  mk("mkt", "Marketing Honors", "elective", [11, 12], "Branding, advertising and consumer behavior.", { num: "707", w: "honors", uc: true, pathway: "business", tier: "Concentrator", pre: ["sbe", "intbiz"], preText: "School Based Enterprise or Intermediate Business" }),
  mk("tbc2", "Tech Business Communications 2 Honors", "english", [12], "Capstone: portfolio, certifications and a client project. Counts as English, not just an elective.", { num: "714", w: "honors", uc: true, pathway: "business", tier: "Capstone", pre: ["tbc1"], preText: "Tech Business Communications 1", note: "Can take the place of English 12 (2026–27 Course Catalog). If you have both, you can remove English 12 to make room for another class. Check with your counselor first." }),
  mk("entre", "Entrepreneurship Honors", "elective", [12], "Capstone: build and pitch a venture.", { num: "706", w: "honors", uc: true, pathway: "business", tier: "Capstone", pre: ["mkt", "tbc1", "sbe", "intbiz"], preText: "A prior business course" }),

  // Culinary
  mk("cul1", "Culinary 1", "elective", ALLG, "Kitchen safety, knife skills and foundational cooking methods.", { num: "730", pathway: "culinary", tier: "Introductory" }),
  mk("cul2", "Culinary 2", "elective", [10, 11, 12], "Food production, nutrition and teamwork in a working kitchen.", { num: "731", pathway: "culinary", tier: "Concentrator", pre: ["cul1"], preText: "Culinary 1" }),
  mk("cul3", "Culinary 3 Baking", "elective", [11, 12], "Baking and pastry production.", { num: "733", pathway: "culinary", tier: "Concentrator", pre: ["cul2"], preText: "Culinary 2" }),
  mk("culcap", "Catering (Capstone)", "elective", [11, 12], "Run catered events and a student-led kitchen operation.", { num: "732", pathway: "culinary", tier: "Capstone", pre: ["cul2", "cul3"], preText: "Culinary 2 or 3" }),

  // Digital Arts & Video Production (Digital Arts or Media Arts track)
  mk("dig1", "Digital Arts 1", "vapa", ALLG, "Layout, color, typography and digital illustration.", { num: "603", pathway: "digital", tier: "Introductory" }),
  mk("dig2", "Digital Arts 2", "vapa", [10, 11, 12], "Continuing digital design and illustration.", { num: "604", pathway: "digital", tier: "Concentrator", pre: ["dig1"], preText: "Digital Arts 1" }),
  mk("dig3", "Digital Arts 3 (Capstone)", "vapa", [11, 12], "Portfolio-grade digital design capstone.", { num: "605", pathway: "digital", tier: "Capstone", pre: ["dig2"], preText: "Digital Arts 2" }),
  mk("med1", "Media Arts 1", "vapa", ALLG, "Video, photo and media fundamentals.", { num: "614", pathway: "digital", tier: "Introductory" }),
  mk("med2", "Media Arts 2", "vapa", [10, 11, 12], "Camera, lighting, sound and editing workflow.", { num: "608", pathway: "digital", tier: "Concentrator", pre: ["med1"], preText: "Media Arts 1" }),
  mk("med3", "Media Arts 3 (Capstone)", "vapa", [10, 11, 12], "Produce a portfolio-grade short film or media campaign.", { num: "609", pathway: "digital", tier: "Capstone", pre: ["med2"], preText: "Media Arts 2" }),
];

/* ───────── Delta College & other non-MHHS options ─────────
 * Source: MHHS "Non-MHHS Courses" pages (Articulated, Non-Articulated, Dual Enrollment, Language Academies, World Language)
 * and the Early College pages. Rules, deadlines and schedules change each term. Confirm everything with your counselor.
 * Delta classes on the MHHS transcript are weighted on the 5.0 scale and one Delta semester equals one MHHS year-long course. */

export interface DeltaOption {
  id: string; courseId: string; kind: "articulated" | "dual";
  title: string;           // what the student sees
  code: string;            // Delta course code
  replaces?: string[];     // MHHS courses this replaces in the plan
  group?: string;          // only one option per group
  when: string;            // timing / deadline
  note?: string;
  electiveDept?: Dept;
}
const dmk = (id: string, name: string, dept: Dept, desc: string, source: "delta" | "dual", o: Opts = {}): Course => ({ ...mk(id, name, dept, ALLG, desc, { w: "honors", verified: false, ...o }), source });

const deltaCourses: Course[] = [
  dmk("d_wh", "World History (Delta HIST 2B)", "history", "Taken at Delta College instead of MHHS World History. Counts as a weighted 5.0-scale class.", "delta", { ag: { a: 10 }, note: "Finish by December of 9th grade for it to replace 10th-grade World History." }),
  dmk("d_ush", "U.S. History (Delta HIST C1001/C1002)", "history", "Taken at Delta College instead of MHHS U.S. History. Counts as a weighted 5.0-scale class.", "delta", { ag: { a: 10 }, note: "Finish by December of 10th grade." }),
  dmk("d_eng11", "English 11 (Delta ENGL C1000)", "english", "Taken at Delta College instead of MHHS English 11. Counts as a weighted 5.0-scale class.", "delta", { ag: { b: 10 }, note: "Finish by December of 10th grade. ENGL C1000 can't replace Senior English." }),
  dmk("d_eng12", "English 12 (Delta ENGL C1002)", "english", "Taken at Delta College instead of MHHS English 12. Counts as a weighted 5.0-scale class.", "delta", { ag: { b: 10 }, note: "Finish by December of 11th grade." }),
  dmk("d_govecon", "Government + Economics (Delta POLS C1000 + ECON C2002)", "history", "Taken at Delta College instead of MHHS Government and Economics. Class of 2028 and younger must take both.", "delta", { ag: { a: 5, g: 5 }, note: "Finish by December of 11th grade." }),
  dmk("dual_eng", "English 11 (Delta ENGL C1000, on the MHHS campus)", "english", "Dual enrollment: a Delta class taught at MHHS during the school day. You earn high school and college credit.", "dual", { ag: { b: 10 } }),
  dmk("dual_hist", "U.S. History (Delta HIST C1001, on the MHHS campus)", "history", "Dual enrollment: a Delta class taught at MHHS during the school day. You earn high school and college credit.", "dual", { ag: { a: 10 } }),
  dmk("dual_psyc", "Intro to Psychology (Delta PSYC C1000, on campus)", "elective", "Dual enrollment: Delta Psychology taught at MHHS during the school day.", "dual", { ag: { g: 10 }, note: "Check the UC/CSU A–G list for how this counts." }),
  dmk("dual_psyc2", "Statistical Methods for Psychology (Delta PSYC 2, on campus)", "elective", "Dual enrollment: statistics for psychology, taught at MHHS during the school day.", "dual", { ag: { g: 10 }, pre: ["math3", "math3h"], preText: "Math 3 (Intermediate Algebra)", note: "Check the UC/CSU A–G list for how this counts." }),
  dmk("dual_aj", "Criminal Justice in Society (Delta AJ 21, on campus)", "elective", "Dual enrollment: how the justice system works, taught at MHHS during the school day.", "dual", { ag: { g: 10 }, note: "Check the UC/CSU A–G list for how this counts." }),
];

export const DELTA_OPTIONS: DeltaOption[] = [
  { id: "d_wh", courseId: "d_wh", kind: "articulated", title: "World History", code: "HIST 2B", replaces: ["wh", "apwh"], group: "wh", when: "Finish by Dec. of 9th grade" },
  { id: "d_ush", courseId: "d_ush", kind: "articulated", title: "U.S. History", code: "HIST C1001 or C1002", replaces: ["ush", "apush"], group: "ush", when: "Finish by Dec. of 10th grade" },
  { id: "d_eng11", courseId: "d_eng11", kind: "articulated", title: "English 11", code: "ENGL C1000", replaces: ["eng11", "aplang"], group: "eng11", when: "Finish by Dec. of 10th grade", note: "Not allowed for Senior English." },
  { id: "d_eng12", courseId: "d_eng12", kind: "articulated", title: "English 12", code: "ENGL C1002", replaces: ["eng12", "aplit"], group: "eng12", when: "Finish by Dec. of 11th grade" },
  { id: "d_govecon", courseId: "d_govecon", kind: "articulated", title: "Government + Economics", code: "POLS C1000 + ECON C2002", replaces: ["govecon", "apgov"], group: "govecon", when: "Finish by Dec. of 11th grade", note: "Class of 2028 and younger: you must take both." },
  { id: "dual_eng", courseId: "dual_eng", kind: "dual", title: "English 11", code: "ENGL C1000", replaces: ["eng11", "aplang"], group: "eng11", when: "On campus, school day" },
  { id: "dual_hist", courseId: "dual_hist", kind: "dual", title: "U.S. History", code: "HIST C1001", replaces: ["ush", "apush"], group: "ush", when: "On campus, school day" },
  { id: "dual_psyc", courseId: "dual_psyc", kind: "dual", title: "Intro to Psychology", code: "PSYC C1000", when: "On campus, school day", electiveDept: "elective" },
  { id: "dual_psyc2", courseId: "dual_psyc2", kind: "dual", title: "Psychology Statistics", code: "PSYC 2", when: "On campus · needs Math 3", electiveDept: "elective" },
  { id: "dual_aj", courseId: "dual_aj", kind: "dual", title: "Criminal Justice", code: "AJ 21", when: "On campus, school day", electiveDept: "elective" },
];

export const OUTSIDE_STEPS = ["Apply to Delta and get your Delta ID", "Fill out the CES form. Your counselor must sign it", "Sign up in MyDelta when registration opens"];
export const OUTSIDE_RULES = [
  "Counselor approval is required. A 3.0 GPA at MHHS is strongly recommended.",
  "The earliest you can start is fall of 9th grade.",
  "Take the class at MHHS too and the Delta one is removed (it counts as a repeat).",
  "Classes that need a prerequisite require an official MHHS transcript sent to Delta.",
];
export const LANGUAGE_ACADEMIES = ["Tamil", "Telugu", "Kannada", "Hindi", "Arabic", "Punjabi"];

export const COURSES: Record<string, Course> = Object.fromEntries(
  [...core, ...langCourses, ...performing, ...cte, ...deltaCourses].map((c) => [c.id, c])
);

/* ───────────────────────────── Pathways ───────────────────────────── */

const step = (grade: Grade, tier: Tier, ...options: string[]): PathwayStep => ({ grade, tier, options });
const perf = (lvl: number): string[] => Object.keys(PERFORMING_VARIANTS).map((v) => `${v}${lvl}`);

export const PATHWAYS: Record<PathwayId, Pathway> = {
  biomed: {
    id: "biomed", name: "Biomedical Science", cte: true, lean: "stem", vapa: false,
    tagline: "From a medical mystery to a health-innovation capstone.",
    careers: ["Physician", "Nurse", "Biomedical researcher", "Physical therapist"],
    seq: [step(9, "Introductory", "pbs"), step(10, "Concentrator", "hbs"), step(11, "Concentrator", "medint"), step(12, "Capstone", "bioinnov")],
  },
  cs: {
    id: "cs", name: "Computer Science", cte: true, lean: "stem", vapa: false,
    tagline: "Code, games, cybersecurity and the AP sequence colleges recognize.",
    careers: ["Software engineer", "Data scientist", "Game developer", "Cybersecurity analyst"],
    seq: [step(9, "Introductory", "cse"), step(10, "Concentrator", "gamedes", "apcsp"), step(11, "Concentrator", "apcsa", "apcyber"), step(12, "Capstone", "appliedcs")],
  },
  engineering: {
    id: "engineering", name: "Engineering", cte: true, lean: "stem", vapa: false,
    tagline: "Design, prototype and manufacture in a four-course honors sequence.",
    careers: ["Mechanical engineer", "Robotics engineer", "Architect", "Manufacturing engineer"],
    seq: [step(9, "Introductory", "ied"), step(10, "Concentrator", "poe"), step(11, "Concentrator", "cim"), step(12, "Capstone", "edd")],
  },
  business: {
    id: "business", name: "Business", cte: true, lean: "mixed", vapa: false,
    tagline: "Run a school enterprise, then communicate like a professional.",
    careers: ["Entrepreneur", "Marketing manager", "Financial analyst", "Operations manager"],
    seq: [step(9, "Introductory", "introbiz"), step(10, "Concentrator", "intbiz", "sbe"), step(11, "Concentrator", "tbc1", "mkt"), step(12, "Capstone", "tbc2", "entre")],
  },
  culinary: {
    id: "culinary", name: "Culinary Arts", cte: true, lean: "mixed", vapa: false,
    tagline: "Work a real kitchen and finish by running catered events.",
    careers: ["Chef", "Baker", "Food scientist", "Hospitality manager"],
    seq: [step(9, "Introductory", "cul1"), step(10, "Concentrator", "cul2"), step(11, "Concentrator", "cul3"), step(12, "Capstone", "culcap")],
  },
  digital: {
    id: "digital", name: "Digital Arts & Video Production", cte: true, lean: "mixed", vapa: true,
    tagline: "Choose Digital Arts or Media Arts: a three-course pathway ending in a capstone.",
    careers: ["Filmmaker", "Motion designer", "Graphic designer", "Producer"],
    seq: [step(9, "Introductory", "dig1", "med1"), step(10, "Concentrator", "dig2", "med2"), step(11, "Capstone", "dig3", "med3")],
  },
  performing: {
    id: "performing", name: "Dance & Performing Arts", cte: true, lean: "mixed", vapa: true,
    tagline: "Band, Choir, Orchestra, Drama or Dance — four years of craft.",
    careers: ["Musician", "Actor", "Choreographer", "Music educator"],
    seq: [step(9, "Introductory", ...perf(1)), step(10, "Concentrator", ...perf(2)), step(11, "Concentrator", ...perf(3)), step(12, "Capstone", ...perf(4))],
  },
  humanities: {
    id: "humanities", name: "Humanities & Law", cte: false, lean: "humanities", vapa: false,
    tagline: "An academic-enrichment track for debaters, writers and future lawyers (not an official CTE pathway).",
    careers: ["Attorney", "Teacher", "Journalist", "Public policy"],
    seq: [step(9, "Introductory", "law"), step(10, "Concentrator", "journ1"), step(11, "Concentrator", "appsych", "apsem"), step(12, "Capstone", "leadership", "apres")],
  },
};
export const PATHWAY_ORDER: PathwayId[] = ["biomed", "cs", "engineering", "business", "culinary", "digital", "performing", "humanities"];

/* ───────────────────────── What to prioritize ─────────────────────────
 * Student advice, not school policy. Engineering comes from an interview with an MHHS senior on that path (Dec 2026).
 * Biomed is second-hand from the same interview, so it is labelled that way. Add other pathways after talking to students in them. */
export interface Priority { source: string; essential: string[]; depends: { ids: string[]; when: string }[]; nice: string[]; tips: string[] }
export const PRIORITIES: Partial<Record<PathwayId, Priority>> = {
  engineering: {
    source: "From an MHHS senior on the engineering path",
    essential: ["math3h", "apcalcab", "apcalcbc", "chemh", "physh"],
    depends: [
      { ids: ["appc"], when: "Mechanical or electrical engineering" },
      { ids: ["apchem"], when: "Chemical or biomedical engineering" },
      { ids: ["apbio"], when: "Biomedical engineering" },
    ],
    nice: ["bioh", "eng9h"],
    tips: [
      "Try not to take AP Chemistry and AP Physics C in the same year. Students who do often give up on one of them.",
      "Third-year engineering (CIM) is project-based, so it is a different kind of hard from the test-heavy second year (POE).",
      "Pick hard classes because they help with what you want to do, not for the GPA boost.",
    ],
  },
  biomed: {
    source: "Second-hand, from an MHHS senior with friends in biomed",
    essential: ["apbio", "apchem"],
    depends: [],
    nice: [],
    tips: [
      "AP Physics C is usually not worth it here unless you want engineering too.",
      "The course catalog says biomed students don't need freshman Biology. Ask your counselor before you drop it.",
    ],
  },
};

/* ───────────────────────────── Quiz ───────────────────────────── */

export interface QuizOption {
  id: string; label: string; sub?: string;
  weights?: Partial<Record<PathwayId, number>>;
}
export interface QuizStep {
  id: "subjects" | "careers" | "math" | "workload" | "language" | "background" | "creative" | "vibe";
  title: string; hint: string; multi: boolean; max?: number; options: QuizOption[];
  /** option id that reveals a free-text box */ otherId?: string; doneId?: string;
  /** free-text step */ text?: boolean;
}

export const QUIZ: QuizStep[] = [
  {
    id: "subjects", multi: true, max: 3,
    title: "What sounds fun to learn?", hint: "",
    options: [
      { id: "bio", label: "Biology & health", weights: { biomed: 3 } },
      { id: "code", label: "Coding & computers", weights: { cs: 3 } },
      { id: "build", label: "Building, math & design", weights: { engineering: 3, cs: 1 } },
      { id: "biz", label: "Business, money & marketing", weights: { business: 3 } },
      { id: "food", label: "Cooking & food", weights: { culinary: 3 } },
      { id: "media", label: "Film, photo & digital design", weights: { digital: 3 } },
      { id: "perform", label: "Music, theater & dance", weights: { performing: 3 } },
      { id: "words", label: "History, debate & writing", weights: { humanities: 3 } },
    ],
  },
  {
    id: "careers", multi: true, max: 3,
    title: "What job could you see yourself doing?", hint: "A guess is fine.",
    options: [
      { id: "med", label: "Doctor, nurse or therapist", weights: { biomed: 3 } },
      { id: "soft", label: "Software, AI or games", weights: { cs: 3, digital: 1 } },
      { id: "eng", label: "Engineer or architect", weights: { engineering: 3 } },
      { id: "ent", label: "Entrepreneur, marketer or finance", weights: { business: 3 } },
      { id: "chef", label: "Chef, baker or hospitality", weights: { culinary: 3 } },
      { id: "create", label: "Filmmaker, designer or creator", weights: { digital: 3 } },
      { id: "artist", label: "Musician, actor or dancer", weights: { performing: 3 } },
      { id: "law", label: "Lawyer, teacher or public service", weights: { humanities: 3 } },
      { id: "unsure", label: "Not sure yet", sub: "That's normal — we'll start broad." },
    ],
  },
  {
    id: "math", multi: false,
    title: "Which math class do you start in?", hint: "Not sure? Ask your counselor or check your placement letter.",
    options: [
      { id: "m1", label: "Math 1", sub: "Most 9th graders start here." },
      { id: "m2", label: "Math 2", sub: "You already finished Algebra 1 in 8th grade." },
    ],
  },
  {
    id: "workload", multi: false,
    title: "How busy do you want to be?", hint: "",
    options: [
      { id: "light", label: "Chill", sub: "Sports, family and sleep come first." },
      { id: "steady", label: "A few hard classes", sub: "Honors or AP where I'm strong. Counselors suggest about 2 a year." },
      { id: "heavy", label: "Challenge me", sub: "I'm aiming for top colleges. No Honors limit, but we put the classes that matter most first." },
    ],
  },
  {
    id: "language", multi: false,
    title: "Which language class?", hint: "Colleges want 2 years of the same language.",
    options: [
      { id: "spanish", label: "Spanish" },
      { id: "french", label: "French" },
      { id: "chinese", label: "Chinese" },
      { id: "other", label: "A different language", sub: "You'll type it in next." },
      { id: "done", label: "I learn it outside school", sub: "Weekend or online school (like Kannada, Hindi, Tamil). Frees room for other classes." },
    ],
    otherId: "other", doneId: "done",
  },
  {
    id: "background", multi: false, text: true, options: [],
    title: "What do you already do?",
    hint: "",
  },
  {
    id: "creative", multi: false,
    title: "Pick a creative class", hint: "You need 1 year of art, music or drama.",
    options: [
      { id: "art", label: "Visual art" },
      { id: "band", label: "Band" },
      { id: "choir", label: "Choir" },
      { id: "orch", label: "Orchestra" },
      { id: "theater", label: "Theater / Drama" },
      { id: "dance", label: "Dance" },
    ],
  },
  {
    id: "vibe", multi: true, max: 3,
    title: "After school, you'd rather…", hint: "We use this to match clubs and sports.",
    options: [
      { id: "compete", label: "Compete and win" },
      { id: "serve", label: "Help my community" },
      { id: "lead", label: "Lead and organize" },
      { id: "build", label: "Build and tinker" },
      { id: "create", label: "Perform and create" },
      { id: "sport", label: "Play a sport" },
    ],
  },
];

/* ───────────────────────────── Clubs ───────────────────────────── */

export type Commitment = "Light" | "Moderate" | "Intensive";
export const COMMITMENT_HINT: Record<Commitment, string> = {
  Light: "About 1–2 hrs/week",
  Moderate: "About 2–5 hrs/week",
  Intensive: "5+ hrs/week in season",
};
export interface Club {
  id: string; name: string; kind: string;
  /** only the curated clubs have these; the rest come straight from the official roster */
  blurb?: string; commitment?: Commitment; grades?: number[]; gain?: string; join?: string;
  pathways: PathwayId[]; tags: string[]; advisor?: string | null;
}
const ALL = [9, 10, 11, 12];

const CURATED: Club[] = [
  { id: "hosa", name: "HOSA — Future Health Professionals", kind: "Career (CTSO)", pathways: ["biomed"], commitment: "Moderate", grades: ALL, tags: ["compete", "serve"],
    blurb: "Health Occupations Students of America: compete in health-science events, earn CPR/First Aid credentials and serve patients' communities.",
    gain: "Competitive events, leadership titles and certifications that strengthen health-science applications.", join: "Ask your Biomedical teacher for the advisor and Club Rush table." },
  { id: "sciolympiad", name: "Science Olympiad", kind: "Academic team", pathways: ["biomed", "engineering", "cs"], commitment: "Moderate", grades: ALL, tags: ["compete", "build"],
    blurb: "Team events in biology, chemistry, physics, earth science and engineering design — pick the events that fit you.",
    gain: "Regional and state tournaments; medals look great beside STEM coursework.", join: "Events are split among partners; sign up early to claim your event." },
  { id: "robotics", name: "Robotics", kind: "Competition", pathways: ["engineering", "cs"], commitment: "Intensive", grades: ALL, tags: ["compete", "build"],
    blurb: "Design, build, program and drive a competition robot; there are roles for mechanics, code, electronics and business.",
    gain: "Hands-on engineering, season-long teamwork and sponsor-facing communication.", join: "Build season is the busiest stretch — ask about rookie roles at Club Rush." },
  { id: "hackathon", name: "Hackathon", kind: "Competition", pathways: ["cs", "engineering"], commitment: "Light", grades: ALL, tags: ["compete", "build", "create"],
    blurb: "Build a working app, site or game in a weekend, solo or in a team — beginners welcome.",
    gain: "A shippable project for your portfolio and a taste of real software teamwork.", join: "Join the club's announcements; also watch for community and student hackathons." },
  { id: "skillsusa", name: "SkillsUSA", kind: "Career (CTSO)", pathways: ["engineering", "culinary", "digital"], commitment: "Moderate", grades: ALL, tags: ["compete", "build"],
    blurb: "Career-and-technical competitions in trades, technology and service skills with industry judges.",
    gain: "Skills-based medals, professional-development credentials and networking.", join: "Typically organized through CTE teachers; ask yours." },
  { id: "deca", name: "DECA", kind: "Career (CTSO)", pathways: ["business"], commitment: "Moderate", grades: ALL, tags: ["compete", "lead"],
    blurb: "Role-play business events, case studies and exams — compete from regional to international.",
    gain: "Public speaking, case analysis and leadership titles recruiters notice.", join: "Meet the advisor through your Business class and register for events by the posted deadline." },
  { id: "mocktrial", name: "Mock Trial", kind: "Academic team", pathways: ["humanities"], commitment: "Moderate", grades: ALL, tags: ["compete", "lead"],
    blurb: "Play attorneys and witnesses in a simulated trial against other schools.",
    gain: "Critical thinking, courtroom procedure and confident speaking.", join: "Tryouts for attorney and witness roles come at the start of the season." },
  { id: "mun", name: "Model United Nations (MUN)", kind: "Academic team", pathways: ["humanities"], commitment: "Light", grades: ALL, tags: ["compete", "lead"],
    blurb: "Represent a country at conferences, researching, negotiating and drafting resolutions.",
    gain: "Research, diplomacy and awards at conferences.", join: "Pick a conference and committee with the advisor; prep meetings are short." },
  { id: "acadeca", name: "Academic Decathlon", kind: "Academic team", pathways: ["humanities", "biomed"], commitment: "Intensive", grades: [10, 11, 12], tags: ["compete"],
    blurb: "Ten-event academic contest — essay, speech, interview and exams — around a yearly theme.",
    gain: "Medals, a strong study routine and breadth across subjects.", join: "Join early in the school year; team places can be limited by division." },
  { id: "keyclub", name: "Key Club", kind: "Service", pathways: ["biomed", "business", "humanities"], commitment: "Light", grades: ALL, tags: ["serve", "lead"],
    blurb: "Student-led service organization for volunteering and community projects.",
    gain: "Verified service hours and officer positions.", join: "Come to a meeting, sign up for a project, then run for an officer role next year." },
  { id: "redcross", name: "Red Cross Club", kind: "Service", pathways: ["biomed"], commitment: "Light", grades: ALL, tags: ["serve"],
    blurb: "Blood drives, disaster-preparedness education and first-aid awareness.",
    gain: "Service hours with a public-health focus.", join: "Join the next meeting; blood drives need student volunteers and promoters." },
  { id: "acs", name: "American Cancer Society Club", kind: "Service", pathways: ["biomed"], commitment: "Light", grades: ALL, tags: ["serve", "lead"],
    blurb: "Fundraising and awareness events such as Relay For Life-style drives.",
    gain: "Event-planning experience and service hours.", join: "Attend a meeting; officers coordinate with the national organization." },
  { id: "nhs", name: "National Honor Society (NHS)", kind: "Honor society", pathways: ["humanities", "business", "biomed", "cs", "engineering"], commitment: "Moderate", grades: [11, 12], tags: ["serve", "lead"],
    blurb: "Recognizes scholarship, service, leadership and character.",
    gain: "Service-hour record and a recognized honor.", join: "Application opens to upperclassmen who meet the GPA standard; check dates with the advisor." },
  { id: "csf", name: "California Scholarship Federation (CSF)", kind: "Honor society", pathways: ["humanities", "biomed", "cs", "engineering", "business"], commitment: "Light", grades: ALL, tags: ["lead"],
    blurb: "Recognizes academic achievement semester by semester; seals can appear on your diploma.",
    gain: "State-level scholastic recognition.", join: "Eligibility is based on grades each semester — ask the CSF advisor for the grade-point rules." },
  { id: "cultural", name: "Cultural & Heritage Clubs", kind: "Cultural", pathways: ["humanities", "performing", "culinary"], commitment: "Light", grades: ALL, tags: ["create", "lead", "serve"],
    blurb: "Student-led clubs that celebrate heritage through food, dance, music and events.",
    gain: "Community, performance chances and event-planning leadership.", join: "See the current list at Club Rush — or start one using the Club Guide tab." },
  { id: "asb", name: "ASB Leadership", kind: "Leadership", pathways: ["humanities", "business", "performing", "digital"], commitment: "Intensive", grades: [10, 11, 12], tags: ["lead", "create"],
    blurb: "Plan spirit weeks, dances and Club Rush; officers represent the student body.",
    gain: "Event management, budgeting and public speaking.", join: "Leadership is both a class and an application — ask the Leadership advisor about timelines." },
];

/** Official roster, enriched with our written guidance where we have it. ASB Leadership is a class, not a club, so it stays curated-only. */
export const CLUBS: Club[] = [
  ...OFFICIAL_CLUBS.map((o): Club => {
    const c = CURATED.find((x) => x.id === o.id);
    return { ...(c ?? {}), ...o, advisor: o.advisor, blurb: c?.blurb, gain: c?.gain, join: c?.join ?? "Ask the advisor, or visit the club's table at Club Rush / Club Fair." };
  }),
  ...CURATED.filter((c) => c.id === "asb"),
];

export const COMMUNITY: { title: string; pathways: PathwayId[]; desc: string }[] = [
  { title: "Teen volunteer programs at local hospitals & clinics", pathways: ["biomed"], desc: "Many hospitals take volunteers from age 14–16. Apply in spring for summer; ask your HOSA advisor for contacts." },
  { title: "American Cancer Society — Relay For Life & youth volunteering", pathways: ["biomed"], desc: "Join a local team or help plan an event; counts as service and fundraising experience." },
  { title: "Red Cross youth volunteering & blood drives", pathways: ["biomed"], desc: "Help host a campus or community blood drive and earn a first-aid certificate." },
  { title: "Student & high-school hackathons", pathways: ["cs", "engineering"], desc: "Weekend build events run online and in the Bay Area/Central Valley; free to join." },
  { title: "FIRST-style and maker competitions", pathways: ["engineering", "cs"], desc: "Look for regional qualifiers and sponsor mentors through the Robotics team." },
  { title: "Junior Achievement & local business mentoring", pathways: ["business"], desc: "Shadow a local business owner or join a student pitch event." },
  { title: "Community kitchens, farmers markets & food-service jobs", pathways: ["culinary"], desc: "Build food-handler hours and a reference in the local hospitality scene." },
  { title: "Community theater, youth orchestra & film festivals", pathways: ["performing", "digital"], desc: "Audition for local productions or submit a short film to a youth festival." },
  { title: "Legal-aid youth programs & city council meetings", pathways: ["humanities"], desc: "Attend a council meeting, volunteer for a campaign or join a youth-court program if available." },
];

/* ───────────────────────────── Athletics ───────────────────────────── */

export type Season = "Fall" | "Winter" | "Spring";
export interface SportTeam {
  sport: string; gender: "Boys" | "Girls" | "Everyone"; season: Season; /** every season the sport runs (some teams run in different seasons) */ seasons: Season[];
  levels: ("Varsity" | "JV" | "Frosh")[]; selection: "Tryouts" | "Open roster"; tip: string;
}
const V3: SportTeam["levels"] = ["Varsity", "JV", "Frosh"];
const V2: SportTeam["levels"] = ["Varsity", "JV"];
const t = (sport: string, gender: SportTeam["gender"], season: Season, levels: SportTeam["levels"], selection: SportTeam["selection"], tip: string): SportTeam =>
  ({ sport, gender, season, seasons: [season], levels, selection, tip });

const RAW_SPORTS: SportTeam[] = [
  // Fall
  t("Football", "Boys", "Fall", V3, "Tryouts", "Summer conditioning and the first week of practice decide positions — show up fit, learn the playbook fast."),
  t("Flag Football", "Girls", "Fall", V2, "Tryouts", "Work on route running, catching and flag-pulling footwork; speed and awareness matter more than size."),
  t("Cross Country", "Boys", "Fall", V2, "Open roster", "Build a base over summer: three or four easy runs a week, one longer run on weekends."),
  t("Cross Country", "Girls", "Fall", V2, "Open roster", "Build a base over summer: three or four easy runs a week, one longer run on weekends."),
  t("Volleyball", "Girls", "Fall", V3, "Tryouts", "Practice serving, passing and approach footwork; club or open-gym experience helps."),
  t("Tennis", "Girls", "Fall", V2, "Tryouts", "Challenge matches set the ladder; rally consistency and serve reliability win spots."),
  t("Golf", "Girls", "Fall", V2, "Tryouts", "Bring a qualifying scorecard if asked; short game and course management help most."),
  t("Water Polo", "Boys", "Fall", V3, "Tryouts", "Strong swimming endurance and eggbeater kick are the fastest route onto the roster."),
  t("Cheer", "Girls", "Fall", V2, "Tryouts", "Tumbling, jumps, stunting and sideline energy; clinics before tryouts are a big advantage."),
  t("Cheer", "Boys", "Fall", V2, "Tryouts", "Tumbling, jumps, stunting and sideline energy; clinics before tryouts are a big advantage."),
  // Winter
  t("Basketball", "Boys", "Winter", V3, "Tryouts", "Ball handling, finishing and defense in pickup; be ready for conditioning drills."),
  t("Basketball", "Girls", "Winter", V3, "Tryouts", "Ball handling, finishing and defense in open gym; be ready for conditioning drills."),
  t("Soccer", "Boys", "Winter", V3, "Tryouts", "First touch, passing under pressure and a fitness test; play small-sided games to prep."),
  t("Soccer", "Girls", "Winter", V3, "Tryouts", "First touch, passing under pressure and a fitness test; play small-sided games to prep."),
  t("Wrestling", "Boys", "Winter", V3, "Open roster", "Fundamentals and weight management are covered by coaches; start conditioning early."),
  t("Wrestling", "Girls", "Winter", V2, "Open roster", "Newcomers are welcome; the program builds skills from the ground up."),
  // Spring
  t("Baseball", "Boys", "Spring", V3, "Tryouts", "Throwing, fielding and live at-bats; arm care and a catch routine from winter help."),
  t("Softball", "Girls", "Spring", V3, "Tryouts", "Throwing, fielding and live at-bats; arm care and a catch routine from winter help."),
  t("Track & Field", "Boys", "Spring", V3, "Open roster", "Try a sprint, distance and field event; coaches will place you where you score."),
  t("Track & Field", "Girls", "Spring", V3, "Open roster", "Try a sprint, distance and field event; coaches will place you where you score."),
  t("Swimming", "Boys", "Spring", V2, "Open roster", "Know your strokes and a few best times; fundamentals are coached."),
  t("Swimming", "Girls", "Spring", V2, "Open roster", "Know your strokes and a few best times; fundamentals are coached."),
  t("Tennis", "Boys", "Spring", V2, "Tryouts", "Challenge matches set the ladder; rally consistency and serve reliability win spots."),
  t("Golf", "Boys", "Spring", V2, "Tryouts", "Bring a qualifying scorecard if asked; short game and course management help most."),
  t("Volleyball", "Boys", "Spring", V3, "Tryouts", "Practice serving, passing and approach footwork; club or open-gym experience helps."),
  t("Water Polo", "Girls", "Spring", V3, "Tryouts", "Strong swimming endurance and eggbeater kick are the fastest route onto the roster."),
];

/** One entry per sport. Only Football (boys) and Flag Football (girls) are listed by gender; everything else is open to everyone. */
export const SPORTS: SportTeam[] = Array.from(new Set(RAW_SPORTS.map((x) => x.sport))).map((sport) => {
  const group = RAW_SPORTS.filter((x) => x.sport === sport);
  const first = group[0];
  const seasons = Array.from(new Set(group.map((x) => x.season)));
  const levels = (["Varsity", "JV", "Frosh"] as const).filter((l) => group.some((x) => x.levels.includes(l)));
  return {
    ...first, seasons, levels: [...levels],
    gender: sport === "Football" ? "Boys" : sport === "Flag Football" ? "Girls" : "Everyone",
    selection: group.some((x) => x.selection === "Tryouts") ? "Tryouts" : "Open roster",
  };
});

export const ATHLETICS_NOTE =
  "Seasons follow typical CIF Sac-Joaquin Section placement, and levels depend on turnout each year. A few sports (like tennis, golf, volleyball and water polo) can run in different seasons for different teams. Confirm the current schedule with the MHHS Athletics office. To compete you'll generally need a current sports physical, ASB card, emergency forms and to meet CIF/district grade and attendance standards.";

/* ───────────────────────────── Club-founding guide ───────────────────────────── */

/** Based on the MHHS Club Handbook. Deadlines and forms change each year, so always confirm with Leadership / the ASB office. */
export const CLUB_STEPS: { title: string; body: string; checklist: string[] }[] = [
  { title: "Check the calendar and the existing list", body: "New clubs are only accepted at the start of the school year, before a posted deadline. Check the official club list first: a new club works best when it fills a real gap.",
    checklist: ["Ask Leadership for this year's new-club deadline", "List the existing clubs closest to your idea", "Write one sentence on how yours is different", "Name classmates who would actually show up"] },
  { title: "Recruit a certificated staff advisor", body: "Every club needs a certificated MHHS staff advisor. Pitch the purpose, a meeting schedule and the time you expect them to be present.",
    checklist: ["Ask a teacher connected to your topic", "Bring a one-page pitch", "Agree on a meeting room, day and time"] },
  { title: "Line up at least 4 officers", body: "The handbook asks for at least four officers, and officers must keep a 2.0 GPA. Clubs must be open to all students.",
    checklist: ["Name 4+ officers (e.g. President, Vice President, Secretary, Treasurer)", "Confirm each keeps a 2.0 GPA", "Agree that membership is open to every MHHS student"] },
  { title: "Write the application packet", body: "The packet is a constitution (Articles I–VIII), a budget, a club synopsis and a proposal: why the school needs the club, how it differs from existing ones, and your plan.",
    checklist: ["Constitution (use the template below)", "Budget and how you will raise money", "Club synopsis", "Proposal: why MHHS needs it, how it is different, your plan", "Advisor signature"] },
  { title: "Submit to Leadership and get approved", body: "Turn the packet in by the deadline. Once approved, ask the ASB bookkeeper how your club account works.",
    checklist: ["Get the current forms from Leadership", "Submit before the deadline", "Ask what else is needed for approval", "Meet the ASB bookkeeper about your club account"] },
  { title: "Recruit at Club Rush / Club Fair", body: "A table, a bold sign, a sign-up QR code and a one-sentence reason to join. Clubs also renew every year before Club Fair.",
    checklist: ["Poster and sign-up sheet", "A 10-second pitch", "First meeting within two weeks"] },
  { title: "Run it by the rules", body: "Meet at least monthly and turn in meeting minutes every month. Plan ahead for money and events: fundraisers need about 4 weeks of notice, purchase orders about 2 weeks, and facility requests about 30 days.",
    checklist: ["Meet at least monthly and submit minutes monthly", "Request fundraisers ~4 weeks ahead, purchase orders ~2 weeks, facilities ~30 days", "No raffles or games of chance (illegal); check food-sale limits first", "Send mass emails through your advisor; social media only with advisor monitoring", "Renew before next year's Club Fair and train your successor"] },
];

/** MHHS service-hours guidelines used by many clubs (confirm current rules with the school). */
export const SERVICE_HOURS_NOTES: string[] = [
  "Service must be for a non-profit or community cause, not for a job or a family business.",
  "A school team or club can count at most about 5 hours of service-learning.",
  "You cannot create your own non-profit to earn hours.",
  "Hours start counting after the first day of freshman year. Keep dates, a description and your supervisor's contact, and get your advisor's sign-off.",
];

export const CONSTITUTION_TEMPLATE = `[CLUB NAME] — CONSTITUTION  (Articles I–VIII; match the current MHHS form)
Article I   – Name: 
Article II  – Purpose: why this club exists and how it is different from existing clubs
Article III – Advisor: [certificated MHHS staff member]
Article IV  – Membership: open to all MHHS students
Article V   – Officers: at least four (e.g. President, Vice President, Secretary, Treasurer); each keeps a 2.0 GPA; election method:
Article VI  – Meetings: at least monthly at [day / time / room]; minutes submitted every month
Article VII – Money: all funds go through ASB; fundraisers requested ~4 weeks ahead; no raffles or games of chance
Article VIII – Amendments and renewal: amend by two-thirds vote; renew every year before Club Fair`;

export interface Playbook {
  certs: string[]; community: string[]; competitions: string[]; college: string[];
  byGrade: Record<Grade, string>;
}
export const PLAYBOOKS: Record<PathwayId, Playbook> = {
  biomed: {
    certs: ["CPR / First Aid / AED (American Heart Association or Red Cross)", "Basic Life Support as a 16-year-old, where offered"],
    community: ["Teen volunteer at a hospital or clinic", "Red Cross blood drive", "American Cancer Society events"],
    competitions: ["HOSA events", "Science Olympiad"],
    college: ["Ask about articulated credit in Biomedical courses", "Early College / Mustang Online science electives"],
    byGrade: { 9: "Join HOSA, learn CPR, ace Biology and the intro course.", 10: "Volunteer 20+ hours and compete in a HOSA event.", 11: "Shadow a professional; apply for summer health programs.", 12: "Capstone project; apply for scholarships and dual-credit." },
  },
  cs: {
    certs: ["AP exams (CSP, CSA)", "Industry certifications your teacher recommends (e.g., Python or Java)"],
    community: ["Teach coding at a library or middle school", "Build a tool for a local nonprofit"],
    competitions: ["Hackathons", "Science Olympiad (Computer Science events)", "Robotics (programming role)"],
    college: ["Dual-enrollment programming courses", "Articulated credit if your course is approved"],
    byGrade: { 9: "Finish a GitHub portfolio piece and join a hackathon.", 10: "Take AP CSP or Game Design; compete in a hackathon.", 11: "AP CS A; build a project people actually use.", 12: "Capstone with a real client; apply to summer research programs." },
  },
  engineering: {
    certs: ["CAD certification your teacher offers (e.g., SolidWorks or Autodesk)", "Shop-safety certifications"],
    community: ["Maker space, Habitat-style builds, robotics outreach"],
    competitions: ["Robotics", "SkillsUSA", "Science Olympiad Engineering events"],
    college: ["Check articulation for engineering courses", "Mustang Online / Early College math and physics"],
    byGrade: { 9: "Join Robotics and learn CAD basics.", 10: "Take a team role and earn a CAD cert.", 11: "Lead a subteam; plan a summer engineering program.", 12: "Capstone prototype; scholarships for engineering majors." },
  },
  business: {
    certs: ["Microsoft Office Specialist", "QuickBooks or financial-literacy certifications offered by your teacher"],
    community: ["Shadow a local owner", "Junior Achievement-style programs", "Run a school store (SBE)"],
    competitions: ["DECA events", "Case competitions"],
    college: ["Articulated credit in business courses", "Mustang Online / Early College business electives"],
    byGrade: { 9: "Join DECA and learn the exam format.", 10: "Compete at regionals and launch a School-Based Enterprise.", 11: "Run for DECA officer; interview a local entrepreneur.", 12: "Capstone portfolio; scholarship applications." },
  },
  culinary: {
    certs: ["ServSafe Food Handler (and Manager when eligible)", "California food-handler card"],
    community: ["Community kitchens and catering teams", "Restaurant entry-level job"],
    competitions: ["SkillsUSA culinary events", "Local cooking contests"],
    college: ["Articulated credit with local community-college culinary programs"],
    byGrade: { 9: "Earn a food-handler card; cook at home weekly.", 10: "Volunteer at school events; compete in SkillsUSA.", 11: "Work in food service and document the experience.", 12: "Lead catered events; apply to culinary programs." },
  },
  digital: {
    certs: ["Adobe Certified Professional (Photoshop, Premiere)", "Final Cut / DaVinci Resolve certifications"],
    community: ["Record school events and sports", "Submit films to youth festivals"],
    competitions: ["SkillsUSA media events", "Student film festivals"],
    college: ["Articulated credit in digital media courses", "Early College media electives"],
    byGrade: { 9: "Build a free online portfolio.", 10: "Produce a short film.", 11: "Freelance for school clubs; enter a festival.", 12: "Capstone reel; portfolio-based scholarships." },
  },
  performing: {
    certs: ["Music theory or performance exams where offered"],
    community: ["Community theater, youth orchestra, church or city choirs"],
    competitions: ["All-county / regional honor groups", "Festival adjudications"],
    college: ["Audition prep and a portfolio recording", "Dual-enrollment music or theater courses"],
    byGrade: { 9: "Join the ensemble or cast; practice daily.", 10: "Audition for honor groups.", 11: "Take a leadership role; prepare a repertoire.", 12: "Capstone performance; college auditions." },
  },
  humanities: {
    certs: ["AP exams in history, English and government"],
    community: ["Council meetings, campaign volunteering, youth court"],
    competitions: ["Mock Trial", "Model UN", "Academic Decathlon", "Speech & Debate"],
    college: ["Dual-enrollment political science or composition courses", "Mustang Online / Early College electives"],
    byGrade: { 9: "Join Debate or MUN and read widely.", 10: "Compete in Mock Trial or Decathlon.", 11: "Intern or volunteer; build a writing sample.", 12: "Write a senior capstone; scholarships and applications." },
  },
};

/* ───────────────────────────── Colour coding ───────────────────────────── */

export type CatKey = "english" | "math" | "science" | "history" | "language" | "pathway" | "arts" | "wellness" | "elective";
export const CATS: Record<CatKey, { label: string; color: string; soft: string }> = {
  english: { label: "English", color: "#2F5FA8", soft: "#E8EEF8" },
  math: { label: "Math", color: "#C2562B", soft: "#FBEBE3" },
  science: { label: "Science", color: "#2E8B57", soft: "#E6F3EC" },
  history: { label: "History", color: "#7B4FA0", soft: "#F0E9F6" },
  language: { label: "World Language", color: "#C23B6B", soft: "#FAE7EE" },
  pathway: { label: "Pathway", color: "#C59B27", soft: "#F8F0D8" },
  arts: { label: "Arts", color: "#138A8E", soft: "#E1F2F2" },
  wellness: { label: "PE & Health", color: "#5F6B7A", soft: "#ECEEF1" },
  elective: { label: "Elective", color: "#8B6F47", soft: "#F3EDE4" },
};
export const CAT_ORDER: CatKey[] = ["english", "math", "science", "history", "language", "pathway", "arts", "wellness", "elective"];
export function catOf(isPathwaySlot: boolean, dept: Dept): CatKey {
  if (isPathwaySlot) return "pathway";
  if (dept === "pe" || dept === "health") return "wellness";
  if (dept === "vapa") return "arts";
  return dept as CatKey;
}
