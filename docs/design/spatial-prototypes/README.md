# Spatial Prototype Laboratory (UI-02)

**Local Interactive Route (Development-Only):** `http://127.0.0.1:3100/design/spatial-lab`  
**Isolated Branch:** `ui-08-spatial-polish` (production `/dashboard` and verified `main` release candidate `520ec9c` remain preserved)  
**Data Policy:** 100% deterministic synthetic Nov–Dec 2026 trading data (`apps/web/components/design/spatial-lab-data.ts`); zero database queries or customer records.

---

## 1. Three Interactive High-Fidelity Concepts

| Concept | Visual & Material Direction | Spatial Composition |
| --- | --- | --- |
| **Concept A — `SILVER SPATIAL`** | Closest to `silver-glass-ref.jpg`: broad diagonal architectural silver-gray light beams + SVG `feTurbulence` micro-grain, satin frosted white/silver glass (`blur(28px)`), graphite typography, monochromatic restraint with signature red active calendar dot. | Dominant `Trading Calendar` top-left (`46%` width), compact `Daily Receipt` below, `Performance Lab` + `Prop Account` staggered right, `Selected Trade` toggleable from dock, persistent `304px` right Contextual Inspector. |
| **Concept B — `CRYSTAL`** | visionOS-inspired luminous optical glass: curved prism arcs & central luminance bloom, higher-translucency `blur(40px) saturate(190%)` surfaces, refined dual-edge optical reflections. | Elevated `Prop Account` top-right + `Performance Lab` bottom-right, narrower `Daily Receipt`, airier negative space. |
| **Concept C — `TITANIUM`** | Executive financial OS: brushed-metal anisotropic micro-sheen + smoked graphite surfaces, machined `1px` hairline bezels, enterprise tabular precision. | Asymmetric staggered layout: `Prop Account` + `Performance Lab` left (`38%`), wider `Trading Calendar` center-right (`62%`), offset `Daily Receipt` bottom-right. |

---

## 2. Exact Technologies & Architecture

- **Framework & Styling:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, CSS custom-property 8-tier material system (`apps/web/components/design/spatial-materials.css`).
- **Original Artwork:** Inline SVG architectural light shafts (`<feGaussianBlur>`, `<feTurbulence>`) + multi-stop CSS studio gradients (`apps/web/components/design/spatial-artwork.tsx`).
- **Motion & Physics:** `motion/react` (`motion.section`, `motion.button`, `useReducedMotion()`) with spring physics (`stiffness: 420, damping: 34, mass: 0.8`) in `apps/web/components/design/spatial-window-frame.tsx`.
- **Charts & Icons:** Recharts (`AreaChart`, `ResponsiveContainer`, custom frosted `.sl-popover` tooltip) and Lucide React, with Geist & Geist Mono (`tabular-nums`).

---

## 3. 8-Surface Material & Typography Specification

1. **OS Top Bar (`.sl-topbar`):** `44px` compact height, `blur(22px)`, hairline bottom border.
2. **Primary Hero Window (`.sl-win-primary`):** `blur(28px)`, highest light-mode luminance (`rgba(252,253,255,0.76)`), specular top inset highlight.
3. **Secondary Windows (`.sl-win-secondary`):** Lighter frosted alpha (`0.66`), `blur(22px)`.
4. **Inactive / Recessed Window (`.sl-win-inactive`):** Lower alpha (`0.48`), reduced blur (`12px`), `opacity: 0.84` so unfocused windows visibly recede.
5. **Active / Focused Window (`.sl-win-active`):** Elevated alpha (`0.84`), `blur(32px)`, deeper ambient + cast shadow.
6. **Right Contextual Inspector (`.sl-inspector`):** `304px` translucent frosted rail updating live on calendar day & trade selection.
7. **Centered Floating Dock (`.sl-dock`):** `blur(28px)` monochromatic pill with `motion` spring hover & active dots.
8. **Open-Window Navigator & Popovers (`.sl-pill-nav`, `.sl-popover`):** Compact translucent pill + frosted tooltip/menu surfaces with `@media (prefers-reduced-transparency: reduce)` solid fallbacks.

---

## 4. Independent Browser Review Coverage

Inspected by 2 independent browser reviewers across all 6 required resolutions (`1280×800`, `1440×900`, `1536×960`, `1920×1080`, `1920×1200`, `2560×1440`) and all interactive flows (drag, resize, focus elevation, minimize/restore, calendar day & trade selection, mood toggle, concept switching, and workspace reset). Reproducible defects identified during review (Dark mode contrast, concept tab highlight lag, Crystal/Titanium Recharts resize desync, and `1280×800` fit) were fixed and re-verified.
