# AGENTS.md — HIGH TIMES TRADINGS Development Policy

This file is mandatory for all development sessions and queued assignments on **HIGH TIMES TRADINGS**. Every agent and subsequent queued assignment must read and follow these rules.

## 1. Core Takeover & Continuity Rules

1. **Continue the existing Freebuff implementation.** You are taking over an existing, substantially developed Next.js 15 / React 19 / TypeScript / Tailwind CSS v4 / PostgreSQL + Drizzle ORM cloud SaaS. Do NOT start a new project or rebuild working modules from scratch.
2. **Preserve verified functionality.** Do NOT remove, simplify, or break existing features, routes, APIs, schemas, validation rules, financial calculations, or security controls.
3. **Never restart the project unnecessarily.** Reuse existing components, services (`apps/web/lib/services/*`), packages (`packages/engine`, `packages/analytics`, `packages/import`, `packages/db`, `packages/validation`), and test suites.
4. **Improve existing code before considering replacements.** Fix targeted gaps and evolve the UI/UX progressively (e.g., evolving OBSIDIAN into GLACIER light glass and MIDNIGHT dark glass themes while keeping conventional full-page module views available).
5. **Maintain the official commercial & cloud architecture.** HIGH TIMES TRADINGS is 100% web-based and cloud-hosted ($5/month and $35/year with identical features and a 14-day cardless trial). Never reintroduce Electron, desktop installers, or hardware-bound licensing. (`Launch High Times Tradings.bat` is only a local Windows dev launcher.)

## 2. Orchestration & Skills

6. **Use maximum productive free Antigravity parallel agents.** Delegate independent read-only audits, multi-file research, and isolated workstreams to parallel subagents (`invoke_subagent` with `research`, `browser`, or `self`) without exceeding free-plan limits or fabricating agent activity.
7. **Use actual installed project skills.** Check the available Antigravity skills documented in `docs/SKILL_INVENTORY.md` and read the relevant `SKILL.md` before using a skill's workflow.

## 3. Verification, Data Protection & Git Discipline

8. **Test every significant modification.** Run `npm run typecheck`, `npm test` (Vitest), `npm run build`, and `npx playwright test` (Playwright Chrome) as appropriate after changes.
9. **Protect existing data.** Never reset, overwrite, or delete `.data/`, local PGlite databases, private screenshots, `.env`, `.reference/`, `.cloud-attachments/`, or `.freebuff/`. Never commit credentials, customer data, private screenshots, or reference videos/stills.
10. **Maintain passing GitHub CI.** Keep `.github/workflows/ci.yml` (`verify` and `e2e`) green.
11. **Commit and push validated improvements.** Preserve existing Git history (never force-push or rewrite history). Commit and push validated improvements to `https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git` (`main`).
12. **Record actual verification evidence.** Only report commands, test counts, file paths, symbol names, and commit SHAs directly observed in tool output. Never fabricate completion percentages.
13. **Continue from the previous queued checkpoint.** Before starting a new assignment, read `docs/FREEBUFF_TAKEOVER.md`, `docs/OVERNIGHT_PROGRESS.md`, `docs/REQUIREMENTS.md`, and `git log -n 5`.
