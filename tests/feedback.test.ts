import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine';
import type { GameState, Params } from '../src/engine/types';
import { createLlmRoles, DEFAULT_LLM_SETTINGS } from '../src/llm';
import { exchange, holdVote, writeDeclineLetters, writeReport } from '../src/game/turns';
import { chinaLens } from '../src/ui/lib/chinaLens';
import { buildHelp, votesNeeded } from '../src/ui/lib/help';
import { TEXT_SCALES, TEXT_SCALE_KEY, nextTextScale, readTextScale, textScalePercent } from '../src/ui/lib/textScale';

const loaded = engine.loadConfig();
if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
const { config } = loaded;
const roles = createLlmRoles(config, () => DEFAULT_LLM_SETTINGS);

async function convened(seat: string, invited: string[], forum = 'un_multilateral'): Promise<GameState> {
  let state = engine.createGame(config, { id: 'fb', seed: 7, now: 10 });
  state = engine.chooseSeat(config, state, seat, 20);
  state = engine.leaveRoleCard(config, state, 30);
  state = engine.submitQuiz(state, 'pre', ['x'], 40);
  state = engine.convene(config, state, { forum, agenda_scope: 'tests_verification', format: 'track1', invited }, 50);
  return (await writeDeclineLetters(config, roles, state)).state;
}

const clauses: [string, Params][] = [
  ['jailbreak_rate', {}], ['dangerous_capability_eval', {}], ['verifier', { who: 'national_institute' }],
  ['model_access', { level: 'structured_access' }], ['mutual_recognition', {}],
];

async function voted(seat: string): Promise<GameState> {
  const invited = config.scenario.seats.filter(id => id !== seat);
  let state = engine.enterRoom(config, await convened(seat, invited), 60);
  for (const [template, params] of clauses) state = engine.proposeClause(config, state, template, params);
  for (const text of ['Our common test protocol supports mutual recognition.', 'We note the points made.', 'We note the points made.']) {
    state = (await exchange(config, roles, state, text)).state;
  }
  state = engine.startReport(config, state, 100);
  state = (await writeReport(config, roles, state)).state;
  return (await holdVote(config, roles, state)).state;
}

describe('help text', () => {
  const seats = config.scenario.seats.length;
  const help = buildHelp(config.rules, seats, ['China', 'United States', 'European Union']);
  const text = JSON.stringify(help);

  it('states the vote threshold the engine actually uses', () => {
    const state = engine.enterRoom(config, engine.createGame(config, { id: 'n', seed: 1, now: 1 }), 2);
    expect(votesNeeded(seats)).toBe(Math.ceil((2 * seats) / 3));
    expect(text).toContain(`${votesNeeded(seats)} yes votes`);
    expect(state).toBeTruthy();
  });

  it('takes every number from the rules config', () => {
    expect(text).toContain(`at least ${config.rules.quorum} must be at the table`);
    expect(text).toContain(`after round ${config.rules.allow_early_report_after}`);
    expect(text).toContain(`all ${config.rules.rounds_per_cycle} rounds`);
    expect(text).toContain(`${config.rules.min_clauses_to_vote} clauses`);
  });

  it('answers the four questions testers asked', () => {
    expect(help.sections.map(section => section.id)).toEqual(['goal', 'steps', 'support', 'ai']);
    expect(help.terms.map(item => item.term)).toEqual(expect.arrayContaining(['Reconvene', 'Red line', 'Quorum']));
  });

  it('says the AI never decides', () => {
    expect(text).toContain('The AI never decides anything');
  });
});

describe('text size', () => {
  it('defaults to standard when nothing or garbage is stored', () => {
    expect(readTextScale(undefined)).toBe('standard');
    expect(readTextScale({ getItem: () => 'huge' })).toBe('standard');
    expect(readTextScale({ getItem: () => { throw new Error('blocked'); } })).toBe('standard');
  });

  it('reads a stored size and cycles through every size', () => {
    expect(readTextScale({ getItem: key => (key === TEXT_SCALE_KEY ? 'large' : null) })).toBe('large');
    expect(nextTextScale('standard')).toBe('large');
    expect(nextTextScale('largest')).toBe('standard');
    expect(TEXT_SCALES.map(item => textScalePercent(item.id))).toEqual([100, 115, 130]);
  });
});

describe('Seen from Beijing', () => {
  it('reports China’s vote with its labelled needs when another seat is played', async () => {
    const state = await voted('us');
    const lens = chinaLens(config, state)!;
    expect(lens.isPlayer).toBe(false);
    expect(['voted_yes', 'voted_no']).toContain(lens.status);
    expect(lens.headline).toMatch(/^China voted (yes|no)/);
    expect(lens.satisfied.concat(lens.missing, lens.redLines).every(label => !/^cn_|^[a-z]+_[a-z_]+$/.test(label))).toBe(true);
    expect(lens.anchors.length).toBeGreaterThan(0);
    expect(lens.anchors.every(anchor => anchor.source_ids.length > 0)).toBe(true);
  });

  it('speaks in the second person when the player holds China’s seat', async () => {
    const lens = chinaLens(config, await voted('china'))!;
    expect(lens.isPlayer).toBe(true);
    expect(lens.headline).toMatch(/^Your delegation /);
  });

  it('names a club standard when China was not invited', async () => {
    const invited = config.scenario.seats.filter(id => id !== 'us' && id !== 'china');
    const state = await convened('us', invited, 'likeminded_club');
    const lens = chinaLens(config, state)!;
    expect(['excluded', 'absent']).toContain(lens.status);
    expect(lens.headline).toContain('club standard');
  });

  it('is absent when the scenario has no China seat', () => {
    const trimmed = { ...config, scenario: { ...config.scenario, seats: config.scenario.seats.filter(id => id !== 'china') } };
    expect(chinaLens(trimmed, engine.createGame(trimmed, { id: 'n', seed: 1, now: 1 }))).toBeNull();
  });
});
