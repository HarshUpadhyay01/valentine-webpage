import type { StoryEvent, StoryState } from './StoryState';

type Transitions = Record<StoryState, Partial<Record<StoryEvent, StoryState>>>;

export const transitions: Transitions = {
  opening: { BEGIN: 'uppuEntrance' },
  uppuEntrance: { BEAT_COMPLETED: 'bubEntrance' },
  bubEntrance: { BEAT_COMPLETED: 'apologyDialogue' },
  apologyDialogue: { BEAT_COMPLETED: 'apologyChoice' },
  apologyChoice: { APOLOGY_ACCEPTED: 'apologyAccepted', APOLOGY_NOT_YET: 'apologyNotYet' },
  apologyNotYet: { READY_AGAIN: 'apologyChoice' },
  apologyAccepted: { BEAT_COMPLETED: 'bouquetPresentation' },
  bouquetPresentation: { BEAT_COMPLETED: 'flowerChoice' },
  flowerChoice: { FLOWERS_ACCEPTED: 'flowerAccepted', FLOWERS_NOT_YET: 'flowerNotYet' },
  flowerNotYet: { READY_AGAIN: 'flowerChoice' },
  flowerAccepted: { BEAT_COMPLETED: 'doorMaterialising' },
  doorMaterialising: { BEAT_COMPLETED: 'doorInvitation' },
  doorInvitation: { DOOR_INVITATION_ACCEPTED: 'doorOpening' },
  doorOpening: { BEAT_COMPLETED: 'enteringDoor' },
  enteringDoor: { BEAT_COMPLETED: 'switzerlandReveal' },
  switzerlandReveal: { BEAT_COMPLETED: 'walkingTogether' },
  walkingTogether: { BEAT_COMPLETED: 'treeApproach' },
  treeApproach: { BEAT_COMPLETED: 'sittingTogether' },
  sittingTogether: { BEAT_COMPLETED: 'promiseDialogue' },
  promiseDialogue: { BEAT_COMPLETED: 'finale' },
  finale: {},
};

/** The next state, or undefined when the event means nothing in this state. */
export function nextState(state: StoryState, event: StoryEvent): StoryState | undefined {
  if (event === 'RESTART_STORY') return 'opening';
  return transitions[state][event];
}
