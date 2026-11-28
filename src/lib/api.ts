import type { JournalApi } from '@/shared/types';

export type DesktopApi = JournalApi & {
  getPathForFile?: (file: File) => string;
};

declare global {
  interface Window {
    htt?: DesktopApi;
  }
}

export const isElectron = typeof window !== 'undefined' && Boolean(window.htt);

let demoPromise: Promise<JournalApi> | null = null;

export function getApi(): Promise<DesktopApi> {
  if (typeof window !== 'undefined' && window.htt) return Promise.resolve(window.htt);
  if (import.meta.env.DEV) {
    if (!demoPromise) {
      demoPromise = import('./demo').then((module) => module.createDemoApi());
    }
    return demoPromise as Promise<DesktopApi>;
  }
  return Promise.reject(new Error('The desktop bridge is unavailable. Start HIGH TIMES TRADINGS JOURNAL through Electron.'));
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image.'));
    reader.readAsDataURL(file);
  });
}

export function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file.'));
    reader.readAsText(file);
  });
}

export function fileNameFromPath(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}
