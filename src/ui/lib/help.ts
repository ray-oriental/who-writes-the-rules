import type { RulesConfig } from '../../engine/types';

/**
 * Plain-language answers to the questions testers kept asking: what am I trying to do, how do I win
 * support, what is the AI for, what do these words mean. Every number comes from the rules config, so the
 * text cannot drift from the game.
 */
export interface HelpSection {
  id: string;
  title: string;
  /** Short paragraphs or one-line list items. */
  items: string[];
  /** Render the items as a numbered list instead of paragraphs. */
  ordered?: boolean;
}

export interface HelpTerm {
  term: string;
  meaning: string;
}

export interface HelpContent {
  /** The whole game in one sentence. */
  summary: string;
  sections: HelpSection[];
  terms: HelpTerm[];
}

/** Votes needed for a given number of voters; mirrors the two-thirds rule the engine applies. */
export function votesNeeded(voters: number): number {
  return Math.ceil((2 * voters) / 3);
}

function plural(count: number, one: string, many = one + 's') {
  return `${count} ${count === 1 ? one : many}`;
}

export function buildHelp(rules: RulesConfig, seatCount: number, majorNames: string[]): HelpContent {
  const majors = majorNames.length ? majorNames.join(', ') : 'the major powers';
  const needed = votesNeeded(seatCount);
  return {
    summary: 'You advise one delegation at an AI-safety summit. Get a testing standard through a vote without crossing your own red lines.',
    sections: [
      {
        id: 'goal',
        title: 'What you are trying to do',
        items: [
          `Your goal is a text that passes the vote. With all ${seatCount} delegations voting, ${needed} yes votes are needed (two-thirds).`,
          'Your role card lists what your delegation must get (must-haves) and what it cannot accept (red lines). If a clause crosses one of your own red lines, your capital overrules you and your vote becomes No.',
          `How good the result is depends on who is on board (${majors} are the major powers). Full agreement: they all attend and none votes no. Club standard: a major power stayed away. Paper standard: it passed, but a major power voted no. If the vote fails there is no agreement.`,
        ],
      },
      {
        id: 'steps',
        title: 'The game in four steps',
        ordered: true,
        items: [
          `Convene. Pick a forum (where the summit meets), an agenda (what is discussed) and whom to invite. Each delegation then decides whether to come; at least ${rules.quorum} must be at the table, you included.`,
          `Negotiate. Add at least ${plural(rules.min_clauses_to_vote, 'clause')} to the draft with Propose clause, then argue for it. You can ask for the report after round ${rules.allow_early_report_after}; you do not have to play all ${rules.rounds_per_cycle} rounds.`,
          'Vote. The rapporteur summarises the draft, you may object once if it misstates you, then every delegation votes and says why.',
          `Outcome and debrief. If the vote fails you can negotiate again, up to ${plural(rules.max_cycles, 'cycle')}. The debrief shows what decided the game.`,
        ],
      },
      {
        id: 'support',
        title: 'How to win other delegations’ support',
        items: [
          'The Room panel shows how each delegation leans on the draft: For, Wavering or Against. Your aim is to turn Wavering and Against into For.',
          'Say what it needs to hear. Each Argument idea (for example verifying without sharing weights) answers a specific worry; after you send a statement, the line under the discussion says who it moved.',
          'Change the text. Revise a clause that someone opposes, or accept an amendment they propose. A clause that crosses a delegation’s red line will cost its vote no matter what you say.',
          `Make an offer. Each cycle you can make ${plural(rules.side_payments_per_cycle, "offer")} to give a delegation something it values, such as funded test facilities, in exchange for a softer position.`,
        ],
      },
      {
        id: 'ai',
        title: 'What the AI does, and what it does not',
        items: [
          'The AI speaks for the other delegations, in the voice of their briefs, and writes the rapporteur’s summary. Every delegation at the table answers each statement you make, so you hear the whole room.',
          'The AI never decides anything. Who attends, whether a red line is crossed and how each delegation votes are fixed by the game’s rules, so the same choices give the same result. With no network or API key, built-in replies take the AI’s place.',
        ],
      },
    ],
    terms: [
      { term: 'Clause', meaning: 'One numbered rule in the draft text, such as a limit on how often a model may be jailbroken, or who verifies the results.' },
      { term: 'Must-have', meaning: 'Something your delegation needs in the text. The more must-haves are met, the likelier its yes.' },
      { term: 'Red line', meaning: 'Something your delegation will never accept. A clause that crosses it turns that delegation’s vote to no.' },
      { term: 'Quorum', meaning: `The minimum number at the table (${rules.quorum}). Below it the session cannot open.` },
      { term: 'Reconvene', meaning: `Start over with a different forum, agenda or guest list, for example to bring back a delegation that stayed away. You have ${plural(rules.reconvene_attempts, 'attempt')}.` },
      { term: 'Expert channel (Track 2)', meaning: `A short, technical-only side meeting of ${rules.track2.rounds} rounds that can be used once. What it agrees is carried into the official meeting as an annex.` },
      { term: 'Rapporteur', meaning: 'The neutral clerk who summarises the draft before the vote. It reports; it never judges.' },
    ],
  };
}
