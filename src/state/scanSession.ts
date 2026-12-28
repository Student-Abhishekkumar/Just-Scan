import { useSyncExternalStore } from 'react';
import * as Crypto from 'expo-crypto';

import type { PageFilter, PageSize, PdfQuality } from '@/services/images';

/**
 * Tiny in-memory store for the scan/edit session.
 * Screens subscribe via useScanSession(); native calls stay in
 * services (screens never import native scanner/pdf libraries).
 */

export interface SessionPage {
  id: string;
  uri: string;
  thumbUri: string;
  rotation: number;
  ocrText: string;
  cropPercent: number;
  filter: PageFilter;
}

export type SessionStatus = 'editing' | 'adding' | 'importing' | 'retaking' | 'saving' | 'ocr';

export interface ScanSessionState {
  pages: SessionPage[];
  scannerPdfUri: string | null;
  name: string;
  quality: PdfQuality;
  pageSize: PageSize;
  status: SessionStatus;
  edited: boolean;
  progressLabel: string | null;
  announcement: string;
}

const initial: ScanSessionState = {
  pages: [],
  scannerPdfUri: null,
  name: '',
  quality: 'original',
  pageSize: 'a4',
  status: 'editing',
  edited: false,
  progressLabel: null,
  announcement: '',
};

let state: ScanSessionState = initial;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function set(patch: Partial<ScanSessionState>) {
  state = { ...state, ...patch };
  emit();
}

export function useScanSession(): ScanSessionState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => state,
  );
}

export function newSessionPage(uri: string, thumbUri: string, ocrText = ''): SessionPage {
  return { id: Crypto.randomUUID(), uri, thumbUri, rotation: 0, ocrText, cropPercent: 0, filter: 'none' };
}

export function nextFilter(current: PageFilter): PageFilter {
  const order: PageFilter[] = ['none', 'gray', 'bw'];
  return order[(order.indexOf(current) + 1) % order.length];
}

export function filterLabel(filter: PageFilter): string {
  return filter === 'gray' ? 'Grayscale' : filter === 'bw' ? 'Black & white' : 'Filter';
}

export function nextCrop(current: number): number {
  const steps = [0, 5, 10, 15];
  const idx = steps.indexOf(current);
  return steps[(idx + 1) % steps.length];
}

export const scanSessionActions = {
  setInitial(pages: SessionPage[], scannerPdfUri: string | null, name: string) {
    state = {
      ...initial,
      pages,
      scannerPdfUri,
      name,
    };
    emit();
  },
  clear() {
    state = initial;
    emit();
  },
  setStatus(status: SessionStatus, progressLabel: string | null = null) {
    set({ status, progressLabel });
  },
  setName(name: string) {
    set({ name });
  },
  setQuality(quality: PdfQuality) {
    set({ quality });
  },
  setPageSize(pageSize: PageSize) {
    set({ pageSize });
  },
  setProgress(progressLabel: string | null) {
    set({ progressLabel });
  },
  announce(announcement: string) {
    set({ announcement });
  },
  setPages(pages: SessionPage[], edited = true) {
    set({ pages, edited, scannerPdfUri: edited ? state.scannerPdfUri : state.scannerPdfUri });
    if (edited) {
      set({ edited: true });
    }
  },
  appendPages(newPages: SessionPage[]) {
    set({
      pages: [...state.pages, ...newPages],
      edited: true,
      announcement: `${newPages.length} pages added. ${state.pages.length + newPages.length} pages total.`,
    });
  },
  replacePage(id: string, uri: string, thumbUri: string) {
    set({
      pages: state.pages.map((p) =>
        p.id === id
          ? { ...p, uri, thumbUri, rotation: 0, ocrText: '', cropPercent: 0, filter: 'none' as PageFilter }
          : p,
      ),
      edited: true,
    });
  },
  removePage(id: string): SessionPage | null {
    const index = state.pages.findIndex((p) => p.id === id);
    if (index < 0) return null;
    const removed = state.pages[index];
    const pages = state.pages.filter((p) => p.id !== id);
    set({ pages, edited: true, announcement: `Page ${index + 1} deleted` });
    return removed;
  },
  insertPageAt(index: number, page: SessionPage) {
    const pages = [...state.pages];
    pages.splice(Math.min(index, pages.length), 0, page);
    set({ pages, announcement: `Page restored at position ${index + 1}` });
  },
  movePage(id: string, dir: -1 | 1) {
    const index = state.pages.findIndex((p) => p.id === id);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= state.pages.length) return;
    const pages = [...state.pages];
    const [moved] = pages.splice(index, 1);
    pages.splice(target, 0, moved);
    set({
      pages,
      edited: true,
      announcement: `Page moved to position ${target + 1} of ${pages.length}`,
    });
  },
  rotatePage(id: string) {
    const pages = state.pages.map((p) =>
      p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p,
    );
    const updated = pages.find((p) => p.id === id);
    set({
      pages,
      edited: true,
      announcement: updated ? `Page rotated ${updated.rotation} degrees` : '',
    });
  },
  cycleCropPage(id: string) {
    const pages = state.pages.map((p) =>
      p.id === id ? { ...p, cropPercent: nextCrop(p.cropPercent) } : p,
    );
    const updated = pages.find((p) => p.id === id);
    set({
      pages,
      edited: true,
      announcement: updated
        ? updated.cropPercent > 0
          ? `Page cropped ${updated.cropPercent} percent from each edge`
          : 'Page crop removed'
        : '',
    });
  },
  cycleFilterPage(id: string) {
    const pages = state.pages.map((p) =>
      p.id === id ? { ...p, filter: nextFilter(p.filter) } : p,
    );
    const updated = pages.find((p) => p.id === id);
    set({
      pages,
      edited: true,
      announcement: updated ? `Page filter ${filterLabel(updated.filter)}` : '',
    });
  },
  setPageOcr(id: string, ocrText: string) {
    set({ pages: state.pages.map((p) => (p.id === id ? { ...p, ocrText } : p)) });
  },
};
