import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine';
import { createLlmRoles, DEFAULT_LLM_SETTINGS } from '../src/llm';
import { exchange, writeDeclineLetters } from '../src/game/turns';
import { CHINA_SEAT, resolvePlayMode, seatsFor } from '../src/ui/lib/playMode';
import { STAGE_AUTO_WIDTH, resolveStageLayout } from '../src/ui/lib/stageLayout';

const loaded = engine.loadConfig();
if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
const { config } = loaded;

describe('every delegation speaks', () => {
  it('lets all delegations at the table answer a statement', async () => {
    const roles = createLlmRoles(config, () => DEFAULT_LLM_SETTINGS);
    const seat = 'us';
    let state = engine.createGame(config, { id: 'all', seed: 3, now: 1 });
    state = engine.chooseSeat(config, state, seat, 2);
    state = engine.leaveRoleCard(config, state, 3);
    state = engine.submitQuiz(state, 'pre', ['x'], 4);
    state = engine.convene(config, state, {
      forum: 'un_multilateral', agenda_scope: 'tests_verification', format: 'track1',
      invited: config.scenario.seats.filter(id => id !== seat),
    }, 5);
    state = (await writeDeclineLetters(config, roles, state)).state;
    state = engine.enterRoom(config, state, 6);
    const present = engine.pickResponders(config, state);
    expect(present.sort()).toEqual(config.scenario.seats.filter(id => id !== seat && engine.present(config, state).includes(id)).sort());
    const after = (await exchange(config, roles, state, 'Our common test protocol supports mutual recognition.')).state;
    const speakers = new Set(after.messages.filter(m => m.kind === 'speech' && !m.from_player).map(m => m.speaker));
    expect(speakers.size).toBe(present.length);
  });
});

describe('play mode', () => {
  it('defaults to any seat and honours a stored choice', () => {
    expect(resolvePlayMode('', null)).toBe('open');
    expect(resolvePlayMode('', 'china_only')).toBe('china_only');
    expect(resolvePlayMode('', 'garbage')).toBe('open');
  });

  it('lets the address override the stored choice, including the short ?mode=china', () => {
    expect(resolvePlayMode('?mode=china', 'open')).toBe('china_only');
    expect(resolvePlayMode('?mode=open', 'china_only')).toBe('open');
  });

  it('offers only China in China-only mode, and every seat otherwise', () => {
    expect(seatsFor('china_only', config.scenario.seats)).toEqual([CHINA_SEAT]);
    expect(seatsFor('open', config.scenario.seats)).toEqual(config.scenario.seats);
  });

  it('does not strand a scenario that has no China seat', () => {
    const noChina = config.scenario.seats.filter(id => id !== CHINA_SEAT);
    expect(seatsFor('china_only', noChina)).toEqual(noChina);
  });
});

describe('negotiation layout', () => {
  it('starts compact on ordinary windows and wide on very large ones', () => {
    expect(resolveStageLayout('', null, 1280)).toBe('standard');
    expect(resolveStageLayout('', null, STAGE_AUTO_WIDTH)).toBe('stage');
  });

  it('prefers the address, then the stored choice, over the window width', () => {
    expect(resolveStageLayout('?layout=stage', 'standard', 1280)).toBe('stage');
    expect(resolveStageLayout('', 'standard', 2560)).toBe('standard');
    expect(resolveStageLayout('?layout=bogus', 'stage', 1280)).toBe('stage');
  });
});
