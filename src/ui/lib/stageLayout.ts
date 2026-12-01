import { useCallback, useEffect, useState } from 'react';

/**
 * Layout of the negotiation page. "Standard" is the compact three-column workspace; "Big screen" widens the page
 * and enlarges the transcript, the round table and the vote tally for a projector or a wall display.
 * Own localStorage key, outside the frozen settings contract; `?layout=stage` in the address opens it directly.
 */
export const STAGE_LAYOUTS = [
  { id: 'standard', label: 'Standard' },
  { id: 'stage', label: 'Big screen' },
] as const;

export type StageLayoutId = (typeof STAGE_LAYOUTS)[number]['id'];

export const STAGE_LAYOUT_KEY = 'wwtr.ui.negotiatelayout';
/** Below this viewport width a wide layout has nothing to fill, so it is never chosen on its own. */
export const STAGE_AUTO_WIDTH = 1700;

export function isStageLayoutId(value: unknown): value is StageLayoutId {
  return STAGE_LAYOUTS.some(item => item.id === value);
}

/** Address first, then the stored choice; with neither, a very wide window starts on the big-screen layout. */
export function resolveStageLayout(search: string, stored: string | null | undefined, viewportWidth: number): StageLayoutId {
  const fromAddress = new URLSearchParams(search).get('layout');
  if (isStageLayoutId(fromAddress)) return fromAddress;
  if (isStageLayoutId(stored)) return stored;
  return viewportWidth >= STAGE_AUTO_WIDTH ? 'stage' : 'standard';
}

function stored(): string | null {
  try {
    return localStorage.getItem(STAGE_LAYOUT_KEY);
  } catch {
    return null;
  }
}

/** Current layout and a setter. While the caller is mounted, `html[data-layout]` carries the layout for CSS. */
export function useStageLayout(): [StageLayoutId, (layout: StageLayoutId) => void] {
  const [layout, setLayout] = useState<StageLayoutId>(() =>
    typeof window === 'undefined' ? 'standard' : resolveStageLayout(window.location.search, stored(), window.innerWidth));
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.layout = layout;
    return () => {
      delete root.dataset.layout;
    };
  }, [layout]);
  const set = useCallback((next: StageLayoutId) => {
    setLayout(next);
    try {
      localStorage.setItem(STAGE_LAYOUT_KEY, next);
    } catch {
      // Storage can be blocked; the layout still applies for this visit.
    }
  }, []);
  return [layout, set];
}
