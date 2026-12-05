# Spatial Acceptance Criteria (UI-01)

Measurable visual, structural, performance, accessibility, and functional gates that **UI-02 prototypes** and subsequent production implementation must satisfy before owner sign-off.

---

## 1. Visual & Spatial Layout Gates (Verified at `1440×900`)

| Gate ID | Criterion | Measurable Target |
| --- | --- | --- |
| **SA-01** | Single compact OS top bar in spatial mode | Height `<= 48px` (target `44px`); zero stacked SaaS `PageHeader` or secondary mode bar above canvas |
| **SA-02** | Canvas top origin (`y`) | Spatial canvas starts at `y <= 56px` (vs. `205.98px` baseline) |
| **SA-03** | Above-the-fold composition at `1440×900` | OS top bar + open floating windows + centered bottom dock + top edge of bottom 3-card summary strip all visible within `y = 0..900px` |
| **SA-04** | Atmospheric negative space | `>= 30%` of the spatial canvas area remains open, unobstructed diagonal light-shaft artwork |
| **SA-05** | Organic atmospheric artwork | Full-viewport diagonal light/shadow artwork with subtle grain in both **Glacier** and **Midnight** (no bordered inner stage box) |
| **SA-06** | Multi-tier glass material hierarchy | At least **3 distinct glass tiers** (differing alpha, blur, border specular highlight, and shadow elevation) |
| **SA-07** | Window size & depth variety | At least **3 distinct window proportions** (hero/large, compact receipt, medium panel) with active-window elevation (`z` + shadow lift) |
| **SA-08** | Monochromatic restraint | Zero saturated `#2563eb` SaaS CTA fills on spatial shell chrome; active pills use obsidian/graphite (Glacier) or crisp light-slate (Midnight) |
| **SA-09** | Zero dock / window / scroll collision | Zero overlap between any default floating window and the centered bottom dock; zero solid-dark scrollbars in Glacier |

---

## 2. Multi-Resolution & Responsive Gates

Must pass visual inspection with **zero horizontal page overflow** (`document.documentElement.scrollWidth <= window.innerWidth`) and **zero clipped controls** across all 8 required viewports:
- `1280×800`, `1440×900`, `1536×960` (desktop 16:10)
- `1920×1080`, `1920×1200`, `2560×1440` (FHD / ultrawide — windows scale/distribute without leaving dead voids)
- `768×1024` (tablet — responsive stack or clean 2-column fit)
- `390×844` (mobile — clean vertical stack, legible calendar cells, `overflow-x-auto` confined to tables)

---

## 3. Motion, Performance & Accessibility Gates

- **AC-01 (Motion):** Uses `motion` (`^12.23.12`) spring transitions strictly on compositor properties (`transform`, `opacity`); `prefers-reduced-motion: reduce` disables spring travel.
- **AC-02 (Reduced Transparency):** `prefers-reduced-transparency: reduce` falls back to opaque high-contrast surfaces without `backdrop-filter`.
- **AC-03 (Contrast & Focus):** WCAG AA contrast (`>= 4.5:1` body text, `>= 3:1` UI controls) in both Glacier and Midnight; visible `:focus-visible` rings on every interactive button, dock icon, and window control; `Skip to content` does not occlude mobile nav trigger.
- **AC-04 (SSR Theme Hydration):** Theme toggle label/icon matches active `html[data-theme]` on first paint without hydration mismatch flash.

---

## 4. Functional & Release Preservation Gates

All existing verified functionality must remain 100% green:
- `npm run typecheck` (exit 0)
- `npm test` (152+ Vitest tests covering financial math, CSV import, auth/MFA, entitlements, tenant isolation, screenshot security)
- `npm run build` (Next.js production build)
- `npx playwright test` (28 Playwright E2E acceptance tests)
- PostgreSQL 16 CI (`htt_runtime` + `htt_system` privilege tests, perf benchmark, full DR drill, Docker Compose rehearsal)
