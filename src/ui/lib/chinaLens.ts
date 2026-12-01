import type { GameConfig, GameState, Id } from '../../engine/types';

/**
 * "Seen from Beijing": the debrief card that ties every game, whichever seat was played, back to China's
 * diplomacy. It is derived only from the sourced delegation file and what actually happened in the game,
 * so nothing here is invented; each real-world anchor carries the claim ids it rests on.
 */
export const LENS_DELEGATION: Id = 'china';

export type LensStatus = 'voted_yes' | 'voted_no' | 'absent' | 'excluded' | 'walked_out' | 'no_vote';

export interface LensAnchor {
  text: string;
  source_ids: Id[];
}

export interface ChinaLens {
  id: Id;
  name: string;
  /** The player sits in China's seat. */
  isPlayer: boolean;
  status: LensStatus;
  /** One sentence on what happened to China in this game. */
  headline: string;
  /** Why, in China's own words (a red line, an attendance reason, or its vote statement). */
  quote?: string;
  /** What China came to achieve. */
  mandate: string;
  /** Must-haves the final text met, and the ones it missed, by label. */
  satisfied: string[];
  missing: string[];
  redLines: string[];
  anchors: LensAnchor[];
}

const MAX_ANCHORS = 3;

function labelsOf(items: { id: Id; label: string }[], ids: Id[]): string[] {
  return ids.map(id => items.find(item => item.id === id)?.label ?? id);
}

/** The vote the outcome rests on: the last official-summit vote, else the last vote of any kind. */
function decisiveVote(state: GameState) {
  return [...state.votes].reverse().find(vote => vote.track === 1) ?? state.votes.at(-1);
}

export function chinaLens(config: GameConfig, state: GameState): ChinaLens | null {
  const delegation = config.delegations.find(item => item.id === LENS_DELEGATION);
  if (!delegation || !config.scenario.seats.includes(LENS_DELEGATION)) return null;
  const isPlayer = state.seat === LENS_DELEGATION;
  const who = isPlayer ? 'Your delegation' : delegation.name;
  const attendance = state.attendance.find(item => item.delegation === LENS_DELEGATION);
  const walkout = state.walkouts.find(item => item.delegation === LENS_DELEGATION);
  const vote = decisiveVote(state);
  const detail = vote?.details.find(item => item.delegation === LENS_DELEGATION);
  const anchors = delegation.facts
    .filter(fact => (fact.source_ids ?? []).length > 0)
    .slice(0, MAX_ANCHORS)
    .map(fact => ({ text: fact.text, source_ids: fact.source_ids ?? [] }));
  const base = {
    id: delegation.id, name: delegation.name, isPlayer, mandate: delegation.mandate, anchors,
    satisfied: [] as string[], missing: [] as string[], redLines: [] as string[],
  };

  if (walkout) {
    return { ...base, status: 'walked_out', quote: walkout.say,
      headline: `${who} walked out of the summit before the vote.` };
  }
  if (!isPlayer && attendance && attendance.status !== 'attend') {
    const excluded = attendance.status === 'excluded';
    return { ...base, status: excluded ? 'excluded' : 'absent', quote: attendance.reasons[0]?.say,
      headline: excluded
        ? `${who} was not invited, so anything agreed here is a club standard it never signed.`
        : `${who} declined to come, so anything agreed here is a club standard it never signed.` };
  }
  if (!detail || !vote) {
    return { ...base, status: 'no_vote', headline: `${who} never reached a vote in this game.` };
  }

  const satisfied = labelsOf(delegation.must_haves, detail.satisfied);
  const missing = labelsOf(delegation.must_haves, detail.missing);
  const hit = delegation.red_lines.filter(line => detail.red_lines_hit.includes(line.id));
  const redLines = hit.map(line => line.label);
  const yes = detail.vote === 'yes';
  const quote = hit[0]?.say ?? (detail.statement || undefined);
  const reason = hit.length
    ? `a red line was crossed (${redLines.join('; ').toLowerCase()})`
    : missing.length ? `its must-haves were not met (${missing.join('; ').toLowerCase()})` : 'the text fell short of what it needed';
  return {
    ...base, satisfied, missing, redLines, quote,
    status: yes ? 'voted_yes' : 'voted_no',
    headline: yes
      ? `${who} voted yes. ${satisfied.length ? `The text met what it needed: ${satisfied.join('; ').toLowerCase()}.` : 'The text was acceptable to it.'}`
      : `${who} voted no because ${reason}.`,
  };
}
