export type StoryState =
  | 'opening'
  | 'uppuEntrance'
  | 'bubEntrance'
  | 'apologyDialogue'
  | 'apologyChoice'
  | 'apologyNotYet'
  | 'apologyAccepted'
  | 'bouquetPresentation'
  | 'flowerChoice'
  | 'flowerNotYet'
  | 'flowerAccepted'
  | 'doorMaterialising'
  | 'doorInvitation'
  | 'doorOpening'
  | 'enteringDoor'
  | 'switzerlandReveal'
  | 'walkingTogether'
  | 'treeApproach'
  | 'sittingTogether'
  | 'promiseDialogue'
  | 'finale';

export type StoryEvent =
  | 'BEGIN'
  /** The current beat's animation and dialogue have finished. */
  | 'BEAT_COMPLETED'
  | 'APOLOGY_ACCEPTED'
  | 'APOLOGY_NOT_YET'
  | 'FLOWERS_ACCEPTED'
  | 'FLOWERS_NOT_YET'
  /** She chose to return to the question after "Not yet". */
  | 'READY_AGAIN'
  | 'DOOR_INVITATION_ACCEPTED'
  | 'RESTART_STORY';
