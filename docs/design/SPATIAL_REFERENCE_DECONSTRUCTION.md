# Spatial Reference Deconstruction (UI-01)

**Authoritative Reference:** Foundable Spatial Workspace Screenshot (`media_1796489023918_9629064e.jpg` / `silver-glass-ref.jpg`, `1024×633`, ~16:10 aspect ratio)  
**Captured Baseline Viewport:** `1440×900` (16:10 aspect ratio) on `http://127.0.0.1:3100` (`ui-08-spatial-polish` / `050671e`)  
**Note on Inputs:** No separate Deep Research text or PDF document was attached on disk in `.user_uploaded/`, `.reference/`, or `docs/`. This deconstruction synthesizes the attached Foundable spatial workspace screenshot, the code-level audit of `globals.css`, `shell.tsx`, `workspace-windows.tsx`, `ui.tsx`, and `widgets.tsx`, and the `1440×900` baseline captures.

---

## 1. Side-by-Side Comparison: Reference vs. Current Implementation

| Dimension | Foundable Spatial Reference (`1024×633`) | Current `/dashboard` (`1440×900` Glacier) | Measured Deviation |
| --- | --- | --- | --- |
| **Top Chrome** | Single slim OS menu bar (`~44px`), workspace switcher, date, utility icons | `52px` left icon rail + `232px` sidebar + `56px` sticky header + `PageHeader` (`h1` greeting) + mode toolbar | Canvas starts at **`y = 205.98px`** instead of `y ≈ 48–56px` (**~150px vertical loss**) |
| **Left Navigation** | None (only a compact floating frosted pill at top-left of canvas) | `52px` rail + `232px` contextual sidebar (`284px` total) open by default | Leaves only `792px` canvas width at `1440×900`, triggering single-column `compactStage` (`y=1785.69` dock) |
| **Atmospheric Artwork** | Full-viewport organic diagonal silver-gray light & shadow shafts with subtle surface grain | Synthetic 6-stop CSS `linear-gradient(118deg)` inside a `rounded-[24px] border` box (`792×1654` or `1024×744`) | Reads as a bordered dashboard box over striped CSS instead of a full-viewport spatial OS |
| **Window Composition** | 3 varied-size floating windows (`Schedule` large, `What I did` compact receipt, `When Is It Time...` medium note) with `~35–40%` open canvas | 4–5 uniform-height tiled cards packed into rigid columns; `Open windows` pill disappears below `840px` | Lacks asymmetric scale hierarchy and deliberate negative space |
| **Initial Fold (`900px`)** | Top bar + all floating windows + centered dock + top edge of 3 bottom summary cards visible above fold | With sidebar open: single-column stack pushes dock to `y=1785.69`. With sidebar collapsed: dock at `y=878.98..937.31` (clipped) and 3 bottom cards at `y=961.98` (offscreen) | Bottom dock and summary strip are pushed below the `1440×900` fold |
| **Right Inspector** | Translucent operator rail integrated on the spatial canvas; diagonal light-shafts bleed behind chat cards | `296px` CSS Grid column *outside* the canvas box (`x=1112`), heavy black circular icon, green `Ready` badge, nested bordered SaaS cards | Reads as a separate opaque SaaS sidebar rather than a spatial OS inspector |
| **Color & Restraint** | Monochromatic silver/graphite/white with a single red active-day dot (`3`) | Saturated `#2563eb` SaaS blue buttons/pills/indicators, green/red/amber `Badge` pills, red calendar circle | High saturation breaks the calm monochromatic silver-glass aesthetic |
| **Motion** | Smooth OS-like depth & window choreography | Zero `motion` primitives used in `workspace-windows.tsx` or `shell.tsx` | Windows snap abruptly without spring physics |

---

## 2. Baseline Evidence Captured (`1440×900`, 16:10)

- **`/dashboard` Glacier (expanded sidebar, `y=0`):** `C:\Users\Alexd\.gemini\antigravity\brain\9d21aa03-1ce2-430a-bfa5-574ad16fcb9c\browser_sandbox\screenshots\step_16.png` (`canvas: 792×1654.71` at `x=308, y=205.98`; `dock` at `y=1785.69`)
- **`/dashboard` Midnight (expanded sidebar, `y=0`):** `C:\Users\Alexd\.gemini\antigravity\brain\9d21aa03-1ce2-430a-bfa5-574ad16fcb9c\browser_sandbox\screenshots\step_28.png`
- **`/dashboard` Glacier (sidebar collapsed, `y=0`):** `C:\Users\Alexd\.gemini\antigravity\brain\9d21aa03-1ce2-430a-bfa5-574ad16fcb9c\browser_sandbox\screenshots\step_24.png` (`canvas: 1024×744` at `x=76, y=205.98`; `dock` clipped at `y=878.98..937.31`; `Accounts` strip offscreen at `y=961.98`)
- **`/calendar` Glacier & Midnight (`1440×900`):** `step_32.png`, `step_30.png` (note: fixed `Application dock` overlaps `Trading day boundary` banner at `y=834.67`; Midnight SSR theme-pill label hydration mismatch observed)
- **`/ledger` Glacier & Midnight (`1440×900`):** `step_39.png`, `step_45.png`

---

## 3. Root Causes in Existing Code

1. **`apps/web/components/terminal/shell.tsx`:** Keeps the `52px` rail (`L228`), `232px` contextual sidebar (`L289-294`, defaulting to open), and `56px` sticky header (`L391`) active even when `html[data-spatial='true']` is set.
2. **`apps/web/app/(app)/dashboard/page.tsx` & `apps/web/components/terminal/workspace-windows.tsx`:** Renders `PageHeader` (`L332-340`) + mode toolbar (`L621-684`) above the stage, wraps the spatial stage in a bordered `div` (`L692`), and places the 3-card summary strip *below* the `744px` stage (`L911-961`) instead of anchoring it within a unified `100dvh` viewport composition.
3. **`apps/web/app/globals.css`:** Uses a single uniform `.spatial-window` material (`rgba(255,255,255,0.78)`, `blur(28px)`) for every window, dock, pill, and inspector (`L301-311`), and a synthetic 6-stop gradient (`L270-284`, `L313-341`) instead of organic architectural light-shaft artwork + multi-tier glass opacity/blur hierarchy.
4. **`apps/web/package.json`:** `motion` (`^12.23.12`) and Radix primitives (`Dialog`, `DropdownMenu`, `Popover`, `Tabs`, `Tooltip`) are installed, but `workspace-windows.tsx` uses raw CSS transitions with zero spring physics.
