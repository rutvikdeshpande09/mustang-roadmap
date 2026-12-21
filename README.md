# Mustang Roadmap

A free 4-year course planner for Mountain House High School (MHHS) students. Live at https://mustang-roadmap.vercel.app

An 8-question quiz builds three plans (Essentials, Balanced, High-Rigor) for grades 9–12, checked against MHHS graduation and UC/CSU A–G requirements. Students can swap, add or remove classes, compare plans, and print a counselor-meeting summary.

## Features
- **Plan builder:** quiz, three plans, pathways, prerequisites, credit and A–G checks, club and athletics guide.
- **Export / print:** a clean one-page-per-plan counselor summary (print or save as PDF).
- **Share link:** a read-only link to one plan, for a parent or counselor. No account needed. Courses only (no name, email or student ID), random hard-to-guess id, expires after 90 days, and the student can turn it off.
- **GPA planner:** unweighted, weighted, UC-style and CSU-style GPA estimates from expected grades.
- **What I changed:** your edits compared with the recommended plan.
- **AI advisor and screenshot import:** optional, server-side (Groq by default).
- **Anonymous advice board:** AI-moderated, no author data stored.
- **Usage page (`/admin`, owner only):** daily totals of feature use. Counts only, nothing that could point to one student.

## Privacy choices
- Shared links store only the course list. Only a hash of the "off switch" key is stored.
- Supabase tables for links, usage and the advice board have row-level security on with no public policies. Only the server (service key) reads or writes them.
- Usage counters hold a feature name and a daily total: no ids, IPs or plan contents.

## Run it
```bash
npm install
cp .env.example .env.local   # fill in the keys you have
npm run dev
npm test                     # GPA math tests
```
Run the files in `supabase/` once in the Supabase SQL editor (`schema.sql`, `forum.sql`, `share.sql`, `usage.sql`).

## Stack
Next.js, React, Tailwind, Supabase, Vercel, Vitest.

Planning aid only. It is not an official MHHS document: confirm course offerings and requirements with your counselor.
