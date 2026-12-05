'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import './spatial-materials.css';
import { SpatialArtwork, type SpatialConcept } from './spatial-artwork';
import { SpatialJournalOverview } from './spatial-journal-overview';
import {
  SpatialCustomizeMenu,
  DEFAULT_PERSONALIZATION,
  type SpatialPersonalization,
} from './spatial-customize-menu';

const PERSONALIZATION_STORAGE_KEY = 'htt.spatialLab.personalization.v1';

export function SpatialLabClient() {
  const [personalization, setPersonalization] = React.useState<SpatialPersonalization>(
    DEFAULT_PERSONALIZATION,
  );
  const concept: SpatialConcept = personalization.concept;
  const dark = personalization.dark;

  React.useEffect(() => {
    try {
      const rawPers = window.localStorage.getItem(PERSONALIZATION_STORAGE_KEY);
      if (rawPers) {
        const parsedPers = JSON.parse(rawPers) as Partial<SpatialPersonalization>;
        if (parsedPers && typeof parsedPers === 'object') {
          setPersonalization((prev) => ({ ...prev, ...parsedPers }));
        }
      }
    } catch {
      // Ignore malformed localStorage data
    }
  }, []);

  const handlePersonalizationChange = React.useCallback((next: SpatialPersonalization) => {
    setPersonalization(next);
    try {
      window.localStorage.setItem(PERSONALIZATION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleResetAllPersonalization = React.useCallback(() => {
    handlePersonalizationChange(DEFAULT_PERSONALIZATION);
    try {
      window.localStorage.removeItem(PERSONALIZATION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, [handlePersonalizationChange]);

  const isCustomized =
    personalization.presetId !== 'silver-glacier' ||
    personalization.blurPx !== DEFAULT_PERSONALIZATION.blurPx ||
    personalization.glassOpacityPct !== DEFAULT_PERSONALIZATION.glassOpacityPct ||
    personalization.cornerRadiusPx !== DEFAULT_PERSONALIZATION.cornerRadiusPx;

  return (
    <div
      className={cn(
        'spatial-lab-root relative z-0 flex min-h-screen flex-col overflow-x-hidden',
        dark && 'dark',
      )}
      data-concept={concept}
      data-dark={dark ? 'true' : 'false'}
      data-customized={isCustomized ? 'true' : 'false'}
      style={
        {
          color: dark ? '#f1f5f9' : '#0f141c',
          '--sl-user-blur': `${personalization.blurPx}px`,
          '--sl-user-glass-pct': `${personalization.glassOpacityPct}%`,
          '--sl-user-radius': `${personalization.cornerRadiusPx}px`,
          '--sl-accent': personalization.accentColor,
        } as React.CSSProperties
      }
    >
      <SpatialArtwork
        concept={concept}
        dark={dark}
        backdropTint={personalization.backdropTint}
      />

      <SpatialJournalOverview
        accentColor={personalization.accentColor}
        dark={dark}
        customizerTrigger={
          <SpatialCustomizeMenu
            value={personalization}
            onChange={handlePersonalizationChange}
            onResetAll={handleResetAllPersonalization}
          />
        }
      />
    </div>
  );
}
