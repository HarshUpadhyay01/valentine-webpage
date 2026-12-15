import * as THREE from 'three';
import type { AudioManager } from '../audio/AudioManager';
import type { CharacterController } from '../characters/CharacterController';
import type { CameraDirector, Shot } from '../cinematics/CameraDirector';
import type { Stagehand } from '../cinematics/Stagehand';
import type { Overlay } from '../ui/Overlay';
import type { Choice, Line, Speaker } from './DialogueContent';

interface Options {
  /** Overrides the conversation shot, or `false` leaves the camera alone. */
  shot?: Partial<Shot> | false;
}

/**
 * Plays dialogue as a chat between two characters: the speaker talks and gestures,
 * the listener looks and nods, and the camera cuts across to whoever is speaking.
 */
export class Conversation {
  private lastSpeaker?: Speaker;
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly cast: Record<Speaker, CharacterController>,
    private readonly camera: CameraDirector,
    private readonly ui: Overlay,
    private readonly audio: AudioManager,
    private readonly act: Stagehand,
  ) {}

  reset(): void {
    this.lastSpeaker = undefined;
  }

  /** Says the lines one after another. */
  async play(lines: readonly Line[], options: Options = {}): Promise<void> {
    for (const line of lines) await this.say(line, options);
  }

  async say(line: Line, options: Options = {}): Promise<void> {
    const talk = this.perform(line, options);
    await this.ui.say(line[0], line[2], talk);
  }

  /** Says a line and leaves it up while she picks an answer. */
  ask<T extends string>(line: Line, options: readonly Choice<T>[], shot: Options = {}): Promise<T> {
    return this.ui.ask(line[0], line[2], options, this.perform(line, shot));
  }

  private perform([who, feeling, text]: Line, { shot }: Options) {
    const speaker = this.cast[who];
    const listener = this.cast[who === 'uppu' ? 'bub' : 'uppu'];
    void speaker.feel(feeling);
    if (feeling === 'sorry') void speaker.holdHands();
    // The speaker glances away a little when shy or sorry; the listener always looks.
    void speaker.lookAt(this.point.copy(listener.position));
    void listener.lookAt(this.point.copy(speaker.position));
    void listener.to({ joy: 0, talk: 0 }, 0.3);
    if (shot !== false) void this.frame(who, shot);
    this.lastSpeaker = who;
    const thinking = text.length > 26;
    if (thinking) void this.act.wait(1.3).then(() => listener.nod());

    return {
      onStart: () => void speaker.to({ talk: 1 }, 0.12),
      onLetter: (letter: string) => this.audio.babble(who, letter),
      onEnd: () => void speaker.to({ talk: 0 }, 0.18),
    };
  }

  /** Over the listener's side, towards the speaker's face, with room for the bubble above. */
  private frame(who: Speaker, override: Partial<Shot> = {}): Promise<void> {
    const speaker = this.cast[who].position;
    const listener = this.cast[who === 'uppu' ? 'bub' : 'uppu'].position;
    const side = Math.sign(listener.x - speaker.x) || 1;
    const again = this.lastSpeaker === who;
    return this.camera.follow(
      {
        x: THREE.MathUtils.lerp(speaker.x, listener.x, 0.4),
        y: Math.min(speaker.y, listener.y) + 1.42,
        z: THREE.MathUtils.lerp(speaker.z, listener.z, 0.4),
        around: side * (again ? 0.3 : 0.36),
        above: 0.035,
        width: again ? 3.7 : 3.9,
        height: again ? 3.0 : 3.2,
        lens: 0,
        ...override,
      },
      again ? 3 : 1.5,
    );
  }
}
