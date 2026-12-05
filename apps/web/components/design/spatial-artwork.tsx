import type { CSSProperties } from 'react';

export type SpatialConcept = 'silver-spatial' | 'crystal' | 'titanium';

export interface SpatialArtworkProps {
  concept: SpatialConcept;
  dark: boolean;
  backdropTint?: string | null;
}

const BACKDROP_STYLES: Record<SpatialConcept, { light: CSSProperties; dark: CSSProperties }> = {
  'silver-spatial': {
    light: {
      backgroundImage: [
        'radial-gradient(960px 620px at 14% 10%, rgba(255, 255, 255, 0.72), transparent 64%)',
        'radial-gradient(820px 560px at 84% 86%, rgba(182, 192, 208, 0.45), transparent 62%)',
        'linear-gradient(135deg, #c5cdd9 0%, #eef1f6 52%, #cfd6e2 100%)',
      ].join(', '),
    },
    dark: {
      backgroundImage: [
        'radial-gradient(920px 580px at 18% 12%, rgba(56, 72, 102, 0.28), transparent 64%)',
        'radial-gradient(760px 520px at 82% 84%, rgba(26, 35, 53, 0.48), transparent 62%)',
        'linear-gradient(135deg, #090d16 0%, #1a2335 58%, #0d1320 100%)',
      ].join(', '),
    },
  },
  crystal: {
    light: {
      backgroundImage: [
        'radial-gradient(1040px 660px at 50% -6%, rgba(255, 255, 255, 0.92), transparent 66%)',
        'radial-gradient(780px 540px at 12% 82%, rgba(217, 225, 236, 0.75), transparent 62%)',
        'linear-gradient(142deg, #d9e1ec 0%, #f6f8fc 54%, #dde5f0 100%)',
      ].join(', '),
    },
    dark: {
      backgroundImage: [
        'radial-gradient(980px 620px at 50% 4%, rgba(44, 68, 104, 0.34), transparent 64%)',
        'radial-gradient(760px 520px at 86% 78%, rgba(22, 36, 59, 0.42), transparent 60%)',
        'linear-gradient(142deg, #060b14 0%, #16243b 56%, #080e1a 100%)',
      ].join(', '),
    },
  },
  titanium: {
    light: {
      backgroundImage: [
        'radial-gradient(900px 540px at 22% 16%, rgba(248, 250, 252, 0.65), transparent 62%)',
        'radial-gradient(840px 580px at 80% 82%, rgba(168, 175, 186, 0.35), transparent 64%)',
        'linear-gradient(155deg, #cfd4dc 0%, #e5e8ed 50%, #d3d8e0 100%)',
      ].join(', '),
    },
    dark: {
      backgroundImage: [
        'radial-gradient(900px 540px at 20% 14%, rgba(62, 69, 82, 0.24), transparent 62%)',
        'radial-gradient(820px 560px at 84% 84%, rgba(12, 14, 18, 0.68), transparent 64%)',
        'linear-gradient(155deg, #0c0e12 0%, #1b1f27 52%, #0e1116 100%)',
      ].join(', '),
    },
  },
};

function SilverSpatialSvg({ dark }: { dark: boolean }) {
  const idPrefix = dark ? 'ss-dark' : 'ss-light';
  const shaftPrimary = dark ? 'rgba(186, 202, 228, 0.22)' : 'rgba(255, 255, 255, 0.86)';
  const shaftSecondary = dark ? 'rgba(148, 166, 196, 0.14)' : 'rgba(241, 245, 249, 0.68)';
  const shaftShadow = dark ? 'rgba(5, 8, 14, 0.55)' : 'rgba(148, 163, 184, 0.42)';
  const ribStroke = dark ? 'rgba(203, 213, 225, 0.06)' : 'rgba(255, 255, 255, 0.42)';

  return (
    <svg
      aria-hidden="true"
      className="h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <filter id={`${idPrefix}-blur-broad`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="52" />
        </filter>
        <filter id={`${idPrefix}-blur-soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
        <filter id={`${idPrefix}-grain`} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <linearGradient id={`${idPrefix}-shaft-a`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={shaftPrimary} stopOpacity="1" />
          <stop offset="55%" stopColor={shaftSecondary} stopOpacity="0.65" />
          <stop offset="100%" stopColor={shaftPrimary} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-shaft-b`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={shaftSecondary} stopOpacity="0" />
          <stop offset="45%" stopColor={shaftPrimary} stopOpacity="0.9" />
          <stop offset="100%" stopColor={shaftSecondary} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Broad diagonal sunlit architectural light shafts */}
      <g filter={`url(#${idPrefix}-blur-broad)`}>
        <path
          d="M-160,-120 L380,-120 C540,220 780,540 1120,980 L560,980 C300,610 70,260 -160,-120 Z"
          fill={`url(#${idPrefix}-shaft-a)`}
        />
        <path
          d="M420,-140 L760,-140 C930,190 1150,510 1560,960 L1180,960 C870,580 640,230 420,-140 Z"
          fill={`url(#${idPrefix}-shaft-b)`}
        />
        <ellipse
          cx="1160"
          cy="210"
          rx="420"
          ry="210"
          transform="rotate(-28 1160 210)"
          fill={shaftSecondary}
        />
        <ellipse
          cx="260"
          cy="740"
          rx="460"
          ry="220"
          transform="rotate(24 260 740)"
          fill={shaftShadow}
        />
      </g>

      {/* Soft secondary architectural refraction planes */}
      <g filter={`url(#${idPrefix}-blur-soft)`} opacity="0.72">
        <path
          d="M120,-80 L250,-80 L920,960 L760,960 Z"
          fill={`url(#${idPrefix}-shaft-a)`}
        />
        <path
          d="M840,-80 L940,-80 L1520,820 L1390,820 Z"
          fill={`url(#${idPrefix}-shaft-b)`}
        />
      </g>

      {/* Subtle architectural rib lines */}
      <g stroke={ribStroke} strokeWidth="1" fill="none">
        <line x1="210" y1="0" x2="890" y2="900" />
        <line x1="480" y1="0" x2="1160" y2="900" />
        <line x1="760" y1="0" x2="1440" y2="900" />
      </g>

      {/* Micro-grain overlay */}
      <rect width="100%" height="100%" filter={`url(#${idPrefix}-grain)`} opacity="0.03" />
    </svg>
  );
}

function CrystalSvg({ dark }: { dark: boolean }) {
  const idPrefix = dark ? 'cr-dark' : 'cr-light';
  const causticBright = dark ? 'rgba(206, 220, 242, 0.16)' : 'rgba(255, 255, 255, 0.85)';
  const causticMid = dark ? 'rgba(148, 174, 212, 0.10)' : 'rgba(217, 225, 236, 0.55)';
  const arcStroke = dark ? 'rgba(226, 236, 248, 0.14)' : 'rgba(255, 255, 255, 0.62)';
  const arcStrokeSoft = dark ? 'rgba(180, 198, 226, 0.08)' : 'rgba(188, 200, 218, 0.36)';

  return (
    <svg
      aria-hidden="true"
      className="h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <filter id={`${idPrefix}-caustic-blur`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="40" />
        </filter>
        <filter id={`${idPrefix}-inner-glow`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id={`${idPrefix}-grain`} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.75"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <radialGradient id={`${idPrefix}-platinum-glow`} cx="50%" cy="22%" r="65%">
          <stop offset="0%" stopColor={causticBright} stopOpacity="1" />
          <stop offset="55%" stopColor={causticMid} stopOpacity="0.45" />
          <stop offset="100%" stopColor={causticMid} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${idPrefix}-prism-fill`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={causticBright} stopOpacity="0.6" />
          <stop offset="50%" stopColor={causticMid} stopOpacity="0.25" />
          <stop offset="100%" stopColor={causticBright} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Cool-platinum ambient diffusion */}
      <rect width="1440" height="900" fill={`url(#${idPrefix}-platinum-glow)`} />

      {/* Optical caustic curves */}
      <g filter={`url(#${idPrefix}-caustic-blur)`}>
        <path
          d="M-120,640 C260,360 640,220 1540,340 L1540,560 C820,420 380,540 -120,840 Z"
          fill={`url(#${idPrefix}-prism-fill)`}
        />
        <path
          d="M80,-80 C440,210 860,330 1480,140 L1480,310 C820,490 360,350 -60,80 Z"
          fill={`url(#${idPrefix}-prism-fill)`}
        />
      </g>

      {/* Layered translucent prism arcs with soft inner diffusion */}
      <g filter={`url(#${idPrefix}-inner-glow)`}>
        <circle
          cx="720"
          cy="1080"
          r="820"
          fill="none"
          stroke={arcStroke}
          strokeWidth="2.5"
        />
        <circle
          cx="720"
          cy="1120"
          r="980"
          fill="none"
          stroke={arcStrokeSoft}
          strokeWidth="2"
        />
        <ellipse
          cx="1040"
          cy="220"
          rx="580"
          ry="340"
          transform="rotate(-14 1040 220)"
          fill="none"
          stroke={arcStroke}
          strokeWidth="1.8"
        />
      </g>

      {/* Precision optical rim arcs */}
      <g fill="none">
        <path
          d="M-80,520 Q680,140 1520,480"
          stroke={arcStroke}
          strokeWidth="1"
        />
        <path
          d="M-80,610 Q720,240 1520,570"
          stroke={arcStrokeSoft}
          strokeWidth="1"
        />
      </g>

      {/* Subtle optical micro-grain */}
      <rect width="100%" height="100%" filter={`url(#${idPrefix}-grain)`} opacity="0.025" />
    </svg>
  );
}

function TitaniumSvg({ dark }: { dark: boolean }) {
  const idPrefix = dark ? 'ti-dark' : 'ti-light';
  const sheenHigh = dark ? 'rgba(210, 218, 230, 0.10)' : 'rgba(255, 255, 255, 0.52)';
  const sheenLow = dark ? 'rgba(8, 10, 14, 0.48)' : 'rgba(160, 168, 179, 0.24)';
  const hairline = dark ? 'rgba(226, 232, 240, 0.08)' : 'rgba(255, 255, 255, 0.45)';

  return (
    <svg
      aria-hidden="true"
      className="h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <filter id={`${idPrefix}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="44" />
        </filter>
        <filter id={`${idPrefix}-brushed`} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.72"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <filter id={`${idPrefix}-fine-grain`} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.92"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <linearGradient id={`${idPrefix}-anodized-band`} x1="0%" y1="15%" x2="100%" y2="85%">
          <stop offset="0%" stopColor={sheenLow} stopOpacity="0.7" />
          <stop offset="38%" stopColor={sheenHigh} stopOpacity="1" />
          <stop offset="68%" stopColor={sheenLow} stopOpacity="0.6" />
          <stop offset="100%" stopColor={sheenHigh} stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Smoked graphite & brushed titanium architectural planes */}
      <g filter={`url(#${idPrefix}-blur)`}>
        <polygon
          points="-120,260 1560,40 1560,340 -120,560"
          fill={`url(#${idPrefix}-anodized-band)`}
        />
        <polygon
          points="-120,620 1560,420 1560,760 -120,940"
          fill={`url(#${idPrefix}-anodized-band)`}
          opacity="0.7"
        />
      </g>

      {/* Machined architectural seam lines */}
      <g stroke={hairline} strokeWidth="1" fill="none">
        <line x1="0" y1="300" x2="1440" y2="180" />
        <line x1="0" y1="620" x2="1440" y2="500" />
      </g>

      {/* Anisotropic brushed-metal horizontal micro-sheen */}
      <rect
        width="100%"
        height="100%"
        filter={`url(#${idPrefix}-brushed)`}
        opacity={dark ? '0.045' : '0.04'}
      />

      {/* Fine metallic grain */}
      <rect
        width="100%"
        height="100%"
        filter={`url(#${idPrefix}-fine-grain)`}
        opacity="0.03"
      />
    </svg>
  );
}

export function SpatialArtwork({ concept, dark, backdropTint }: SpatialArtworkProps) {
  const backdrop = dark ? BACKDROP_STYLES[concept].dark : BACKDROP_STYLES[concept].light;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      style={backdrop}
    >
      {backdropTint ? (
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{
            background: `radial-gradient(1100px 720px at 24% 18%, ${backdropTint}, transparent 72%), linear-gradient(145deg, ${backdropTint}, transparent 85%)`,
            opacity: dark ? 0.36 : 0.3,
          }}
        />
      ) : null}
      {concept === 'silver-spatial' && <SilverSpatialSvg dark={dark} />}
      {concept === 'crystal' && <CrystalSvg dark={dark} />}
      {concept === 'titanium' && <TitaniumSvg dark={dark} />}
    </div>
  );
}
