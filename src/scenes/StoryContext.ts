import type { AudioManager } from '../audio/AudioManager';
import type { CharacterController } from '../characters/CharacterController';
import type { BubRig } from '../characters/BubMascot';
import type { CameraDirector } from '../cinematics/CameraDirector';
import type { Stagehand } from '../cinematics/Stagehand';
import type { MagicalParticles } from '../effects/MagicalParticles';
import type { Bouquet } from '../props/bouquet/BouquetBuilder';
import type { AnywhereDoor } from '../props/door/AnywhereDoor';
import type { Conversation } from '../storytelling/Conversation';
import type { Beat } from '../storytelling/StoryController';
import type { StoryState } from '../storytelling/StoryState';
import type { Overlay } from '../ui/Overlay';

export type WorldName = 'stage' | 'hill';

/** Everything a scene may direct. */
export interface StoryContext {
  act: Stagehand;
  camera: CameraDirector;
  uppu: CharacterController;
  bub: CharacterController;
  emblem: BubRig['emblem'];
  /** Tweened by scenes and applied to Bub's heart each frame. */
  heart: { glow: number };
  bouquet: Bouquet;
  door: AnywhereDoor;
  magic: MagicalParticles;
  ui: Overlay;
  talk: Conversation;
  audio: AudioManager;
  /** Moves the mascots, door and camera into a world. */
  enterWorld(name: WorldName): void;
  showFrameRocks(visible: boolean): void;
  /** Puts everything back to how it was before the story began. */
  reset(): void;
  restart(): void;
}

/** The beats one scene is responsible for. */
export type SceneBeats<S extends StoryState> = (context: StoryContext) => Record<S, Beat>;

/** Where the pair sit under the heart tree. */
export const SEAT = { x: 3.4, z: 6.2, gap: 1.5 };
