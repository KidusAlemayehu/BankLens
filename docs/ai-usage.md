# AI usage

| Date | What was generated | How it was checked | Changed or rejected |
|---|---|---|---|
| 2026-12-24 | Phase 1 fixes, regression tests and CI workflow, written by Claude Opus 5.6 (Claude Code) after a Phase 0 assessment | Defects were reproduced on a scratch copy before the fix, except the passwords built into the sign-in screen and two charts that assumed thousands, which were found by reading the code. PHPUnit ran on PostgreSQL with pgvector; Pint, pytest, ESLint, TypeScript, Vitest and the build also ran. Unit scales were compared on all nine source reports, and migrations and search on a throwaway copy of the development database | First keyword query took 1.1 to 2.0 s on real data and was rewritten (0.3 to 0.6 s). A stricter retrieval filter would have hidden the seeded reports and was dropped. A Laravel Boost install suggested by `backend/CLAUDE.md` was skipped |
