import { describe, expect, it, vi } from 'vitest';
import { StoryController, type Beat } from '../src/storytelling/StoryController';
import type { StoryEvent, StoryState } from '../src/storytelling/StoryState';
import { nextState, transitions } from '../src/storytelling/StoryTransitions';

const states = Object.keys(transitions) as StoryState[];
const settle = () => new Promise((resolve) => setTimeout(resolve));

/** Beats that wait until the test finishes them by hand. */
function manualStory() {
  const finish: Partial<Record<StoryState, (event: StoryEvent) => void>> = {};
  const entered: StoryState[] = [];
  const beats = Object.fromEntries(
    states.map((state) => [state, () => new Promise<StoryEvent>((resolve) => (finish[state] = resolve))]),
  ) as Record<StoryState, Beat>;
  const story = new StoryController(beats, (state) => entered.push(state));
  return { story, finish, entered };
}

describe('story transitions', () => {
  it('only leaves the two questions through an explicit answer', () => {
    for (const choice of ['apologyChoice', 'flowerChoice'] as const) {
      expect(nextState(choice, 'BEAT_COMPLETED')).toBeUndefined();
      expect(Object.keys(transitions[choice])).toHaveLength(2);
    }
  });

  it('never moves the story on after "Not yet"', () => {
    expect(nextState('apologyChoice', 'APOLOGY_NOT_YET')).toBe('apologyNotYet');
    expect(transitions.apologyNotYet).toEqual({ READY_AGAIN: 'apologyChoice' });
    expect(nextState('flowerChoice', 'FLOWERS_NOT_YET')).toBe('flowerNotYet');
    expect(transitions.flowerNotYet).toEqual({ READY_AGAIN: 'flowerChoice' });
  });

  it('can reach the finale from the opening, and restart from anywhere', () => {
    const reached = new Set<StoryState>(['opening']);
    for (const state of reached) for (const next of Object.values(transitions[state])) reached.add(next);
    expect([...reached].sort()).toEqual([...states].sort());
    for (const state of states) expect(nextState(state, 'RESTART_STORY')).toBe('opening');
  });
});

describe('story controller', () => {
  it('advances exactly once when a beat reports twice', async () => {
    const { story, finish, entered } = manualStory();
    story.start();
    finish.opening!('BEGIN');
    finish.opening!('BEGIN');
    await settle();
    expect(entered).toEqual(['opening', 'uppuEntrance']);
  });

  it('ignores a beat that finishes after a restart', async () => {
    const { story, finish, entered } = manualStory();
    story.start();
    finish.opening!('BEGIN');
    await settle();
    const late = finish.uppuEntrance!;
    story.restart();
    late('BEAT_COMPLETED');
    await settle();
    expect(story.state).toBe('opening');
    expect(entered).toEqual(['opening', 'uppuEntrance', 'opening']);
  });

  it('stays put on an event that does not belong to the state', async () => {
    const { story, finish } = manualStory();
    const error = vi.spyOn(console, 'error');
    story.start();
    finish.opening!('FLOWERS_ACCEPTED');
    await settle();
    expect(story.state).toBe('opening');
    expect(error).not.toHaveBeenCalled();
  });
});
