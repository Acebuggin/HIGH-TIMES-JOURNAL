# Skill Inventory

This file records the actual Antigravity skills available in this environment: the global/built-in skills present at takeover (`2026-12-04`) and the 12 verified project-local design & engineering skills installed in `.agents/skills/`.

## Installed Global / Built-in Skills

| Skill | Path | Relevance to HIGH TIMES TRADINGS |
| --- | --- | --- |
| `generative_ui` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\generative_ui\SKILL.md` | Useful for rich interactive HTML walkthroughs or visualizations in chat/artifacts. |
| `run-workflow` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\run-workflow\SKILL.md` | Python workflow orchestration (`run_workflow`) for large multi-file fan-out or staged verification pipelines. |
| `mcp-app-development` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\mcp-app-development\SKILL.md` | Relevant only if building MCP Apps. |
| `agy-customizations` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\agy-customizations\SKILL.md` | Reference for creating/configuring Antigravity rules, skills, hooks, or MCP servers. |
| `antigravity-guide` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\antigravity_guide\SKILL.md` | General Antigravity IDE/CLI reference. |
| `plugin` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\plugin\SKILL.md` | Managing or packaging Antigravity plugins. |
| `automation` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\automation\SKILL.md` | Designing scheduled background automations. |
| `conversations` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\conversations\SKILL.md` | Programmatic local conversation management. |
| `migrate-agent-settings` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\migrate-agent-settings\SKILL.md` | Migrating configs from other coding agents. |
| `migrate-workflows` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\migrate-workflows\SKILL.md` | Migrating legacy workflow files to skills. |
| `ui-plugin-navigation` | `C:\Users\Alexd\.gemini\antigravity\builtin\skills\ui-plugin-navigation\SKILL.md` | Surfacing UI plugin panels in chat. |
| `notion-*` (7 skills) | `C:\Users\Alexd\.gemini\config\plugins\notion\skills\notion-*\SKILL.md` | Notion plugin skills (not required for core app development). |

## Project-Local Design & Engineering Skills (.agents/skills/)

All 12 `SKILL.md` files below were selectively installed into `.agents/skills/` without executing unreviewed remote scripts.

| Skill | Upstream Source | License / Version | Local Path | Relevance to HIGH TIMES TRADINGS |
| --- | --- | --- | --- | --- |
| `impeccable` | `pbakaus/impeccable` | Apache-2.0 (`v4.13.1`) | `.agents/skills/impeccable/SKILL.md` | UI/UX critique, visual hierarchy, typography, color, accessibility, and spatial polish. |
| `emil-design-eng` | `emilkowalski/skills` | MIT | `.agents/skills/emil-design-eng/SKILL.md` | Micro-interaction craft, spring/easing choices, popover origin, and UI polish. |
| `review-animations` | `emilkowalski/skills` | MIT | `.agents/skills/review-animations/SKILL.md` | Auditing existing animations for jank, GPU-composited properties, and reduced-motion compliance. |
| `choreograph` | `emilkowalski/skills` | MIT | `.agents/skills/choreograph/SKILL.md` | Coordinating multi-element motion, staggered entrances, and view transitions. |
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | MIT | `.agents/skills/ui-ux-pro-max/SKILL.md` | Design system intelligence, palettes, font pairings, chart types, and UX guidelines. |
| `frontend-design` | `anthropics/skills` | Anthropic | `.agents/skills/frontend-design/SKILL.md` | Distinctive, intentional visual direction and avoiding generic SaaS defaults. |
| `shadcn` | `shadcn-ui/ui` | MIT | `.agents/skills/shadcn/SKILL.md` | Managing shadcn/ui primitives, composition, and design-token integration. |
| `react-best-practices` | `vercel-labs/agent-skills` | — | `.agents/skills/react-best-practices/SKILL.md` | React 19 & Next.js 15 rendering, bundle, and data-fetching performance patterns. |
| `composition-patterns` | `vercel-labs/agent-skills` | — | `.agents/skills/composition-patterns/SKILL.md` | Scalable compound components, context providers, and React 19 component APIs. |
| `web-design-guidelines` | `vercel-labs/agent-skills` | — | `.agents/skills/web-design-guidelines/SKILL.md` | Web Interface Guidelines compliance, accessibility, and UX audits. |
| `playwright-cli` | `microsoft/playwright-cli` | Apache-2.0 | `.agents/skills/playwright-cli/SKILL.md` | Browser automation, visual verification, and Playwright E2E testing. |
| `animate-ui` | `imskyleen/animate-ui` | — | `.agents/skills/animate-ui/SKILL.md` | Motion-based animated primitives for Radix UI and custom React components. |

## Usage Policy

Before applying any skill above, read its `SKILL.md` file directly using the exact path listed. All 12 project-local `SKILL.md` files were selectively installed without executing unreviewed remote scripts.
