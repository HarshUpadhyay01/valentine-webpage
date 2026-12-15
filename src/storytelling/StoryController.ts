import type { StoryEvent, StoryState } from './StoryState';
import { nextState } from './StoryTransitions';

/** Performs one state and resolves with the event that ends it. */
export type Beat = () => Promise<StoryEvent>;

/** Holds the story state. It knows nothing about cameras, characters or UI. */
export class StoryController {
  private current: StoryState = 'opening';
  /** Increases on every transition, so a late result from an old beat is ignored. */
  private turn = 0;

  constructor(
    private readonly beats: Record<StoryState, Beat>,
    private readonly onEnter: (state: StoryState) => void = () => {},
  ) {}

  get state(): StoryState {
    return this.current;
  }

  start(): void {
    this.enter('opening');
  }

  restart(): void {
    this.dispatch('RESTART_STORY');
  }

  private dispatch(event: StoryEvent): void {
    const next = nextState(this.current, event);
    if (next) this.enter(next);
  }

  private enter(state: StoryState): void {
    const turn = ++this.turn;
    this.current = state;
    this.onEnter(state);
    this.beats[state]().then(
      (event) => {
        if (turn === this.turn) this.dispatch(event);
      },
      (error: unknown) => console.error(`Story beat "${state}" failed`, error),
    );
  }
}
