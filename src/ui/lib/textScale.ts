import { useCallback, useEffect, useState } from 'react';

/**
 * Reader-chosen text size. Every font size in the UI is a rem, so scaling the root scales the whole page.
 * Kept in the UI layer (its own localStorage key) so it needs no change to the frozen settings contract.
 */
export const TEXT_SCALES = [
  { id: 'standard', label: 'Standard text', percent: 100 },
  { id: 'large', label: 'Large text', percent: 115 },
  { id: 'largest', label: 'Largest text', percent: 130 },
] as const;

export type TextScaleId = (typeof TEXT_SCALES)[number]['id'];

export const TEXT_SCALE_KEY = 'wwtr.ui.textscale';

export function isTextScaleId(value: unknown): value is TextScaleId {
  return TEXT_SCALES.some(item => item.id === value);
}

export function readTextScale(storage: Pick<Storage, 'getItem'> | undefined): TextScaleId {
  try {
    const value = storage?.getItem(TEXT_SCALE_KEY);
    return isTextScaleId(value) ? value : 'standard';
  } catch {
    return 'standard';
  }
}

export function textScalePercent(id: TextScaleId): number {
  return TEXT_SCALES.find(item => item.id === id)?.percent ?? 100;
}

/** The next larger size, wrapping back to standard after the largest. */
export function nextTextScale(id: TextScaleId): TextScaleId {
  const index = TEXT_SCALES.findIndex(item => item.id === id);
  return TEXT_SCALES[(index + 1) % TEXT_SCALES.length].id;
}

function apply(id: TextScaleId) {
  const root = document.documentElement;
  root.style.fontSize = textScalePercent(id) + '%';
  // CSS hooks for the few layouts that cannot stay a fixed-height workspace once the text is larger.
  root.dataset.textscale = id;
}

/** Current size and a setter that applies it to the page and remembers it on this browser. */
export function useTextScale(): [TextScaleId, (id: TextScaleId) => void] {
  const [scale, setScale] = useState<TextScaleId>(() => readTextScale(typeof localStorage === 'undefined' ? undefined : localStorage));
  useEffect(() => apply(scale), [scale]);
  const set = useCallback((id: TextScaleId) => {
    setScale(id);
    try {
      localStorage.setItem(TEXT_SCALE_KEY, id);
    } catch {
      // Storage can be blocked (private mode, file://); the size still applies for this visit.
    }
  }, []);
  return [scale, set];
}
