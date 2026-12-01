import { useCallback, useEffect, useState } from 'react';

/**
 * Which seats a player may take. "China only" is the course-focused mode: the seat screen offers the China
 * seat alone and every other delegation is played by the AI. Kept in the UI layer under its own
 * localStorage key, and settable from the address (`?mode=china`) so a link or a QR code on the poster can open it.
 */
export const PLAY_MODES = [
  { id: 'open', label: 'Any seat', hint: 'Choose any delegation to lead.' },
  { id: 'china_only', label: 'China only', hint: 'Lead the China delegation; AI plays all the others.' },
] as const;

export type PlayModeId = (typeof PLAY_MODES)[number]['id'];

export const PLAY_MODE_KEY = 'wwtr.ui.playmode';
/** The one seat a China-only game is played from. */
export const CHINA_SEAT = 'china';

export function isPlayModeId(value: unknown): value is PlayModeId {
  return PLAY_MODES.some(item => item.id === value);
}

/** The address wins over the stored choice, so a shared link always opens the mode it names. */
export function resolvePlayMode(search: string, stored: string | null | undefined): PlayModeId {
  const fromAddress = new URLSearchParams(search).get('mode');
  if (fromAddress === 'china') return 'china_only';
  if (isPlayModeId(fromAddress)) return fromAddress;
  return isPlayModeId(stored) ? stored : 'open';
}

/** The seats offered under a mode, in seat order. Falls back to every seat if China is not in this scenario. */
export function seatsFor(mode: PlayModeId, seats: string[]): string[] {
  if (mode !== 'china_only') return seats;
  return seats.includes(CHINA_SEAT) ? [CHINA_SEAT] : seats;
}

function stored(): string | null {
  try {
    return localStorage.getItem(PLAY_MODE_KEY);
  } catch {
    return null;
  }
}

export function usePlayMode(): [PlayModeId, (mode: PlayModeId) => void] {
  const [mode, setMode] = useState<PlayModeId>(() => resolvePlayMode(typeof location === 'undefined' ? '' : location.search, stored()));
  useEffect(() => {
    try {
      localStorage.setItem(PLAY_MODE_KEY, mode);
    } catch {
      // Storage can be blocked (private mode); the mode still holds for this visit.
    }
  }, [mode]);
  const set = useCallback((next: PlayModeId) => setMode(next), []);
  return [mode, set];
}
