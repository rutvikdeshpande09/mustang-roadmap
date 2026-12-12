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
  weightedNote:
    "MHHS recommends no more than 2 Honors/AP courses per year. An A in Honors/AP earns 5.0 instead of 4.0.",
};

export const GRAD_REQS: {
  id: string; label: string; grad: string; ag: string; credits: number;
}[] = [
  { id: "english", label: "English", grad: "4 years", ag: "4 years", credits: 40 },
  { id: "math", label: "Math", grad: "2 years through Math 1B+", ag: "3 years through Math 3 (4 recommended)", credits: 20 },
  { id: "science", label: "Science", grad: "3 years, Life & Physical", ag: "2 years of lab science (3 recommended)", credits: 30 },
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

/* ───────────────────────────── Courses ───────────────────────────── */

const DEFAULT_AG: Partial<Record<Dept, AGArea>> = {
  english: "b", math: "c", science: "d", history: "a", language: "e", vapa: "f", elective: "g",
};

interface Opts {
  w?: Weight; cr?: Course["credits"]; ag?: Course["ag"]; pre?: string[]; preText?: string;
  up?: string; pathway?: PathwayId; tier?: Tier; lvl?: number; verified?: boolean; note?: string;
  noAG?: boolean;
}
const mk = (id: string, name: string, dept: Dept, grades: number[], desc: string, o: Opts = {}): Course => ({
  id, name, dept, grades, desc,
  weight: o.w ?? "regular",
  credits: o.cr ?? { [dept]: 10 },
  ag: o.noAG ? {} : o.ag ?? (DEFAULT_AG[dept] ? { [DEFAULT_AG[dept]!]: 10 } : {}),
  prereq: o.pre, prereqText: o.preText, upgrade: o.up, pathway: o.pathway, tier: o.tier,
  mathLevel: o.lvl, verified: o.verified ?? true, note: o.note,
});

const core: Course[] = [
  // English
  mk("eng9", "English 9", "english", [9], "Foundations of literary analysis and argument writing.", { up: "eng9h" }),
  mk("eng9h", "English 9 Honors", "english", [9], "Faster pace, deeper texts, more independent writing.", { w: "honors" }),
  mk("eng10", "English 10", "english", [10], "World literature, research and rhetoric.", { up: "eng10h", pre: ["eng9", "eng9h"], preText: "English 9" }),
  mk("eng10h", "English 10 Honors", "english", [10], "Advanced world literature and composition.", { w: "honors", pre: ["eng9", "eng9h"], preText: "English 9" }),
  mk("eng11", "English 11", "english", [11], "American literature and expository writing.", { up: "aplang", pre: ["eng10", "eng10h"], preText: "English 10" }),
  mk("aplang", "AP English Language & Composition", "english", [11], "College-level rhetoric and argument. AP exam in May.", { w: "ap", pre: ["eng10", "eng10h"], preText: "English 10 (Honors recommended)" }),
  mk("eng12", "English 12", "english", [12], "Senior composition, literature and college/career writing.", { up: "aplit", pre: ["eng11", "aplang"], preText: "English 11" }),
  mk("aplit", "AP English Literature & Composition", "english", [12], "College-level literary analysis. AP exam in May.", { w: "ap", pre: ["eng11", "aplang"], preText: "English 11" }),

  // Math (integrated sequence)
  mk("math1", "Integrated Math 1", "math", [9, 10], "Linear and exponential functions, geometry foundations (Math 1A/1B).", { lvl: 1 }),
  mk("math2", "Integrated Math 2", "math", [9, 10, 11], "Quadratics, geometry and probability.", { lvl: 2, up: "math2h", pre: ["math1"], preText: "Integrated Math 1 (or 8th-grade placement)" }),
  mk("math2h", "Integrated Math 2 Honors", "math", [9, 10, 11], "Accelerated Math 2 with proofs and modeling.", { lvl: 2, w: "honors", pre: ["math1"], preText: "Integrated Math 1 (or 8th-grade placement)" }),
  mk("math3", "Integrated Math 3", "math", [9, 10, 11, 12], "Polynomial, rational and trigonometric functions. Satisfies A–G math (c).", { lvl: 3, up: "math3h", pre: ["math2", "math2h"], preText: "Integrated Math 2" }),
  mk("math3h", "Integrated Math 3 Honors", "math", [9, 10, 11, 12], "Accelerated Math 3 that leads into Pre-Calculus.", { lvl: 3, w: "honors", pre: ["math2", "math2h"], preText: "Integrated Math 2" }),
  mk("precalc", "Pre-Calculus", "math", [10, 11, 12], "Functions, trigonometry, series — the 4th year of math UC recommends.", { lvl: 4, up: "precalch", pre: ["math3", "math3h"], preText: "Integrated Math 3" }),
  mk("precalch", "Pre-Calculus Honors", "math", [10, 11, 12], "Accelerated Pre-Calculus feeding AP Calculus.", { lvl: 4, w: "honors", pre: ["math3", "math3h"], preText: "Integrated Math 3" }),
  mk("stats", "Statistics", "math", [11, 12], "Data, probability and inference. A strong 4th math for most majors.", { lvl: 4, up: "apstats", pre: ["math3", "math3h"], preText: "Integrated Math 3" }),
  mk("apstats", "AP Statistics", "math", [11, 12], "College-level statistics. AP exam in May.", { lvl: 4, w: "ap", pre: ["math3", "math3h"], preText: "Integrated Math 3" }),
  mk("apcalcab", "AP Calculus AB", "math", [11, 12], "Limits, derivatives, integrals. AP exam in May.", { lvl: 5, w: "ap", pre: ["precalc", "precalch"], preText: "Pre-Calculus" }),

  // Science
  mk("bio", "Biology", "science", [9, 10], "Cells, genetics, evolution and ecology with lab work.", { up: "bioh" }),
  mk("bioh", "Biology Honors", "science", [9, 10], "Deeper molecular biology and lab design.", { w: "honors" }),
  mk("chem", "Chemistry", "science", [10, 11], "Matter, reactions and the periodic table with labs.", { up: "chemh", pre: ["bio", "bioh"], preText: "Biology (Math 1 recommended)" }),
  mk("chemh", "Chemistry Honors", "science", [10, 11], "Quantitative chemistry and lab investigation.", { w: "honors", pre: ["bio", "bioh"], preText: "Biology" }),
  mk("physics", "Physics", "science", [11, 12], "Motion, energy, waves and circuits.", { up: "apphys1", pre: ["chem", "chemh"], preText: "Chemistry and Math 2", verified: false }),
  mk("apphys1", "AP Physics 1", "science", [11, 12], "Algebra-based college physics. AP exam in May.", { w: "ap", pre: ["chem", "chemh"], preText: "Chemistry and Math 2", verified: false }),
  mk("anatomy", "Anatomy & Physiology", "science", [11, 12], "Human body systems — a natural fit for the Biomedical pathway.", { pre: ["bio", "bioh"], preText: "Biology", verified: false }),
  mk("envsci", "Environmental Science", "science", [11, 12], "Ecosystems, resources and sustainability.", { up: "apes", pre: ["bio", "bioh"], preText: "Biology", verified: false }),
  mk("apes", "AP Environmental Science", "science", [11, 12], "College-level environmental science. AP exam in May.", { w: "ap", pre: ["bio", "bioh"], preText: "Biology and Chemistry", verified: false }),

  // History / Social Science (3.5 years = 5 + 10 + 10 + 10)
  mk("ethhealth", "Ethnic Studies + Health", "history", [9], "One semester each. Ethnic Studies counts as 0.5 year of history; Health counts toward the 1.5-year health requirement.", {
    cr: { history: 5, health: 5 }, ag: { a: 5 }, verified: false,
    note: "Confirm the 9th-grade history/health structure with your counselor.",
  }),
  mk("wh", "World History", "history", [10], "Global history from early modern period to today.", { up: "apwh" }),
  mk("apwh", "AP World History: Modern", "history", [10], "College-level world history. AP exam in May.", { w: "ap" }),
  mk("ush", "U.S. History", "history", [11], "From Reconstruction to the present.", { up: "apush" }),
  mk("apush", "AP U.S. History", "history", [11], "College-level U.S. history. AP exam in May.", { w: "ap" }),
  mk("govecon", "Government & Economics", "history", [12], "One semester of civics, one of economics.", { up: "apgov" }),
  mk("apgov", "AP U.S. Government & Politics", "history", [12], "College-level government. AP exam in May.", {
    w: "ap", note: "Confirm with your counselor how the Economics semester is satisfied.", verified: false,
  }),

  // PE & Health
  mk("pe1", "Physical Education 1", "pe", [9], "Fitness, team sports and lifelong wellness.", { noAG: true }),
  mk("pe2", "Physical Education 2", "pe", [10, 11, 12], "Continued fitness and sport skills.", { pre: ["pe1"], preText: "PE 1", noAG: true }),
  mk("adulting", "Adulting 101", "health", [11, 12], "Money, health, relationships and independent-living skills.", { noAG: true }),

  // Visual art & open electives
  mk("art1", "Studio Art 1", "vapa", [9, 10, 11, 12], "Drawing, painting and design fundamentals.", { verified: false }),
  mk("psych", "Psychology", "elective", [10, 11, 12], "Introduction to human behavior and research.", { verified: false }),
  mk("leadership", "ASB Leadership", "elective", [10, 11, 12], "Plan school events and run Club Rush with the ASB team.", { verified: false }),
  mk("yearbook", "Yearbook / Journalism", "elective", [9, 10, 11, 12], "Photography, layout and reporting for the school publication.", { verified: false }),
  mk("speech", "Speech & Debate", "elective", [9, 10, 11, 12], "Public speaking and competitive debate — a natural feeder for Mock Trial and MUN.", { verified: false }),
  mk("online", "Mustang Online / Early College elective", "elective", [10, 11, 12], "Self-paced or dual-enrollment college-credit options. Ask your counselor which are open to you.", { verified: false }),
];

/* World languages — generated per language */
const LANGS: Record<string, string> = { spanish: "Spanish", french: "French", xlang: "Other World Language" };
const XNOTE = "Ask your counselor whether MHHS offers this language. Options may include Mustang Online, community college, or a language proficiency assessment — confirm what UC/CSU will accept.";
const langCourses: Course[] = Object.entries(LANGS).flatMap(([id, label]) => [
  mk(`${id}1`, `${label} 1`, "language", [9, 10, 11, 12], `Beginning ${label}: speaking, listening, reading and writing.`, { verified: false }),
  mk(`${id}2`, `${label} 2`, "language", [10, 11, 12], `Continuing ${label} with expanded grammar and conversation.`, { pre: [`${id}1`], preText: `${label} 1`, verified: false }),
  mk(`${id}3`, `${label} 3`, "language", [11, 12], `Intermediate ${label}. A 3rd year is recommended for UC.`, { up: `${id}3h`, pre: [`${id}2`], preText: `${label} 2`, verified: false }),
  mk(`${id}3h`, `${label} 3 Honors`, "language", [11, 12], `Accelerated intermediate ${label}.`, { w: "honors", pre: [`${id}2`], preText: `${label} 2`, verified: false }),
  mk(`${id}4`, `AP ${label} Language & Culture`, "language", [12], `College-level ${label}. AP exam in May.`, { w: "ap", pre: [`${id}3`, `${id}3h`], preText: `${label} 3`, verified: false }),
]).filter((c) => c.id !== "xlang4")
  .map((c) => (c.id.startsWith("xlang") ? { ...c, note: XNOTE } : c));

/* Performing arts — five disciplines × four levels */
export const PERFORMING_VARIANTS: Record<string, string> = {
  band: "Band", choir: "Choir", orch: "Orchestra", theater: "Theater / Drama", dance: "Dance",
};
const TIER_BY_LEVEL: Tier[] = ["Introductory", "Concentrator", "Concentrator", "Capstone"];
const performing: Course[] = Object.entries(PERFORMING_VARIANTS).flatMap(([id, label]) =>
  [1, 2, 3, 4].map((lvl) =>
    mk(`${id}${lvl}`, `${label} ${lvl}`, "vapa", [9, 10, 11, 12],
      lvl === 1 ? `Entry level ${label.toLowerCase()} — no experience required in most cases.` : `${label} level ${lvl}: more advanced repertoire, performances and leadership.`,
      { pathway: "performing", tier: TIER_BY_LEVEL[lvl - 1], pre: lvl > 1 ? [`${id}${lvl - 1}`] : undefined, preText: lvl > 1 ? `${label} ${lvl - 1}` : undefined, verified: false })
  )
);

/* CTE pathway courses */
const cte: Course[] = [
  // Biomedical Science (PLTW-style) — titles per brief
  mk("pbs", "Principles of Biomedical Science Honors", "elective", [9], "Investigate a medical mystery through hands-on lab and case work.", { w: "honors", pathway: "biomed", tier: "Introductory", note: "May also count toward area d with UC approval — ask your counselor." }),
  mk("hbs", "Human Body Systems Honors", "elective", [10], "Explore body systems and how they work together.", { w: "honors", pathway: "biomed", tier: "Concentrator", pre: ["pbs"], preText: "Principles of Biomedical Science (C or better)" }),
  mk("medint", "Medical Interventions Honors", "elective", [11], "Follow a patient through diagnosis, treatment and recovery.", { w: "honors", pathway: "biomed", tier: "Concentrator", pre: ["hbs"], preText: "Human Body Systems (C or better)" }),
  mk("bioinnov", "Biomedical Innovation", "elective", [12], "Capstone: design a solution to a real health challenge.", { pathway: "biomed", tier: "Capstone", pre: ["medint"], preText: "Medical Interventions (C or better)" }),

  // Computer Science
  mk("cse", "Computer Science Essentials", "elective", [9], "Programming, computing systems and the impact of tech.", { pathway: "cs", tier: "Introductory" }),
  mk("gamedes", "Game Design", "elective", [10], "Design and build playable games.", { pathway: "cs", tier: "Concentrator", pre: ["cse"], preText: "Computer Science Essentials", verified: true }),
  mk("apcsp", "AP Computer Science Principles", "elective", [10], "Breadth course: algorithms, data, the internet. AP exam in May.", { w: "ap", pathway: "cs", tier: "Concentrator", pre: ["cse"], preText: "Computer Science Essentials" }),
  mk("apcsa", "AP Computer Science A", "elective", [11], "Java programming and data structures. AP exam in May.", { w: "ap", pathway: "cs", tier: "Concentrator", pre: ["apcsp", "gamedes"], preText: "AP CS Principles or Game Design" }),
  mk("appliedcs", "Applied Computer Science", "elective", [12], "Capstone: build a project with a real client or team.", { pathway: "cs", tier: "Capstone", pre: ["apcsa"], preText: "AP Computer Science A" }),

  // Engineering
  mk("ied", "Introduction to Engineering Design Honors", "elective", [9], "CAD modeling and the engineering design process.", { w: "honors", pathway: "engineering", tier: "Introductory" }),
  mk("poe", "Principles of Engineering Honors", "elective", [10], "Mechanisms, energy, materials and control systems.", { w: "honors", pathway: "engineering", tier: "Concentrator", pre: ["ied"], preText: "Intro to Engineering Design" }),
  mk("cim", "Computer Integrated Manufacturing Honors", "elective", [11], "Robotics, CNC and automated manufacturing.", { w: "honors", pathway: "engineering", tier: "Concentrator", pre: ["poe"], preText: "Principles of Engineering" }),
  mk("edd", "Engineering Design & Development Honors", "elective", [12], "Capstone: research, design and test a solution with an advisor.", { w: "honors", pathway: "engineering", tier: "Capstone", pre: ["cim"], preText: "Computer Integrated Manufacturing" }),

  // Business
  mk("introbiz", "Intro to Business", "elective", [9], "Entrepreneurship, marketing and personal finance basics.", { pathway: "business", tier: "Introductory" }),
  mk("sbe", "School-Based Enterprise", "elective", [10], "Run a real student-operated business.", { pathway: "business", tier: "Concentrator", pre: ["introbiz"], preText: "Intro to Business" }),
  mk("intlbiz", "International Business Honors", "elective", [10], "Global trade, culture and strategy.", { w: "honors", pathway: "business", tier: "Concentrator", pre: ["introbiz"], preText: "Intro to Business" }),
  mk("tbc1", "Tech Business Communications 1", "elective", [11], "Professional writing, presentations and business technology.", { pathway: "business", tier: "Concentrator", pre: ["sbe", "intlbiz"], preText: "School-Based Enterprise or International Business" }),
  mk("tbc2", "Tech Business Communications 2", "elective", [12], "Capstone: portfolio, certifications and a client project.", { pathway: "business", tier: "Capstone", pre: ["tbc1"], preText: "Tech Business Communications 1" }),

  // Culinary Arts — titles representative
  mk("cul1", "Culinary Arts — Introductory", "elective", [9], "Kitchen safety, knife skills and foundational cooking methods.", { pathway: "culinary", tier: "Introductory", verified: false }),
  mk("cul2", "Culinary Arts — Concentrator", "elective", [10], "Food production, nutrition and teamwork in a working kitchen.", { pathway: "culinary", tier: "Concentrator", pre: ["cul1"], preText: "Culinary Intro", verified: false }),
  mk("cul3", "Advanced Culinary Arts", "elective", [11], "Baking, menu planning and service.", { pathway: "culinary", tier: "Concentrator", pre: ["cul2"], preText: "Culinary Concentrator", verified: false }),
  mk("culcap", "Culinary Arts Capstone", "elective", [12], "Run catered events and a student-led kitchen operation.", { pathway: "culinary", tier: "Capstone", pre: ["cul3"], preText: "Advanced Culinary Arts", verified: false }),

  // Digital Arts & Video Production — titles representative
  mk("dig1", "Digital Art & Design — Introductory", "vapa", [9], "Layout, color, typography and digital illustration.", { pathway: "digital", tier: "Introductory", verified: false }),
  mk("dig2", "Video Production — Concentrator", "vapa", [10], "Camera, lighting, sound and editing workflow.", { pathway: "digital", tier: "Concentrator", pre: ["dig1"], preText: "Digital Art & Design", verified: false }),
  mk("dig3", "Advanced Digital Media", "vapa", [11], "Storytelling across film, motion graphics and broadcast.", { pathway: "digital", tier: "Concentrator", pre: ["dig2"], preText: "Video Production", verified: false }),
  mk("digcap", "Digital Media / Video Capstone", "vapa", [12], "Produce a portfolio-grade short film or media campaign.", { pathway: "digital", tier: "Capstone", pre: ["dig3"], preText: "Advanced Digital Media", verified: false }),

  // Humanities & Law (academic enrichment, not a CTE pathway)
  mk("hum1", "Speech & Debate", "elective", [9], "Public speaking and competitive debate.", { pathway: "humanities", tier: "Introductory", verified: false }),
  mk("hum2", "Yearbook / Journalism", "elective", [10], "Reporting, design and photography.", { pathway: "humanities", tier: "Concentrator", verified: false }),
  mk("hum3", "AP Psychology", "elective", [11], "College-level study of behavior and research methods.", { w: "ap", pathway: "humanities", tier: "Concentrator", verified: false }),
  mk("hum4", "ASB Leadership", "elective", [12], "Lead school events, service projects and Club Rush.", { pathway: "humanities", tier: "Capstone", verified: false }),
];

export const COURSES: Record<string, Course> = Object.fromEntries(
  [...core, ...langCourses, ...performing, ...cte].map((c) => [c.id, c])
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
    tagline: "Code, games and the AP sequence that colleges recognize.",
    careers: ["Software engineer", "Data scientist", "Game developer", "Cybersecurity analyst"],
    seq: [step(9, "Introductory", "cse"), step(10, "Concentrator", "gamedes", "apcsp"), step(11, "Concentrator", "apcsa"), step(12, "Capstone", "appliedcs")],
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
    seq: [step(9, "Introductory", "introbiz"), step(10, "Concentrator", "sbe", "intlbiz"), step(11, "Concentrator", "tbc1"), step(12, "Capstone", "tbc2")],
  },
  culinary: {
    id: "culinary", name: "Culinary Arts", cte: true, lean: "mixed", vapa: false,
    tagline: "Work a real kitchen and finish by running catered events.",
    careers: ["Chef", "Baker", "Food scientist", "Hospitality manager"],
    seq: [step(9, "Introductory", "cul1"), step(10, "Concentrator", "cul2"), step(11, "Concentrator", "cul3"), step(12, "Capstone", "culcap")],
  },
  digital: {
    id: "digital", name: "Digital Arts & Video Production", cte: true, lean: "mixed", vapa: true,
    tagline: "Design to broadcast, ending in a portfolio-grade capstone.",
    careers: ["Filmmaker", "Motion designer", "Graphic designer", "Producer"],
    seq: [step(9, "Introductory", "dig1"), step(10, "Concentrator", "dig2"), step(11, "Concentrator", "dig3"), step(12, "Capstone", "digcap")],
  },
  performing: {
    id: "performing", name: "Dance & Performing Arts", cte: true, lean: "mixed", vapa: true,
    tagline: "Band, Choir, Orchestra, Theater or Dance — four years of craft.",
    careers: ["Musician", "Actor", "Choreographer", "Music educator"],
    seq: [step(9, "Introductory", ...perf(1)), step(10, "Concentrator", ...perf(2)), step(11, "Concentrator", ...perf(3)), step(12, "Capstone", ...perf(4))],
  },
  humanities: {
    id: "humanities", name: "Humanities & Law", cte: false, lean: "humanities", vapa: false,
    tagline: "An academic-enrichment track for debaters, writers and future lawyers.",
    careers: ["Attorney", "Teacher", "Journalist", "Public policy"],
    seq: [step(9, "Introductory", "hum1"), step(10, "Concentrator", "hum2"), step(11, "Concentrator", "hum3"), step(12, "Capstone", "hum4")],
  },
};
export const PATHWAY_ORDER: PathwayId[] = ["biomed", "cs", "engineering", "business", "culinary", "digital", "performing", "humanities"];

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
    title: "Which subjects pull you in?", hint: "Pick up to three.",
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
    title: "Where might you want to end up?", hint: "A guess is fine. Pick up to three.",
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
    title: "Where is your math placement?", hint: "Your 8th-grade placement letter or counselor can confirm this.",
    options: [
      { id: "m1", label: "Starting at Integrated Math 1", sub: "Standard 9th-grade placement." },
      { id: "m2", label: "Starting at Integrated Math 2", sub: "Completed Math 1 / Algebra 1 in 8th grade." },
      { id: "m3", label: "Starting at Integrated Math 3", sub: "Completed Math 1 and 2 before 9th grade." },
    ],
  },
  {
    id: "workload", multi: false,
    title: "How much do you want on your plate?", hint: "This sets how heavy the High-Rigor plan is.",
    options: [
      { id: "light", label: "Room to breathe", sub: "Sports, family and sleep come first." },
      { id: "steady", label: "Challenge me in a few places", sub: "One or two honors/AP classes in the right years." },
      { id: "heavy", label: "I'm aiming for competitive colleges", sub: "Up to two Honors/AP a year, plus a 7th class." },
    ],
  },
  {
    id: "language", multi: false,
    title: "Which world language?", hint: "Colleges want two years of the same language.",
    options: [
      { id: "spanish", label: "Spanish" },
      { id: "french", label: "French" },
      { id: "other", label: "Another language", sub: "Type it below — e.g. Punjabi, Hindi, Mandarin, Tagalog." },
      { id: "done", label: "Already covered outside school", sub: "You've studied or certified a language elsewhere (e.g. Kannada) and want that time free for other classes." },
    ],
    otherId: "other", doneId: "done",
  },
  {
    id: "background", multi: false, text: true, options: [],
    title: "What do you already do or have achieved?",
    hint: "Clubs, sports, hobbies, awards, projects, volunteering, jobs, instruments, languages you speak — anything. This shapes your clubs, pathway ranking and advice. Skip if you like.",
  },
  {
    id: "creative", multi: false,
    title: "Your creative outlet?", hint: "Covers the 1-year VAPA requirement.",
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
    title: "Outside class, you'd rather…", hint: "Used to match clubs and teams. Pick up to three.",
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
  id: string; name: string; kind: "Academic team" | "Competition" | "Service" | "Leadership" | "Honor society" | "Cultural" | "Career (CTSO)";
  blurb: string; pathways: PathwayId[]; commitment: Commitment; grades: number[];
  tags: string[]; gain: string; join: string;
}
const ALL = [9, 10, 11, 12];

export const CLUBS: Club[] = [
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
  sport: string; gender: "Boys" | "Girls"; season: Season;
  levels: ("Varsity" | "JV" | "Frosh")[]; selection: "Tryouts" | "Open roster"; tip: string;
}
const V3: SportTeam["levels"] = ["Varsity", "JV", "Frosh"];
const V2: SportTeam["levels"] = ["Varsity", "JV"];
const t = (sport: string, gender: SportTeam["gender"], season: Season, levels: SportTeam["levels"], selection: SportTeam["selection"], tip: string): SportTeam =>
  ({ sport, gender, season, levels, selection, tip });

export const SPORTS: SportTeam[] = [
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

export const ATHLETICS_NOTE =
  "Seasons follow typical CIF Sac-Joaquin Section placement and levels depend on turnout each year. Confirm the current schedule with the MHHS Athletics office. To compete you'll generally need a current sports physical, ASB card, emergency forms and to meet CIF/district grade and attendance standards.";

/* ───────────────────────────── Club-founding guide ───────────────────────────── */

export const CLUB_STEPS: { title: string; body: string; checklist: string[] }[] = [
  { title: "Find your 'why' and one real gap", body: "Check the Club Rush list first. A new club works best when it fills a gap or goes deeper than an existing one.",
    checklist: ["List 3 existing clubs that are close to your idea", "Write one sentence on what makes yours different", "Name 5 classmates who would show up"] },
  { title: "Recruit a certificated staff advisor", body: "ASB rules require a certificated staff member to supervise meetings. Pitch it in person: the purpose, a meeting schedule and a time estimate.",
    checklist: ["Ask a teacher connected to your topic", "Bring a one-page pitch", "Agree on a meeting room and day"] },
  { title: "Draft your club constitution", body: "Keep it to one page: purpose, membership, officer roles, meeting frequency, how decisions are made and how money is handled.",
    checklist: ["Purpose statement", "Officer roles and election method", "Meeting schedule", "Membership rules", "Fundraising and money policy"] },
  { title: "Submit your application to ASB / Leadership", body: "Turn in the club application, constitution and advisor signature to ASB Leadership. Get the current forms and deadlines from them.",
    checklist: ["Get the current application from Leadership", "Collect advisor signature", "Submit by the posted deadline", "Ask what they need for approval (e.g., minimum officers)"] },
  { title: "Recruit at Club Rush", body: "Once approved, get a table at Club Rush: a bold sign, a sign-up QR code and a reason to join in one sentence.",
    checklist: ["Make a poster and sign-up sheet", "Prepare a 10-second pitch", "Hold a first meeting within two weeks"] },
  { title: "Run it well", body: "Keep meetings short, document everything, and plan one visible event per semester. Train your successor before graduating.",
    checklist: ["Keep attendance and minutes", "Plan one event per semester", "Choose and train successors"] },
];

export const CONSTITUTION_TEMPLATE = `[CLUB NAME] — CONSTITUTION
1. Purpose:
2. Advisor:
3. Membership: open to all MHHS students in good standing
4. Officers: President, Vice President, Secretary, Treasurer (elected each spring)
5. Meetings: [day / time / room], at least twice a month
6. Decisions: majority vote of members present
7. Money: all funds are held through ASB; no cash is kept by officers
8. Amendments: by two-thirds vote of members`;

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
