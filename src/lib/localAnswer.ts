import { GRAD_REQS, SCHEDULE_RULES } from "@/data/mhhsData";

/** Offline fallback used when the AI service isn't configured or is unreachable. */
export function localAnswer(q: string): string {
  const s = q.toLowerCase();
  if (/review|my plan|stand out|which plan|too heavy|change/.test(s)) return "Personalized plan reviews need the AI advisor, which isn't switched on right now. Meanwhile, see \"How your answers shaped this plan\" below your 4-year grid, compare the two options in the Compare view, and bring the Export summary to your counselor.";
  if (/credit|graduat/.test(s)) return `You need ${SCHEDULE_RULES.totalCredits} credits to graduate (10 per year-long course). ${GRAD_REQS.map((r) => `${r.label}: ${r.grad}`).join("; ")}.`;
  if (/a-?g|uc\b|csu|college/.test(s)) return `UC/CSU A–G: ${GRAD_REQS.map((r) => `${r.label}: ${r.ag}`).join("; ")}. ${SCHEDULE_RULES.minGradeWhy}`;
  if (/honor|\bap\b|weight|gpa/.test(s)) return `${SCHEDULE_RULES.weightedNote} Plan your Honors/AP classes around your pathway and strongest subjects rather than taking as many as possible.`;
  if (/club|start|found/.test(s)) return "To start a club you need a certificated staff advisor, at least 4 officers and an application to ASB Leadership at the start of the year. Ask Leadership for this year's forms and deadline. Browse existing clubs in the Clubs tab.";
  if (/7|seventh|flex|period|schedule/.test(s)) return `The standard schedule is ${SCHEDULE_RULES.periods}. A 7th class helps fit a language, extra science or an arts elective, but it's more workload — talk with your counselor.`;
  if (/sport|tryout|team/.test(s)) return "Open the Athletics tab to see sports by season and gender, with tryout tips. Get a current sports physical and check the athletic office for dates.";
  return "The AI advisor isn't switched on right now, so I can only answer common questions (graduation credits, A–G, Honors/AP, starting a club, schedule, sports). For anything else, ask your counselor.";
}
