# UI-02B: Advanced Design Engineering & Prototype Recovery

Branch: `ui-08-spatial-polish` (isolated from `main` at `520ec9c` / `rc-v2.0.0-queue24`)
Dev Route: `/design/spatial-lab` (`NODE_ENV === 'production'` returns `notFound()`)

## 1. Installed Upstream Skills (`.agents/skills/`)

All 12 verified upstream `SKILL.md` files were selectively installed into `.agents/skills/` and cataloged in `docs/SKILL_INVENTORY.md`:
- `impeccable`, `emil-design-eng`, `review-animations`, `choreograph`, `ui-ux-pro-max`, `frontend-design`, `shadcn`, `react-best-practices`, `composition-patterns`, `web-design-guidelines`, `playwright-cli`, `animate-ui`.

## 2. Reusable HTT Spatial Components (`apps/web/components/spatial/`)

All third-party sources, MIT licenses, and authors are preserved in file headers and `docs/design/COMPONENT_LIBRARY_INVENTORY.md`:
- **Uiverse (`apps/web/components/spatial/uiverse/`)**:
  - `SpatialDepthCard` (`spatial-depth-card.tsx`)
  - `ElasticSwitch` (`elastic-switch.tsx`)
  - `ElasticLoader` (`elastic-loader.tsx`)
  - `SpatialSegmentedControl` (`spatial-segmented-control.tsx`)
  - `SpatialCheckbox` (`spatial-checkbox.tsx`)
  - Scoped Glacier & Midnight tokens in `uiverse.css` (`.spatial-lab-root[data-dark='false']` / `[data-dark='true']`)
- **Bencho (`apps/web/components/spatial/bencho/`)**:
  - `PullToRefresh` (`pull-to-refresh.tsx`): pointer-capture cleanup (`onPointerCancel`, `onLostPointerCapture`), concurrent-refresh guard, `loading` / `success` / `error` + retry banner, keyboard fallback, `useReducedMotion()`.
  - `AccountBalance` (`account-balance.tsx`): exact recorded linear polyline SVG chart, `7D | 30D | 90D | ALL` synchronized range tabs, pointer & keyboard scrubbing, `compact` mode for floating spatial windows.
- **Magic UI (`apps/web/components/spatial/spatial-dock.tsx`)**:
  - `SpatialDock` & `SpatialDockItem`: `useMotionValue` / `useTransform` / `useSpring` horizontal magnification across monochromatic Lucide icons with 3px active/open dots and reduced-motion support.

## 3. Revised `SILVER SPATIAL` Workspace & `Component Lab`

- **`Workspace` mode (`apps/web/components/design/spatial-lab-client.tsx`)**:
  - Matched to the Foundable spatial proportions (~44px topbar, ~78–80% canvas, `304px` right inspector, dominant split-pane `Trading Calendar`, staggered `Daily Receipt` + `Performance Lab` (`AccountBalance` compact) + `Prop Account`, centered `SpatialDock`, >=30% atmospheric silver-gray negative space).
  - Responsive single-column stacking at `768×1024` and `390×844` with adaptive header wrap (`height: auto`) and `pb-24` inspector clearance above the fixed dock.
- **`Lab` mode (`apps/web/components/design/spatial-component-lab.tsx`)**:
  - Interactive showcase of all 10 component & system sections (`SpatialDepthCard`, `ElasticSwitch`, `ElasticLoader`, `SpatialSegmentedControl`, `SpatialCheckbox`, `PullToRefresh` with error/retry simulation, `AccountBalance`, `SpatialDock`, 8-tier glass material hierarchy, and Geist tabular typography) in both Glacier (light) and Midnight (dark) themes.

## 4. Verification Evidence

- `npm run typecheck` (`tsc --noEmit -p apps/web/tsconfig.json`): exit code `0`.
- `npm test` (`vitest run`): `17 passed | 1 skipped (18)` — `152 passed | 7 skipped (159)` (`pg-rls-staging.test.ts` skipped).
- Multi-viewport browser critique & re-verification across `1280×800`, `1440×900`, `1536×960`, `1920×1080`, `1920×1200`, `2560×1440`, `768×1024`, and `390×844`: `0` console errors, `0` failed requests, `0` horizontal overflow, `0` internal scrollbars in `Silver Spatial` windows, crisp Glacier & Midnight contrast.
