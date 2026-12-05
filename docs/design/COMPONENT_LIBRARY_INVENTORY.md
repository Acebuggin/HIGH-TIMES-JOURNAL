# HTT SPATIAL — Component & Library Inventory

This inventory documents all core packages and third-party adapted UI components for the **HTT SPATIAL** design system (GLACIER light glass & MIDNIGHT dark obsidian glass), including source URLs, licenses, authors, versions/revisions, and local implementation paths.

---

## 1. Core Packages

Exact package versions are pinned in [`apps/web/package.json`](../../apps/web/package.json).

| Package | Version | Author / Maintainer | License | Source URL | Local Integration / Usage |
| --- | --- | --- | --- | --- | --- |
| **Next.js** (`next`) | `^15.5.4` | Vercel | MIT | https://nextjs.org | `apps/web/` (App Router, RSC, API routes) |
| **React** (`react`, `react-dom`) | `^19.1.0` | Meta / React Team | MIT | https://react.dev | `apps/web/` (UI runtime & client components) |
| **Tailwind CSS** (`tailwindcss`, `@tailwindcss/postcss`) | `^4.1.11` | Tailwind Labs | MIT | https://tailwindcss.com | `apps/web/app/globals.css`, `apps/web/components/design/spatial-materials.css` |
| **Radix UI** (`@radix-ui/react-*`) | `^1.1.7`–`^2.2.5` (`checkbox` `^1.3.2`, `dialog` `^1.1.14`, `dropdown-menu` `^2.1.15`, `label` `^2.1.7`, `popover` `^1.1.14`, `progress` `^1.1.7`, `select` `^2.2.5`, `slot` `^1.2.3`, `switch` `^1.2.5`, `tabs` `^1.1.12`, `tooltip` `^1.2.7`) | WorkOS / Radix | MIT | https://www.radix-ui.com | Accessible headless primitives across `apps/web/components/` |
| **Motion** (`motion`) | `^12.23.12` | Motion (Matt Perry) | MIT | https://motion.dev | `apps/web/components/design/spatial-window-frame.tsx` (`motion/react` springs & `useReducedMotion()`) |
| **Lucide React** (`lucide-react`) | `^0.525.0` | Lucide Contributors | ISC | https://lucide.dev | Monochromatic outline icons across `apps/web/components/` |
| **Recharts** (`recharts`) | `^3.1.0` | Recharts Group | MIT | https://recharts.org | Equity/performance charts in `apps/web/components/design/spatial-lab-client.tsx` and analytics views |
| **TanStack** (`@tanstack/react-table`, `@tanstack/react-virtual`) | `^8.21.3` / `^3.13.12` | TanStack (Tanner Linsley) | MIT | https://tanstack.com | Virtualized trade ledgers & data tables in `apps/web/` |
| **Geist / Geist Mono** (`@fontsource-variable/geist`, `@fontsource-variable/geist-mono`) | `^5.2.6` / `^5.2.5` | Vercel / Fontsource | OFL-1.1 | https://vercel.com/font | `apps/web/app/layout.tsx` & `tabular-nums` financial typography |

---

## 2. Adapted Uiverse Components

All Uiverse components below are MIT-licensed community patterns adapted for **HTT SPATIAL** glass materials, monochromatic restraint, and `prefers-reduced-motion` support.

| Component | Original Pattern | Author | License | Source URL | Revision / Notes | Local Implementation Path |
| --- | --- | --- | --- | --- | --- | --- |
| `SpatialDepthCard` | 3D / layered depth card | `absoluteSTrange` | MIT | https://uiverse.io/absoluteSTrange | Adapted to Glacier/Midnight glass tiers | Planned: `apps/web/components/spatial/spatial-depth-card.tsx` |
| `ElasticSwitch` | Elastic toggle switch | `Galahhad` | MIT | https://uiverse.io/Galahhad | Adapted with Radix Switch accessibility + reduced-motion fallback | Planned: `apps/web/components/spatial/elastic-switch.tsx` |
| `ElasticLoader` | Elastic loading indicator | `alexruix` | MIT | https://uiverse.io/alexruix | Adapted for monochromatic spatial loading states | Planned: `apps/web/components/spatial/elastic-loader.tsx` |
| `SpatialSegmentedControl` | `cir-tabs` | `uiverse-astronaut` | MIT | https://uiverse.io/uiverse-astronaut | Adapted for `Standard \| Spatial` & concept switchers | Planned: `apps/web/components/spatial/spatial-segmented-control.tsx` |
| `SpatialCheckbox` | `cir-checks` | `uiverse-astronaut` | MIT | https://uiverse.io/uiverse-astronaut | Adapted with Radix Checkbox semantics | Planned: `apps/web/components/spatial/spatial-checkbox.tsx` |

---

## 3. Adapted Bencho Components

| Component | Author | License | Source URL | Revision / Notes | Local Implementation Path |
| --- | --- | --- | --- | --- | --- |
| `PullToRefresh` | Lorenzo Cabra (`bencho.dev`) | MIT | https://bencho.dev | Adapted for touch/trackpad spatial feed & ledger refresh | Planned: `apps/web/components/spatial/pull-to-refresh.tsx` |
| `AccountBalance` | Lorenzo Cabra (`bencho.dev`) | MIT | https://bencho.dev | Adapted with `tabular-nums` Geist Mono & P&L semantic restraint | Planned: `apps/web/components/spatial/account-balance.tsx` |

---

## 4. Adapted Magic UI Components

| Component | Author / Source | License | Source URL | Revision / Notes | Local Implementation Path |
| --- | --- | --- | --- | --- | --- |
| `SpatialDock` | Magic UI (`dock`) | MIT | https://magicui.design/docs/components/dock | Adapted for `.sl-dock` centered floating dock with `motion` spring magnification & `3px` active dots (current prototype inline in `apps/web/components/design/spatial-lab-client.tsx`) | Planned extraction: `apps/web/components/spatial/spatial-dock.tsx` |

---

## 5. Attribution & Compliance Notes

- All adapted third-party components retain their upstream MIT attribution in file headers upon extraction into `apps/web/components/spatial/`.
- Every interactive component must respect `@media (prefers-reduced-motion: reduce)` and `@media (prefers-reduced-transparency: reduce)` per [`docs/design/SPATIAL_ART_DIRECTION.md`](./SPATIAL_ART_DIRECTION.md).
