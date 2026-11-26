import type { Instrument } from '@/shared/types';

const KEY = 'htt.demo.instruments.v1';

export function getCustomInstruments(): Instrument[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Instrument[];
  } catch {
    return [];
  }
}

export function saveCustomInstrument(instrument: Instrument): void {
  const existing = getCustomInstruments().filter((entry) => entry.symbol !== instrument.symbol);
  existing.push({ ...instrument, isCustom: true });
  localStorage.setItem(KEY, JSON.stringify(existing));
}
