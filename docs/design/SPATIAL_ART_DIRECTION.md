# Spatial Art Direction (UI-01)

**Design Direction:** Atmospheric Silver-Glass Spatial Operating System (**GLACIER** light glass & **MIDNIGHT** dark obsidian glass)  
**Technology Stack Preserved:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, `motion` (`^12.23.12`), Radix UI, Lucide icons, Geist / Geist Mono.

---

## 1. Environmental Artwork & Viewport Architecture

- **Full-Viewport Spatial Desktop (`100dvh`):** In spatial mode, the desktop canvas spans edge-to-edge without an inner bordered stage box or left sidebar walls.
- **Organic Diagonal Light-Shaft Artwork:**
  - **GLACIER:** Soft architectural sunbeams & Venetian-blind diagonal shadow gradients (`#c7cfd9` shadow bands to `#f4f6f9` sunlit highlights) paired with an ultra-subtle SVG `feTurbulence` micro-grain overlay (`opacity: 0.025–0.035`) so frosted glass refraction feels physical rather than flat CSS stripes.
  - **MIDNIGHT:** Deep obsidian-slate architectural light shafts (`#05080f` shadow to `#182235` cool silver-blue highlights) with subtle micro-grain, preserving high tonal separation between wallpaper, glass windows, and text.

---

## 2. Shell Chrome Reduction

- **Compact OS Top Bar (`44px`):** In spatial mode on `/dashboard`, collapse the `52px` rail, `232px` sidebar, `56px` SaaS header, `PageHeader`, and mode bar into a single **`44px` translucent OS menu bar**:
  - **Left:** Brand mark, workspace switcher (`Command Center ▾` / `Standard | Spatial` toggle), quick status pill.
  - **Right:** Current date (`Saturday, Dec 5`), quick search (`⌘K`), theme toggle (`Glacier` / `Midnight`), notifications/MFA status, user avatar/menu.
- **Standard Mode Preserved:** Switching to `Standard` (or navigating to dedicated full-page modules `/ledger`, `/analytics`, `/vault`, `/accounts`, `/settings`, `/admin`) restores conventional navigation cleanly.

---

## 3. Spatial Composition & Negative Space (`1440×900` Target)

- **Canvas Budget (`y = 44px` to `796px`):**
  - **Top-Left Unified Window Switcher Pill:** Single compact frosted vertical pill (`~76px` wide, `top: 60px, left: 16px`) listing open/minimized windows (`Calendar`, `Session`, `Playbook`, `Equity`, `Trades`).
  - **Asymmetric Window Hierarchy (Varying Sizes & Depth):**
    1. **Primary Window (`Calendar`):** Large hero window (`~480×360px`, top-left/center) with clean circular day pills, subtle semantic dot, and inline day summary.
    2. **Compact Receipt Window (`Today's Session`):** Small, airy floating card (`~240×148px`, top-center-right) showing session P&L + review state like the compact `What I did` receipt in the reference.
    3. **Medium Content Window (`Playbook & Rules` or `Equity Pulse`):** Medium floating card (`~310×236px`, lower-center-right) staggered organically with **`>= 30%` open atmospheric negative space** so diagonal light-shafts breathe around every window.
  - **Centered Bottom Application Dock:** Sleek, compact monochromatic glass pill (`height: ~52px`) centered above the bottom strip (`y ≈ 728px`), using crisp outline icons, micro-labels, and a `3px` active indicator dot.
  - **Persistent Right Contextual Inspector (`Session Rail`, `~300px`):** Floating translucent glass rail (`height` spanning the stage) with light-shafts subtly visible through `rgba(255,255,255,0.58)` (Glacier) / `rgba(14,19,31,0.62)` (Midnight), compact quick-prompt/action composer at bottom, and restrained inline cards.
  - **Bottom 3-Card Summary Peek Strip (`y ≈ 804..900px`):** Three equal-width cards (`Accounts`, `Net P&L`, `Process & Vault`) peeking cleanly at the bottom of the `1440×900` viewport fold, matching the reference's bottom `Build | Revenue | Visitors` strip.

---

## 4. 3-Tier Glass Material Hierarchy

| Tier | Surface Role | Glacier Material | Midnight Material | Blur & Shadow |
| --- | --- | --- | --- | --- |
| **Tier 1 (Recessed)** | OS Top Bar, Window Switcher Pill, Inactive Cards | `rgba(255, 255, 255, 0.48)`, `1px solid rgba(255, 255, 255, 0.55)` | `rgba(12, 17, 29, 0.52)`, `1px solid rgba(148, 163, 184, 0.14)` | `blur(18px) saturate(145%)`, subtle `0 8px 24px -12px` |
| **Tier 2 (Standard)** | Floating Windows, Right Inspector, Bottom Strip | `rgba(255, 255, 255, 0.64)`, `1px solid rgba(255, 255, 255, 0.78)` | `rgba(17, 24, 39, 0.64)`, `1px solid rgba(148, 163, 184, 0.20)` | `blur(26px) saturate(165%)`, `0 20px 44px -18px rgba(15,23,42,0.18)` |
| **Tier 3 (Elevated)** | Active/Focused Window, Floating Dock, Popovers | `rgba(255, 255, 255, 0.78)`, `1px solid rgba(255, 255, 255, 0.92)` | `rgba(24, 33, 52, 0.78)`, `1px solid rgba(226, 232, 240, 0.26)` | `blur(32px) saturate(180%)`, `0 28px 60px -18px rgba(15,23,42,0.26)` |

---

## 5. Monochromatic Palette, Typography & Motion

- **Monochromatic Restraint:** Primary interactive pills/selected states use obsidian `#111827` (Glacier) or alabaster `#f8fafc` (Midnight) instead of saturated `#2563eb` SaaS blue. Gain/loss semantic color is restricted to numerical P&L values and `4px` micro-indicators (plus the single signature red circle for today's date in Calendar).
- **Compact Typography:** Geist Sans (`12px–13.5px` body, `11px` micro-headers, `-0.015em` display tracking) + Geist Mono with `font-variant-numeric: tabular-nums` on all prices, P&L, and dates.
- **Physically Inspired Motion (`motion ^12.23.12`):**
  - Window spawn/focus/minimize: spring `{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }` on `transform` & `opacity` only.
  - Dock icon hover: gentle `scale(1.08)` + `translateY(-2px)` spring.
  - Full `prefers-reduced-motion` (instant state changes) and `prefers-reduced-transparency` (solid high-contrast surfaces) support.
