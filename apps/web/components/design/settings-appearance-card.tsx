'use client';

import { useTheme } from '@/components/theme-provider';
import { SpatialCustomizeMenu } from '@/components/design/spatial-customize-menu';

export function SettingsAppearanceCard() {
  const { personalization, setPersonalization, resetPersonalization } = useTheme();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[12.5px] font-medium text-[color:var(--color-ink)]">
          Theme, Glass &amp; Accent Studio
        </p>
        <p className="mt-0.5 text-[11.5px] text-[color:var(--color-muted)]">
          Switch between Glacier light glass and Midnight dark glass, adjust blur, opacity, corner radius, and accent color.
        </p>
      </div>
      <SpatialCustomizeMenu
        value={personalization}
        onChange={setPersonalization}
        onResetAll={resetPersonalization}
      />
    </div>
  );
}
